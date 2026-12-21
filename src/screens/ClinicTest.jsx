import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Scale, Options } from '../components/Answer.jsx';
import TapTest from '../components/TapTest.jsx';
import Clinic from '../core/clinicTest.js';
import { buzz } from '../lib/sensors.js';
import { today } from '../lib/format.js';

// The Steadi Test: a nurse-run check before chemo and before each cycle.
// Nothing is saved on this device. The result lives in the clinic note.
const STEPS = ['Questions', 'Up and Go', 'Balance', 'Hands', 'Note'];
const HOLD_S = 10;

function Stopwatch({ value, onChange }) {
  const [running, setRunning] = useState(false);
  const [shown, setShown] = useState(0);
  const start = useRef(0), timer = useRef(0);
  useEffect(() => () => clearInterval(timer.current), []);
  function go() {
    start.current = performance.now(); setShown(0); setRunning(true); onChange(null);
    timer.current = setInterval(() => setShown((performance.now() - start.current) / 1000), 100);
  }
  function stop() {
    clearInterval(timer.current); setRunning(false);
    const s = Math.round(((performance.now() - start.current) / 1000) * 10) / 10;
    setShown(s); onChange(s); buzz(120);
  }
  const t = running ? shown : value ?? 0;
  return (
    <div className="recorder">
      <div className="stopwatch" aria-live={running ? 'off' : 'polite'}><span className="t">{t.toFixed(1)}</span><span className="fine">seconds</span></div>
      {running
        ? <button type="button" className="btn primary block" onClick={stop}>Stop: seated again</button>
        : <button type="button" className="btn primary block" onClick={go}><Icon name="play" size={16} /> {value == null ? 'Start on “Go”' : 'Time it again'}</button>}
    </div>
  );
}

function BalanceStages({ onDone }) {
  const [stage, setStage] = useState(0);
  const [left, setLeft] = useState(null);
  const timer = useRef(0), stageRef = useRef(0);
  useEffect(() => () => clearInterval(timer.current), []);
  function start() {
    const t0 = performance.now(); setLeft(HOLD_S);
    timer.current = setInterval(() => {
      const r = HOLD_S - (performance.now() - t0) / 1000;
      if (r > 0) { setLeft(Math.ceil(r)); return; }
      clearInterval(timer.current); setLeft(null); buzz(150);
      if (stageRef.current === 3) { onDone(4); return; }
      stageRef.current += 1; setStage(stageRef.current);
    }, 100);
  }
  function stoppedEarly() { clearInterval(timer.current); setLeft(null); onDone(stageRef.current); }
  const st = Clinic.BALANCE_STAGES[stage];
  return (
    <div className="recorder">
      <p className="fine">Stage {st.n} of 4</p>
      <h2 className="stage-name">{st.name}</h2>
      <p>{st.text}</p>
      <div className="stopwatch"><span className="t">{left ?? HOLD_S}</span><span className="fine">seconds to hold</span></div>
      {left == null
        ? <button type="button" className="btn primary block" onClick={start}><Icon name="play" size={16} /> Steady? Let go and start</button>
        : <button type="button" className="btn block" onClick={stoppedEarly}>Feet moved or needed support</button>}
    </div>
  );
}

