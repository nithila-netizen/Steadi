import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import Gait from '../core/gait.js';
import Trends from '../core/trends.js';
import { buildCheckinRecord } from '../core/checkinRecord.js';
import { confirmationMessage } from '../core/checkinConfirmation.js';
import { checkinsForTwin, setMeasurementSource, skipMeasurements, sourceFromMeasurements } from '../core/checkinSource.js';
import { useStore, HOSTED_PREVIEW } from '../store.jsx';
import { requestMotion, record, buzz } from '../lib/sensors.js';
import { today } from '../lib/format.js';
import ProCtcae from '../core/proCtcae.js';
import { areasFor } from '../lib/bodyAreas.js';
import BodyScene, { BodyCrop } from '../components/BodyScene.jsx';
import Pose from '../components/Pose.jsx';

const WALK_S = 30, BAL_S = 20, TAP_S = 10;
const STEP_NAMES = ['Symptoms', 'Walk', 'Balance', 'Hands', 'Done'];

const WORD = (v) => (v === 0 ? 'None' : v <= 3 ? 'Mild' : v <= 6 ? 'Moderate' : 'Severe');
function Scale({ id, label, value, onChange }) {
  return (
    <fieldset className="nrs">
      <legend className="sr-only">{label}</legend>
      <div className="nrs-row" role="radiogroup" aria-label={label}>
        {Array.from({ length: 11 }, (_, i) => (
          <button key={i} id={`${id}-${i}`} type="button" role="radio" aria-checked={value === i} aria-pressed={value === i} aria-label={`${i} out of 10, ${WORD(i)}`} onClick={() => onChange(i)}>{i}</button>
        ))}
      </div>
      <div className="nrs-bands" aria-hidden="true"><span style={{ flex: 1 }}>None</span><span style={{ flex: 3 }}>Mild</span><span style={{ flex: 3 }}>Moderate</span><span style={{ flex: 4 }}>Severe</span></div>
      {value != null && <p className="nrs-val" aria-live="polite">You chose <b>{value}</b> ({WORD(value)})</p>}
    </fieldset>
  );
}

function Options({ label, options, value, onChange }) {
  return (
    <div className="opts" role="radiogroup" aria-label={label}>
      {options.map(([v, t]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={value === v} aria-pressed={value === v} onClick={() => onChange(v)}><span className="rb" aria-hidden="true" />{t}</button>
      ))}
    </div>
  );
}

/** Options as drawings, for the falls question. */
function PictureOptions({ label, options, value, onChange }) {
  return (
    <div className="pic-opts" role="radiogroup" aria-label={label}>
      {options.map(([v, t, pose]) => (
        <button key={v} type="button" role="radio" className="pic-btn" aria-checked={value === v} aria-pressed={value === v} onClick={() => onChange(v)}><Pose kind={pose} />{t}</button>
      ))}
    </div>
  );
}

function Choice({ pressed, onClick, children }) {
  return <button type="button" className="choice" aria-pressed={pressed} onClick={onClick}><span className="box">{pressed && <Icon name="check" size={14} stroke={3} />}</span>{children}</button>;
}

function Ring({ remaining, progress }) {
  const C = 326.7;
  return (
    <div className="ring" aria-live="polite"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" className="bg" /><circle cx="60" cy="60" r="52" className="fg" style={{ strokeDasharray: C, strokeDashoffset: C * (1 - progress) }} /></svg><span className="t">{remaining}</span></div>
  );
}

function Instructions({ items }) {
  return <ul className="instructions">{items.map(([icon, tone, text]) => <li key={text}><span className={`ic ${tone}`}><Icon name={icon} size={18} /></span><span>{text}</span></li>)}</ul>;
}

function PreviewNote() {
  if (!HOSTED_PREVIEW) return null;
  return <p className="notice rose">This hosted preview can’t use your phone’s motion sensors, so choose “Use a sample instead” on this step. The tap test works for real. The full app records real walks and balance tests.</p>;
}

