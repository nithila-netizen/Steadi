// First check-in and now, drawn from the person's own measurements. One picture per body area.
import { walkStretch } from '../lib/bodyAreas.js';

const both = (a, b) => a?.ok && b?.ok;

/** A 0 to 10 rating: lighter up to the first answer, darker for what was added since. */
export function Rating({ label, first, now }) {
  return (
    <div className="pic-rating" role="img" aria-label={`${label}: ${first} out of 10 at your first check-in, ${now} out of 10 now`}>
      <p><b>{label}</b><span><small>was {first}</small> <strong>{now}</strong> of 10</span></p>
      <div className="pic-track">
        {Array.from({ length: 10 }, (_, k) => <i key={k} className={k < Math.min(first, now) ? 'then' : k < now ? 'now' : k < first ? 'gone' : ''} />)}
      </div>
    </div>
  );
}

function Row({ label, value, now, h = 34, children }) {
  return (
    <div className={`pic-row${now ? ' now' : ''}`}>
      <p><span>{label}</span><b>{value}</b></p>
      {children && <svg viewBox={`0 0 320 ${h}`} aria-hidden="true">{children}</svg>}
    </div>
  );
}

// One shoe print, toes to the right, centred on 0,0; flipped for the other foot.
const SOLE = 'M-8 -3 C-10.5 -3 -10.5 3.2 -8 3.2 C-5 3.2 -3 1.6 0 2.4 C4 3.8 9.5 4 9.5 -0.6 C9.5 -5 3 -5.2 0 -3.8 C-3 -2.4 -5 -3 -8 -3 z';

function Footprints({ stretch, seconds }) {
  const x = (t) => 12 + (t / seconds) * 297;
  const { steps, pause } = stretch;
  return <>
    {steps.map((t, k) => (
      <path key={t} transform={`translate(${x(t)} ${k % 2 ? 26 : 8}) scale(1 ${k % 2 ? 1 : -1})`} d={SOLE} />
    ))}
    {pause && <text x={(x(pause[0]) + x(pause[1])) / 2} y="21" textAnchor="middle">pause</text>}
  </>;
}

const pace = (g) => `${Math.round(g.cadence)} steps a minute`;
export function WalkPicture({ base, cur }) {
  if (!both(base.gait, cur.gait)) return null;
  const span = (g) => (g.stepTimes?.length > 3 ? g.stepTimes[g.stepTimes.length - 1] - g.stepTimes[0] : 0);
  const seconds = Math.min(10, Math.floor(Math.min(span(base.gait), span(cur.gait))));
  if (seconds < 4) {
    return <div className="pic"><Row label="First check-in" value={pace(base.gait)} /><Row now label="Now" value={pace(cur.gait)} /></div>;
  }
  return (
    <div className="pic">
      <p className="pic-title">{seconds} seconds of your walk</p>
      <Row label="First check-in" value={pace(base.gait)}><Footprints stretch={walkStretch(base.gait.stepTimes, seconds)} seconds={seconds} /></Row>
      <Row now label="Now" value={pace(cur.gait)}><Footprints stretch={walkStretch(cur.gait.stepTimes, seconds)} seconds={seconds} /></Row>
    </div>
  );
}

export function TapPicture({ base, cur, hand }) {
  if (!hand) return null;
  const row = (rate) => Array.from({ length: Math.round(rate * 5) }, (_, k) => <circle key={k} cx={8 + (k / rate / 5) * 304} cy="7" r="4.6" />);
  const r0 = base.tapping[hand].rate, r1 = cur.tapping[hand].rate;
  return (
    <div className="pic">
      <p className="pic-title">5 seconds of tapping, {hand} hand</p>
      <Row label="First check-in" value={`${r0.toFixed(1)} taps a second`} h={14}>{row(r0)}</Row>
      <Row now label="Now" value={`${r1.toFixed(1)} taps a second`} h={14}>{row(r1)}</Row>
    </div>
  );
}

// The fan is as wide as the person swayed; all fans in one picture share a scale.
function Fan({ x, sway, max, now }) {
  const half = Math.max(1.5, (sway / max) * 36);
  return (
    <g className={now ? 'fan now' : 'fan'} transform={`translate(${x} 0)`}>
      <path className="fan-w" d={`M0 104 L${-half} 16 Q0 6 ${half} 16 z`} />
      <circle className="fan-p" cy="33" r="7.5" /><path className="fan-b" d="M0 45 V72 M-4 74 L-5 103 M4 74 L5 103" />
    </g>
  );
}

export function SwayPicture({ base, cur }) {
  if (!both(base.balance, cur.balance)) return null;
  const closed = both(base.balanceClosed, cur.balanceClosed);
  const pairs = [['Eyes open', base.balance.swayRms, cur.balance.swayRms]];
  if (closed) pairs.push(['Eyes closed', base.balanceClosed.swayRms, cur.balanceClosed.swayRms]);
  const max = Math.max(...pairs.flatMap((p) => [p[1], p[2]])) || 1;
  return (
    <div className="pic">
      <p className="pic-title">How far you swayed standing still</p>
      <div className="pic-sway">
        {pairs.map(([label, a, b]) => (
          <figure key={label} role="img" aria-label={`${label}: ${(b / (a || 1)).toFixed(1)} times the sway of your first check-in`}>
            <svg viewBox="0 0 160 110" aria-hidden="true"><line x1="6" x2="154" y1="106" y2="106" /><Fan x={42} sway={a} max={max} /><Fan x={118} sway={b} max={max} now /></svg>
            <p aria-hidden="true"><span>First</span><b>Now</b></p>
            <figcaption>{label}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
