import { useEffect, useRef, useState } from 'react';
import Gait from '../core/gait.js';
import { buzz } from '../lib/sensors.js';

const TAP_S = 10;
const READY = 'Rest your phone on a table. Start whenever you’re ready.';

/**
 * Alternating two-circle tap test, right hand then left.
 * Calls onDone({ right, left }) with Gait.analyzeTapping results.
 * Unmounting stops the timer, so a parent cancels it by leaving the step.
 */
export default function TapTest({ onDone, children }) {
  const tap = useRef({ hand: 'right', taps: [], start: 0, target: 0, timer: 0, results: {}, done: false });
  const [ui, setUi] = useState({ hand: 'right', remaining: TAP_S, target: 0, msg: READY, error: '' });
  useEffect(() => () => clearInterval(tap.current.timer), []);

  function endHand() {
    const t = tap.current; clearInterval(t.timer);
    const r = Gait.analyzeTapping(t.taps, TAP_S);
    if (!r.ok) { t.taps = []; t.start = 0; setUi((u) => ({ ...u, remaining: TAP_S, error: r.reason })); return; }
    t.results[t.hand] = r;
    if (t.hand === 'right') {
      t.hand = 'left'; t.taps = []; t.start = 0; t.target = 0; buzz(150);
      setUi({ hand: 'left', remaining: TAP_S, target: 0, msg: `Right hand: ${r.rate} taps per second. Start the left hand whenever you’re ready.`, error: '' });
    } else {
      t.done = true;
      buzz([150, 80, 150]);
      onDone(t.results);
    }
  }
  function onTap(which) {
    const t = tap.current; if (t.done) return;
    const now = performance.now();
    if (!t.start) {
      t.start = now;
      t.timer = setInterval(() => {
        const left = TAP_S - (performance.now() - t.start) / 1000;
        setUi((u) => ({ ...u, remaining: Math.max(0, Math.ceil(left)) }));
        if (left <= 0) endHand();
      }, 100);
    }
    const hit = which === t.target;
    t.taps.push({ t: now - t.start, hit, target: t.target });
    if (hit) { t.target = 1 - t.target; setUi((u) => ({ ...u, target: t.target, error: '' })); }
  }

  return (
    <section className="test-ed tap-ed">
      <h1>Tap test for your hands</h1>
      <p className="lede">Use your <strong>{ui.hand}</strong> index finger. Tap the two circles back and forth, one then the other, as fast as you comfortably can. The 10 seconds start with your first tap.</p>
      <div className="card tap-area">
        <button type="button" className={`tap-target${ui.target === 0 ? ' next' : ''}`} aria-label="Left circle" onPointerDown={(e) => { e.preventDefault(); onTap(0); }} />
        <div className="tap-mid"><span className="t">{ui.remaining}</span><span className="fine">{ui.hand === 'right' ? 'Right hand' : 'Left hand'}</span></div>
        <button type="button" className={`tap-target${ui.target === 1 ? ' next' : ''}`} aria-label="Right circle" onPointerDown={(e) => { e.preventDefault(); onTap(1); }} />
      </div>
      <p aria-live="polite">{ui.msg}</p>
      {ui.error && <p className="error" role="alert">{ui.error}</p>}
      {children}
    </section>
  );
}
