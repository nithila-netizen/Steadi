import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Scale, Options } from '../components/Answer.jsx';
import TapTest from '../components/TapTest.jsx';
import Gait from '../core/gait.js';
import Trends from '../core/trends.js';
import { buildCheckinRecord } from '../core/checkinRecord.js';
import { confirmationMessage } from '../core/checkinConfirmation.js';
import { checkinsForTwin, setMeasurementSource, skipMeasurements, sourceFromMeasurements } from '../core/checkinSource.js';
import { useStore, HOSTED_PREVIEW } from '../store.jsx';
import { requestMotion, record } from '../lib/sensors.js';
import { today } from '../lib/format.js';
import ProCtcae from '../core/proCtcae.js';

const WALK_S = 30, BAL_S = 20;
const STEP_NAMES = ['Symptoms', 'Walk', 'Balance', 'Hands', 'Done'];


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
  const [page, setPage] = useState(0); // step 1 has two short pages: Steadi's questions, then the NCI ones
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
    setStep(n);
    window.scrollTo(0, 0);
  };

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
        <button type="button" className="btn ghost small" onClick={() => (step === 1 && page === 1 ? (setPage(0), window.scrollTo(0, 0)) : step > 1 && step < 5 ? goStep(step - 1) : go('home'))}><Icon name="arrowLeft" size={18} /> {(step === 1 && page === 1) || (step > 1 && step < 5) ? 'Back' : 'Home'}</button>
        <span className="step-label">Step {step} of 5: {STEP_NAMES[step - 1]}</span>
      </div>
      <div className="progress" aria-hidden="true">{STEP_NAMES.map((n, i) => <span key={n} className={i < step ? 'on' : ''} />)}</div>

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
          { id: 'falls', value: d.falls, title: 'Since your last check-in, have you fallen or tripped?', body: (<>
            <Options label="Falls since last check-in" value={d.falls} onChange={(v) => set({ falls: v })} options={[['none', 'No falls or trips'], ['near', 'Tripped or caught myself'], ['fall', 'Fell']]} />
            {d.falls === 'fall' && <p className="notice red" style={{ marginTop: 14 }}>If you fell and were hurt, or your numbness came on suddenly, call your care team today rather than waiting for your next visit.</p>}
          </>) },
        ];
        // Second page: the NCI questions. As in NCI's own skip rule, "get in the way" is asked only with some numbness.
        const PRO = [...(ProCtcae.asksNumbInterference(d.symptoms) ? [pro(numb)] : []), pro(tired)];
        const shown = page === 0 ? QS : PRO;
        const open = shown.filter((x) => x.value == null).map((x) => x.id);
        return (
          <form className="form-list" onSubmit={(e) => {
            e.preventDefault();
            setMissing(open);
            if (open.length) { document.getElementById(`ci-q-${open[0]}`)?.scrollIntoView({ block: 'center' }); return; }
            if (page === 0) { setPage(1); window.scrollTo(0, 0); return; }
            setD((y) => ({ ...y, proCtcae: ProCtcae.withSkips(y.proCtcae, y.symptoms) }));
            goStep(2);
          }}>
            <header className="fl-head">
              <h1>{page === 0 ? 'How have you been this past week?' : 'Two more questions'}</h1>
              {page === 0 && <details className="ci-when">
                <summary>Cycle {d.cycle}, {d.date === today() ? 'today' : d.date}. <u>Change</u></summary>
                <dl className="form-meta">
                  <div><dt>Cycle</dt><dd><input id="ci-cycle" type="number" min="1" max="60" inputMode="numeric" value={d.cycle} onChange={(e) => set({ cycle: Math.max(1, parseInt(e.target.value || '1', 10)) })} /></dd></div>
                  <div><dt>Date</dt><dd><input id="ci-date" type="date" value={d.date} onChange={(e) => set({ date: e.target.value || today() })} /></dd></div>
                </dl>
              </details>}
            </header>
            <ol className="fl-items">
              {shown.map((x) => (
                <li key={x.id} id={`ci-q-${x.id}`} className={missing.includes(x.id) && x.value == null ? 'unanswered' : ''}>
                  <div>
                    <h2>{x.title}</h2>
                    {x.scale10 && <p className="fine">0 means none. 10 is the worst you can imagine.</p>}
                    {x.body}
                  </div>
                </li>
              ))}
            </ol>
            {page === 1 && <p className="fine">{ProCtcae.ATTRIBUTION}</p>}
            {missing.some((k) => open.includes(k)) && <p className="error" role="alert">Please answer {missing.filter((k) => open.includes(k)).length === 1 ? 'the question marked above' : 'the questions marked above'} before continuing.</p>}
            <div className="form-foot"><button type="submit" className="btn primary">{page === 0 ? 'Next' : 'Next: a 30-second walk'}</button></div>
          </form>
        );
      })()}

      {step === 2 && (
        <section className="test-ed">
          <div className="test-info">
          <h1>Walk for 30 seconds</h1>
          <PreviewNote />
          <Instructions items={[
            ['walk', 'navy', 'Find a hallway or room where you can walk safely. Use your cane or walker if you normally do.'],
            ['pulse', 'navy', 'Put your phone in a front trouser pocket, screen facing in.'],
            ['arrowRight', 'navy', 'Walk at your usual pace. Turn around when you need to.'],
            ['info', 'rose', 'Your phone will say “start walking” and “stop” out loud.'],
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
          <h1>Stand still for 20 seconds</h1>
          <PreviewNote />
          <Instructions items={[
            ['shield', 'red', 'Stand right next to a wall, counter, or sturdy chair you can grab.'],
            ['pulse', 'navy', 'Keep the phone in the same front pocket.'],
            ['balance', 'navy', 'Put your feet side by side, close together, eyes open. Look straight ahead.'],
            ['info', 'rose', 'If you feel unsteady at any point, hold on. This test is optional.'],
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
        <TapTest onDone={(results) => { setTaskSource('tapping', 'sensor'); finish({ tapping: results }); }}>
          {saveErr && <p className="error" role="alert">{saveErr}</p>}
          <div className="actions">
            {canSample && <button type="button" className="btn" onClick={() => { const s = Date.now() % 100000; setTaskSource('tapping', 'sample'); finish({ tapping: { right: Gait.analyzeTapping(Gait.synthesizeTaps({ seed: s }), 10), left: Gait.analyzeTapping(Gait.synthesizeTaps({ seed: s + 1, rate: 4.1 }), 10) } }); }}>Use a sample instead</button>}
            <button type="button" className="btn ghost" onClick={() => { skipTask(['tapping']); finish({ tapping: null }); }}>Skip this test</button>
          </div>
        </TapTest>
      )}

      {step === 5 && saved && (
        <section className="test-ed done-ed">
          <h1>Saved. Thank you.</h1>
          <p className="lede">{confirmationMessage(comparedCheckins.length, flags.length)}</p>
          {saved.source !== 'sensor' && <p className="fine">Some of this check-in used sample data instead of your phone’s sensors.</p>}
          <div className="actions">
            <button type="button" className="btn primary" onClick={() => go(comparedCheckins.length > 1 ? 'twin' : 'home')}>{comparedCheckins.length > 1 ? 'See my results' : 'Done'} <Icon name="arrowRight" size={18} /></button>
          </div>
        </section>
      )}
    </div>
  );
}
