import { useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import Gait from '../core/gait.js';
import { requestMotion, record } from '../lib/sensors.js';

// A testing page for checking the motion sensors on a real phone.
// Not linked from the app: open #sensortest. Nothing here is saved to a profile.
const WALK_S = 30, STAND_S = 20;

function stats(samples) {
  if (!samples.length) return null;
  let maxGap = 0;
  for (let i = 1; i < samples.length; i++) maxGap = Math.max(maxGap, samples[i].t - samples[i - 1].t);
  const span = (samples[samples.length - 1].t - samples[0].t) / 1000;
  return { readings: samples.length, rate: Math.round((samples.length - 1) / span), maxGapMs: Math.round(maxGap) };
}

export default function SensorTest({ go }) {
  const [ui, setUi] = useState({ busy: false, msg: '', error: '' });
  const [runs, setRuns] = useState([]);
  const [counted, setCounted] = useState('');
  const ctrl = useRef(null);

  async function run(kind) {
    const controller = new AbortController(); ctrl.current = controller;
    setUi({ busy: true, msg: 'Put your phone in your front trouser pocket…', error: '' });
    try {
      await requestMotion({ signal: controller.signal });
      const seconds = kind === 'walk' ? WALK_S : STAND_S;
      const samples = await record({
        seconds, signal: controller.signal,
        startWord: kind === 'walk' ? 'Start walking. Count your steps.' : 'Feet together. Stand still.',
        onTick: ({ phase, remaining }) => setUi((u) => ({ ...u, msg: phase === 'leadin' ? `Starting in ${remaining}…` : `${kind === 'walk' ? 'Walking' : 'Standing'}… ${remaining} s` })),
      });
      const result = kind === 'walk' ? Gait.analyze(samples) : Gait.analyzeBalance(samples, { trimSeconds: 1 });
      setRuns((r) => [{ kind, at: new Date().toISOString(), ua: navigator.userAgent, stats: stats(samples), result, samples }, ...r]);
      setUi({ busy: false, msg: '', error: '' });
    } catch (e) {
      setUi({ busy: false, msg: '', error: controller.signal.aborted ? '' : e.message });
    }
  }

  function download(r) {
    const blob = new Blob([JSON.stringify({ ...r, countedSteps: r.kind === 'walk' && counted ? +counted : null })], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `steadi-${r.kind}-${r.at.slice(0, 19).replace(/[:T]/g, '-')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  return (
    <div className="wrap">
      <h1>Sensor test</h1>
      <p className="muted">For checking that this phone’s motion sensors give sensible results. Nothing here is saved to a profile.</p>
      <section className="card">
        <h3>Walk, {WALK_S} seconds</h3>
        <p>Phone in a front trouser pocket. Walk at your usual pace in a straight line, and count your steps out loud from the moment you hear “Start” until “Stop”.</p>
        <div className="actions" style={{ marginBottom: 0 }}>
          <button type="button" className="btn primary" disabled={ui.busy} onClick={() => run('walk')}><Icon name="play" size={16} /> Start walk test</button>
          <button type="button" className="btn" disabled={ui.busy} onClick={() => run('stand')}>Start standing test</button>
          {ui.busy && <button type="button" className="btn ghost" onClick={() => ctrl.current?.abort()}>Cancel</button>}
        </div>
        {ui.msg && <p className="notice" role="status">{ui.msg}</p>}
        {ui.error && <p className="notice rose" role="alert">{ui.error}</p>}
      </section>

      {runs.map((r, i) => {
        const ok = r.result.ok;
        const diff = r.kind === 'walk' && ok && counted ? Math.round(((r.result.steps - +counted) / +counted) * 100) : null;
        return (
          <section className="card" key={r.at}>
            <h3>{r.kind === 'walk' ? 'Walk' : 'Standing'} · {new Date(r.at).toLocaleTimeString()}</h3>
            {r.stats && <p className="fine">{r.stats.readings} readings, {r.stats.rate} per second, longest gap {r.stats.maxGapMs} ms</p>}
            {!ok && <p className="notice rose">Rejected: {r.result.reason}</p>}
            {ok && r.kind === 'walk' && <>
              <p><b>{r.result.steps}</b> steps detected in the middle {r.result.durationSec} s (the first and last 2 seconds are skipped).<br />{r.result.cadence} steps/min, step evenness {r.result.stepRegularity}</p>
              {i === 0 && <label className="fine">Steps you counted over the whole {WALK_S} s: <input type="number" inputMode="numeric" value={counted} onChange={(e) => setCounted(e.target.value)} style={{ width: 80 }} /></label>}
              {diff != null && <p className="fine">Detected vs counted: {diff > 0 ? '+' : ''}{diff}%. Expect about 13% fewer detected, because 4 of the 30 seconds are skipped.</p>}
            </>}
            {ok && r.kind === 'stand' && <p>Sway {r.result.swayRms} (higher means more wobble)</p>}
            <button type="button" className="linkish" onClick={() => download(r)}>Download the raw recording</button>
          </section>
        );
      })}
      <button type="button" className="linkish" onClick={() => go('')}>Back to Steadi</button>
    </div>
  );
}