export default function ClinicTest({ go }) {
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState(null); // 'baseline' | 'followup'
  const [pasted, setPasted] = useState('');
  const [pasteErr, setPasteErr] = useState('');
  const [base, setBase] = useState(null);
  const [r, setR] = useState({ date: today(), cycle: 0, tug: null, aid: false, balance: null, tapR: null, tapL: null, feet: null, hands: null, falls: null });
  const [missing, setMissing] = useState(false);
  const [copied, setCopied] = useState('');
  const set = (patch) => setR((x) => ({ ...x, ...patch }));
  const goStep = (n) => { setStep(n); window.scrollTo(0, 0); };

  function begin(e) {
    e.preventDefault();
    if (mode === 'baseline') { setBase(null); set({ cycle: 0 }); goStep(1); return; }
    const all = Clinic.decodeAll(pasted);
    if (!all.length) { setPasteErr('No Steadi Test result found. Paste the earlier note, including the line that starts with [Steadi Test v1].'); return; }
    setPasteErr(''); setBase(all[0]); set({ cycle: Math.max(1, all[all.length - 1].cycle + 1) }); goStep(1);
  }
  function reset() {
    setStep(0); setMode(null); setPasted(''); setBase(null); setCopied(''); setMissing(false);
    setR({ date: today(), cycle: 0, tug: null, aid: false, balance: null, tapR: null, tapL: null, feet: null, hands: null, falls: null });
    window.scrollTo(0, 0);
  }

  const note = step === 5 ? Clinic.chartNote(base, r) : '';
  const items = step === 5 ? Clinic.compare(base, r) : [];
  const changes = [...items.filter((c) => c.level === 'safety'), ...items.filter((c) => c.level !== 'safety')];
  const changed = items.filter((c) => c.level === 'changed').length;
  const safety = items.length - changed;
  async function copy() {
    try { await navigator.clipboard.writeText(note); setCopied('Copied. Paste it into the patient’s note.'); }
    catch (_) { setCopied('Couldn’t copy automatically. Select the text above and copy it.'); }
  }

  return (
    <div className="wrap wide clinic">
      <div className="wizard-head">
        <button type="button" className="btn ghost small" onClick={() => (step === 0 ? go('welcome') : step === 5 ? reset() : goStep(step - 1))}><Icon name="arrowLeft" size={18} /> {step === 0 ? 'Steadi' : step === 5 ? 'Next patient' : 'Back'}</button>
        <span className="step-label">{step === 0 ? 'Steadi Test, for clinic staff' : `Step ${step} of 5: ${STEPS[step - 1]}`}</span>
      </div>
      {step > 0 && <div className="progress" aria-hidden="true">{STEPS.map((n, i) => <span key={n} className={i < step ? 'on' : ''} />)}</div>}

      {step === 0 && (
        <form className="clinic-start" onSubmit={begin}>
          <h1>Steadi Test</h1>
          <p className="lede">A 3-minute check of walking, balance, and hands, done the same way before chemotherapy and before every cycle. You need a chair with arms, a line on the floor 3 meters (10 feet) away, and this device.</p>
          <p className="fine">Nothing is saved on this device. You paste the result into the patient’s note, and paste it back here next time to compare.</p>
          <div className="opts clinic-mode" role="radiogroup" aria-label="Which visit is this?">
            <button type="button" role="radio" aria-checked={mode === 'baseline'} aria-pressed={mode === 'baseline'} onClick={() => setMode('baseline')}><span className="rb" aria-hidden="true" />Before chemotherapy starts (baseline)</button>
            <button type="button" role="radio" aria-checked={mode === 'followup'} aria-pressed={mode === 'followup'} onClick={() => setMode('followup')}><span className="rb" aria-hidden="true" />Before a later cycle</button>
          </div>
          {mode === 'followup' && (
            <label className="field">Paste the earlier Steadi Test note
              <textarea rows={6} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="[Steadi Test v1] date=… cycle=0 …" />
              <span className="hint">The whole note is fine. Today’s test is compared with the earliest result in it.</span>
            </label>
          )}
          {pasteErr && <p className="error" role="alert">{pasteErr}</p>}
          <div className="actions"><button type="submit" className="btn primary" disabled={!mode}>Start the test <Icon name="arrowRight" size={18} /></button></div>
        </form>
      )}

      {step === 1 && (
        <form className="form-list" onSubmit={(e) => {
          e.preventDefault();
          if (r.feet == null || r.hands == null || r.falls == null) { setMissing(true); return; }
          setMissing(false); goStep(2);
        }}>
          <header className="fl-head">
            <h1>Three questions for the patient</h1>
            <p className="fine">{r.cycle === 0 ? 'Baseline, before chemotherapy' : `Before cycle ${r.cycle}`}{base ? `. Comparing with ${base.date || 'the baseline'}` : ''}</p>
          </header>
          <ol className="fl-items">
            <li className={missing && r.feet == null ? 'unanswered' : ''}><div><h2>Rate the numbness or tingling in your feet over the past 7 days.</h2><p className="fine">0 means none. 10 is the worst you can imagine.</p><Scale id="cl-feet" label="Numbness or tingling in the feet" value={r.feet} onChange={(v) => set({ feet: v })} /></div></li>
            <li className={missing && r.hands == null ? 'unanswered' : ''}><div><h2>Rate the numbness or tingling in your hands over the past 7 days.</h2><p className="fine">0 means none. 10 is the worst you can imagine.</p><Scale id="cl-hands" label="Numbness or tingling in the hands" value={r.hands} onChange={(v) => set({ hands: v })} /></div></li>
            <li className={missing && r.falls == null ? 'unanswered' : ''}><div><h2>{r.cycle === 0 ? 'In the past 3 months, have you fallen or tripped?' : 'Since your last visit, have you fallen or tripped?'}</h2><Options label="Falls" value={r.falls} onChange={(v) => set({ falls: v })} options={[['none', 'No falls or trips'], ['near', 'Tripped or caught myself'], ['fall', 'Fell']]} /></div></li>
          </ol>
          {missing && <p className="error" role="alert">Please answer the questions marked above.</p>}
          <div className="form-foot"><button type="submit" className="btn primary">Next: Timed Up and Go</button></div>
        </form>
      )}

      {step === 2 && (
        <section className="test-ed">
          <div className="test-info">
            <h1>Timed Up and Go</h1>
            <ul className="instructions">
              <li><span>The patient sits in a chair with arms, back against the chair, in their usual shoes. A cane or walker is fine.</span></li>
              <li><span>Say: “When I say Go, stand up, walk to the line at your normal pace, turn, walk back, and sit down again.”</span></li>
              <li><span>Say “Go” and tap Start at the same moment. Tap Stop when they are seated.</span></li>
              <li><span>Stay beside the patient the whole time.</span></li>
            </ul>
          </div>
          <div className="test-panel">
            <Stopwatch value={r.tug} onChange={(v) => set({ tug: v })} />
            <button type="button" className="choice" aria-pressed={r.aid} onClick={() => set({ aid: !r.aid })}><span className="box">{r.aid && <Icon name="check" size={14} stroke={3} />}</span>Used a cane or walker</button>
            <div className="actions">
              <button type="button" className="btn primary" disabled={r.tug == null} onClick={() => goStep(3)}>Next: balance</button>
              <button type="button" className="btn ghost" onClick={() => { set({ tug: null, aid: false }); goStep(3); }}>Not safe to do today</button>
            </div>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="test-ed">
          <div className="test-info">
            <h1>4-stage balance</h1>
            <ul className="instructions">
              <li><span>Show the position, then stand beside the patient and hold their arm while they get into it.</span></li>
              <li><span>When they are steady, let go and tap Start. They may move their arms but not their feet. Eyes open, no cane or walker.</span></li>
              <li><span>If they hold for 10 seconds, the next stage comes up. If their feet move or they need support, tap that button and the test ends.</span></li>
            </ul>
          </div>
          <div className="test-panel">
            <BalanceStages onDone={(held) => { set({ balance: held }); goStep(4); }} />
            <div className="actions"><button type="button" className="btn ghost" onClick={() => { set({ balance: null }); goStep(4); }}>Not safe to do today</button></div>
          </div>
        </section>
      )}

      {step === 4 && (
        <TapTest onDone={(res) => { set({ tapR: res.right.rate, tapL: res.left.rate }); goStep(5); }}>
          <div className="actions"><button type="button" className="btn ghost" onClick={() => { set({ tapR: null, tapL: null }); goStep(5); }}>Skip the tap test</button></div>
        </TapTest>
      )}

      {step === 5 && (
        <section className="clinic-result">
          <h1>{r.cycle === 0 ? 'Baseline recorded' : base ? (changed ? `${changed} ${changed === 1 ? 'change' : 'changes'} since baseline` : items.length ? `No changes since baseline, ${safety === 1 ? 'one safety item' : `${safety} safety items`} below` : 'No changes since baseline') : 'Result ready'}</h1>
          {changes.length > 0 && (
            <ul className="clinic-changes">
              {changes.map((c) => <li key={c.id} className={c.level}><Icon name={c.level === 'safety' ? 'shield' : 'alert'} size={18} /><span>{c.text}</span></li>)}
            </ul>
          )}
          <label className="field">Clinic note
            <textarea className="note" rows={14} readOnly value={note} onFocus={(e) => e.target.select()} />
            <span className="hint">Paste this into the patient’s note. At the next cycle, paste it back here to compare. The last line carries the numbers.</span>
          </label>
          <div className="actions">
            <button type="button" className="btn primary" onClick={copy}><Icon name="copy" size={16} /> Copy note</button>
            <button type="button" className="btn" onClick={reset}>Start the next patient</button>
          </div>
          {copied && <p className="fine" aria-live="polite">{copied}</p>}
        </section>
      )}
    </div>
  );
}