/** Runs a motion recording with a countdown ring. */
function useRecorder(seconds) {
  const [state, setState] = useState({ busy: false, remaining: seconds, progress: 0, msg: '', error: '' });
  const controllerRef = useRef(null);
  useEffect(() => () => controllerRef.current?.abort(), []);
  function cancel() {
    const controller = controllerRef.current;
    if (!controller) return;
    controllerRef.current = null;
    controller.abort();
    setState({ busy: false, remaining: seconds, progress: 0, msg: '', error: '' });
  }
  async function run(startWord, during, analyzeFn) {
    const controller = new AbortController();
    controllerRef.current = controller;
    const { signal } = controller;
    setState({ busy: true, remaining: 5, progress: 0, msg: 'Put your phone in your pocket. Starting in 5…', error: '' });
    try {
      await requestMotion({ signal });
      const samples = await record({ seconds, startWord, signal, onTick: ({ phase, remaining, progress }) => {
        if (!signal.aborted) setState((s) => ({ ...s, remaining, progress, msg: phase === 'leadin' ? `Put your phone in your pocket. Starting in ${remaining}…` : during }));
      } });
      const r = analyzeFn(samples);
      if (!r.ok) { setState({ busy: false, remaining: seconds, progress: 0, msg: '', error: r.reason + ' Tap start to try again.' }); return null; }
      setState({ busy: false, remaining: 0, progress: 1, msg: 'Done.', error: '' });
      return r;
    } catch (e) {
      if (!signal.aborted) setState({ busy: false, remaining: seconds, progress: 0, msg: '', error: e.message });
      return null;
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  }
  return [state, run, cancel];
}

export default function CheckIn({ go }) {
  const { checkins, addCheckin, user } = useStore();
  // Sample data is for the demo and the hosted preview. Real users only see it if a sensor fails.
  const canSample = user.mode === 'demo' || HOSTED_PREVIEW;
  const real = checkins.filter((c) => !c.demo);
  const lastCycle = (user.mode === 'demo' ? checkins : real).slice(-1)[0]?.cycle || 0;
  const [step, setStep] = useState(1);
  const [d, setD] = useState({ cycle: lastCycle + 1, date: today(), symptoms: { feetNumb: null, handsNumb: null, feetPain: null }, buttons: null, falls: null, proCtcae: ProCtcae.emptyAnswers(), source: 'sensor' });
  // Every question starts unanswered, so a rushed check-in can't record "none" without the person choosing it.
  const [missing, setMissing] = useState([]);
  const [page, setPage] = useState(0); // step 1 is four short pages: feet, hands, falls, then the NCI questions
  const measurementSources = useRef({});
  const [saved, setSaved] = useState(null);
  const [saveErr, setSaveErr] = useState('');
  const [walkRec, runWalk, cancelWalk] = useRecorder(WALK_S);
  const [balRec, runBal, cancelBalance] = useRecorder(BAL_S);
  const set = (patch) => setD((x) => ({ ...x, ...patch }));
  const sym = (k, v) => setD((x) => ({ ...x, symptoms: { ...x.symptoms, [k]: v } }));
  function setTaskSource(measurement, source) {
    measurementSources.current = setMeasurementSource(measurementSources.current, measurement, source);
    set({ source: sourceFromMeasurements(measurementSources.current) });
  }
  function skipTask(measurements, cancel) {
    const skipped = skipMeasurements(d, measurementSources.current, measurements, cancel);
    measurementSources.current = skipped.sources;
    setD(skipped.checkin);
  }
  const goStep = (n) => {
    cancelWalk();
    cancelBalance();
    if (n !== 4) cancelTap();
    setStep(n);
    window.scrollTo(0, 0);
  };

  // ---- tapping ----
  const tap = useRef({ hand: 'right', taps: [], start: 0, target: 0, timer: 0, results: {}, done: false });
  const [tapUi, setTapUi] = useState({ hand: 'right', remaining: TAP_S, target: 0, msg: 'Rest your phone on a table. Start whenever you’re ready.', error: '' });
  useEffect(() => () => clearInterval(tap.current.timer), []);
  function cancelTap() {
    clearInterval(tap.current.timer);
    tap.current = { hand: 'right', taps: [], start: 0, target: 0, timer: 0, results: {}, done: false };
    setTapUi({ hand: 'right', remaining: TAP_S, target: 0, msg: 'Rest your phone on a table. Start whenever you’re ready.', error: '' });
  }
  function endHand() {
    const t = tap.current; clearInterval(t.timer);
    const r = Gait.analyzeTapping(t.taps, TAP_S);
    if (!r.ok) { t.taps = []; t.start = 0; setTapUi((u) => ({ ...u, remaining: TAP_S, error: r.reason })); return; }
    t.results[t.hand] = r;
    if (t.hand === 'right') {
      t.hand = 'left'; t.taps = []; t.start = 0; t.target = 0; buzz(150);
      setTapUi({ hand: 'left', remaining: TAP_S, target: 0, msg: `Right hand: ${r.rate} taps per second. Start the left hand whenever you’re ready.`, error: '' });
    } else {
      t.done = true;
      buzz([150, 80, 150]);
      setTaskSource('tapping', 'sensor');
      finish({ tapping: t.results });
    }
  }
  function onTap(which) {
    const t = tap.current; if (t.done) return;
    const now = performance.now();
    if (!t.start) {
      t.start = now;
      t.timer = setInterval(() => {
        const left = TAP_S - (performance.now() - t.start) / 1000;
        setTapUi((u) => ({ ...u, remaining: Math.max(0, Math.ceil(left)) }));
        if (left <= 0) endHand();
      }, 100);
    }
    const hit = which === t.target;
    t.taps.push({ t: now - t.start, hit, target: t.target });
    if (hit) { t.target = 1 - t.target; setTapUi((u) => ({ ...u, target: t.target, error: '' })); }
  }

  async function finish(extra) {
    const c = buildCheckinRecord(
      d,
      extra,
      measurementSources.current,
      'c' + Date.now(),
      user.mode === 'demo',
    );
    setSaveErr('');
    try { await addCheckin(c); setSaved(c); goStep(5); }
    catch (e) { setSaveErr(e.message); }
  }

  const comparedCheckins = saved
    ? checkinsForTwin(
      [...checkins.filter((checkin) => checkin.id !== saved.id), saved].sort((a, b) => a.cycle - b.cycle),
      user.mode === 'demo',
    )
    : [];
  const comparedSaved = comparedCheckins.find((checkin) => checkin.id === saved?.id);
  const flags = comparedCheckins.length > 1
    ? Trends.compare(comparedCheckins[0], comparedSaved)
    : [];

  return (
    <div className={step === 1 ? 'wrap wide ci-form' : step < 5 ? 'wrap wide ci-tests' : 'wrap'}>
      <div className="wizard-head">
        <button type="button" className="btn ghost small" onClick={() => (step === 1 && page > 0 ? (setMissing([]), setPage(page - 1), window.scrollTo(0, 0)) : step > 1 && step < 5 ? goStep(step - 1) : go('home'))}><Icon name="arrowLeft" size={18} /> {(step === 1 && page > 0) || (step > 1 && step < 5) ? 'Back' : 'Home'}</button>
        <span className="step-label">Step {step} of 5: {STEP_NAMES[step - 1]}</span>
      </div>
      <div className="progress" aria-hidden="true">{STEP_NAMES.map((n, i) => <span key={n} className={i === 0 && step === 1 ? 'part' : i < step ? 'on' : ''} style={i === 0 && step === 1 ? { '--part': `${(page + 1) * 25}%` } : undefined} />)}</div>

      {step === 1 && (() => {
        const pro = (x) => ({
          id: x.id, value: d.proCtcae[x.id], title: x.text,
          body: <Options label={x.short} value={d.proCtcae[x.id]} onChange={(v) => setD((y) => ({ ...y, proCtcae: { ...y.proCtcae, [x.id]: v } }))} options={x.scale.map((t, i) => [i, t])} />,
        });
        const numb = ProCtcae.ITEMS.find((x) => x.id === 'numbInterference'), tired = ProCtcae.ITEMS.find((x) => x.id === 'fatigueSeverity');
        const QS = [
          { id: 'feet', value: d.symptoms.feetNumb, scale10: true, title: 'Rate the numbness or tingling in your feet over the past 7 days.', body: <Scale id="feet" label="Numbness or tingling in my feet" value={d.symptoms.feetNumb} onChange={(v) => sym('feetNumb', v)} /> },
          { id: 'hands', value: d.symptoms.handsNumb, scale10: true, title: 'Rate the numbness or tingling in your hands over the past 7 days.', body: <Scale id="hands" label="Numbness or tingling in my hands" value={d.symptoms.handsNumb} onChange={(v) => sym('handsNumb', v)} /> },
          { id: 'pain', value: d.symptoms.feetPain, scale10: true, title: 'Rate any burning or pain in your feet over the past 7 days.', body: <Scale id="pain" label="Burning or pain in my feet" value={d.symptoms.feetPain} onChange={(v) => sym('feetPain', v)} /> },
          { id: 'buttons', value: d.buttons, title: 'Have you had trouble with buttons, zips, or picking up small objects?', body: <Options label="Trouble with fine hand tasks" value={d.buttons} onChange={(v) => set({ buttons: v })} options={[[false, 'No'], [true, 'Yes']]} /> },
          { id: 'falls', value: d.falls, body: (<>
            <PictureOptions label="Falls since last check-in" value={d.falls} onChange={(v) => set({ falls: v })} options={[['none', 'No falls or trips', 'steady'], ['near', 'Tripped or caught myself', 'near'], ['fall', 'Fell', 'fall']]} />
            {d.falls === 'fall' && <p className="notice red" style={{ marginTop: 14 }}>If you fell and were hurt, or your numbness came on suddenly, call your care team today rather than waiting for your next visit.</p>}
          </>) },
        ];
        // Second page: the NCI questions. As in NCI's own skip rule, "get in the way" is asked only with some numbness.
        const PRO = [...(ProCtcae.asksNumbInterference(d.symptoms) ? [pro(numb)] : []), pro(tired)];
        const q = (id) => QS.find((x) => x.id === id);
        const PAGES = [
          { h: 'How are your feet?', art: <BodyCrop area="feet" rating={Math.max(d.symptoms.feetNumb || 0, d.symptoms.feetPain || 0)} />, qs: [q('feet'), q('pain')] },
          { h: 'How are your hands?', art: <BodyCrop area="hands" rating={d.symptoms.handsNumb || 0} />, qs: [q('hands'), q('buttons')] },
          { h: 'Since your last check-in, have you fallen or tripped?', qs: [q('falls')] },
          { h: PRO.length > 1 ? 'Two more questions' : 'One more question', qs: PRO },
        ];
        const lastPage = PAGES.length - 1;
        const shown = PAGES[page].qs;
        const open = shown.filter((x) => x.value == null).map((x) => x.id);
        return (
          <form className="form-list" onSubmit={(e) => {
            e.preventDefault();
            setMissing(open);
            if (open.length) { document.getElementById(`ci-q-${open[0]}`)?.scrollIntoView({ block: 'center' }); return; }
            if (page < lastPage) { setMissing([]); setPage(page + 1); window.scrollTo(0, 0); return; }
            setD((y) => ({ ...y, proCtcae: ProCtcae.withSkips(y.proCtcae, y.symptoms) }));
            goStep(2);
          }}>
            <header className="fl-head">
              <h1>{PAGES[page].h}</h1>
              {page === 0 && <details className="ci-when">
                <summary>Cycle {d.cycle}, {d.date === today() ? 'today' : d.date}. <u>Change</u></summary>
                <dl className="form-meta">
                  <div><dt>Cycle</dt><dd><input id="ci-cycle" type="number" min="1" max="60" inputMode="numeric" value={d.cycle} onChange={(e) => set({ cycle: Math.max(1, parseInt(e.target.value || '1', 10)) })} /></dd></div>
                  <div><dt>Date</dt><dd><input id="ci-date" type="date" value={d.date} onChange={(e) => set({ date: e.target.value || today() })} /></dd></div>
                </dl>
              </details>}
              {PAGES[page].art}
            </header>
            <ol className="fl-items">
              {shown.map((x) => (
                <li key={x.id} id={`ci-q-${x.id}`} className={missing.includes(x.id) && x.value == null ? 'unanswered' : ''}>
                  <div>
                    {x.title && <h2>{x.title}</h2>}
                    {x.scale10 && <p className="fine">0 means none. 10 is the worst you can imagine.</p>}
                    {x.body}
                  </div>
                </li>
              ))}
            </ol>
            {page === lastPage && <p className="fine">{ProCtcae.ATTRIBUTION}</p>}
            {missing.some((k) => open.includes(k)) && <p className="error" role="alert">Please answer {missing.filter((k) => open.includes(k)).length === 1 ? 'the question marked above' : 'the questions marked above'} before continuing.</p>}
            <div className="form-foot"><button type="submit" className="btn primary">{page < lastPage ? 'Next' : 'Next: a 30-second walk'}</button></div>
          </form>
        );
      })()}

      {step === 2 && (
        <section className="test-ed">
          <div className="test-info">
          <header className="test-head"><h1>Walk for 30 seconds</h1><Pose kind="walk" /></header>
          <PreviewNote />
          <Instructions items={[
            ['walk', 'navy', 'Pick a safe place to walk. Use your cane or walker if you normally do.'],
            ['pulse', 'navy', 'Phone in a front trouser pocket, screen facing in.'],
            ['arrowRight', 'navy', 'Walk at your usual pace, turning when you need to. Your phone says when to start and stop.'],
          ]} />
          </div>
          <div className="test-panel">
          <div className="recorder">
            <Ring remaining={walkRec.remaining} progress={walkRec.progress} />
            <p style={{ margin: 0, fontSize: '1.05rem' }} aria-live="assertive">{walkRec.msg || 'Tap start, then put your phone in your pocket. You’ll have 5 seconds.'}</p>
          </div>
          {walkRec.error && <p className="error" role="alert">{walkRec.error}</p>}
          <div className="actions">
            <button type="button" className="btn primary" disabled={walkRec.busy} onClick={async () => { const g = await runWalk('Start walking', 'Walking… keep going at your usual pace.', (s) => Gait.analyze(s)); if (g) { set({ gait: g }); setTaskSource('gait', 'sensor'); goStep(3); } }}><Icon name="play" size={16} /> Start walking test</button>
            {(canSample || walkRec.error) && <button type="button" className="btn" disabled={walkRec.busy} onClick={() => { set({ gait: Gait.analyze(Gait.synthesizeWalk({ cadence: 105 + Math.random() * 10, cv: 2 + Math.random(), seed: Date.now() % 100000 }).samples) }); setTaskSource('gait', 'sample'); goStep(3); }}>Use a sample instead</button>}
            <button type="button" className="btn ghost" onClick={() => { skipTask(['gait'], cancelWalk); goStep(3); }}>Skip this test</button>
          </div>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="test-ed">
          <div className="test-info">
          <header className="test-head"><h1>Stand still for 20 seconds</h1><Pose kind="stand" /></header>
          <PreviewNote />
          <Instructions items={[
            ['shield', 'red', 'Stand right next to a wall, counter, or sturdy chair. If you feel unsteady, hold on.'],
            ['balance', 'navy', 'Phone in the same pocket. Feet side by side, close together.'],
            ['info', 'rose', 'Eyes open, look straight ahead. This test is optional.'],
          ]} />
          </div>
          <div className="test-panel">
            <div className="recorder">
              <Ring remaining={balRec.remaining} progress={balRec.progress} />
              <p style={{ margin: 0, fontSize: '1.05rem' }} aria-live="assertive">{balRec.msg || 'Tap start, put the phone in your pocket, and stand with feet together.'}</p>
            </div>
            {balRec.error && <p className="error" role="alert">{balRec.error}</p>}
            <div className="actions">
            <button type="button" className="btn primary" disabled={balRec.busy} onClick={async () => { const b = await runBal('Feet together. Stand still.', 'Standing still… hold on to the wall if you need to.', (s) => Gait.analyzeBalance(s, { trimSeconds: 1 })); if (b) { set({ balance: b }); setTaskSource('balance', 'sensor'); goStep(4); } }}><Icon name="play" size={16} /> Start balance test</button>
            {(canSample || balRec.error) && <button type="button" className="btn" disabled={balRec.busy} onClick={() => { set({ balance: Gait.analyzeBalance(Gait.synthesizeStand({ sway: 0.03 + Math.random() * 0.02, seed: Date.now() % 100000, seconds: 20 }).samples, { trimSeconds: 1 }) }); setTaskSource('balance', 'sample'); goStep(4); }}>Use a sample instead</button>}
            <button type="button" className="btn ghost" onClick={() => { skipTask(['balance'], cancelBalance); goStep(4); }}>Skip balance test</button>
            </div>
          </div>
        </section>
      )}

      {step === 4 && (
        <section className="test-ed tap-ed">
          <h1>Tap test for your hands</h1>
          <p className="lede">Use your <strong>{tapUi.hand}</strong> index finger. Tap the two circles back and forth, one then the other, as fast as you comfortably can. The 10 seconds start with your first tap.</p>
          <div className="card tap-area">
            <button type="button" className={`tap-target${tapUi.target === 0 ? ' next' : ''}`} aria-label="Left circle" onPointerDown={(e) => { e.preventDefault(); onTap(0); }} />
            <div className="tap-mid"><span className="t">{tapUi.remaining}</span><span className="fine">{tapUi.hand === 'right' ? 'Right hand' : 'Left hand'}</span></div>
            <button type="button" className={`tap-target${tapUi.target === 1 ? ' next' : ''}`} aria-label="Right circle" onPointerDown={(e) => { e.preventDefault(); onTap(1); }} />
          </div>
          <p aria-live="polite">{tapUi.msg}</p>
          {tapUi.error && <p className="error" role="alert">{tapUi.error}</p>}
          {saveErr && <p className="error" role="alert">{saveErr}</p>}
          <div className="actions">
            {canSample && <button type="button" className="btn" onClick={() => { cancelTap(); const s = Date.now() % 100000; setTaskSource('tapping', 'sample'); finish({ tapping: { right: Gait.analyzeTapping(Gait.synthesizeTaps({ seed: s }), 10), left: Gait.analyzeTapping(Gait.synthesizeTaps({ seed: s + 1, rate: 4.1 }), 10) } }); }}>Use a sample instead</button>}
            <button type="button" className="btn ghost" onClick={() => { skipTask(['tapping'], cancelTap); finish({ tapping: null }); }}>Skip this test</button>
          </div>
        </section>
      )}

      {step === 5 && saved && (
        <section className="test-ed done-ed">
          <h1>Saved. Thank you.</h1>
          <p className="lede">{confirmationMessage(comparedCheckins.length, flags.length)}</p>
          <BodyScene areas={areasFor(comparedCheckins)} />
          {saved.source !== 'sensor' && <p className="fine">Some of this check-in used sample data instead of your phone’s sensors.</p>}
          <div className="actions">
            <button type="button" className="btn primary" onClick={() => go(comparedCheckins.length > 1 ? 'twin' : 'home')}>{comparedCheckins.length > 1 ? 'See my results' : 'Done'} <Icon name="arrowRight" size={18} /></button>
          </div>
        </section>
      )}
    </div>
  );
}
