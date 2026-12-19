import { useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { BandChart, Sparkline, DualTimeline } from '../components/Viz.jsx';
import FunctionTwin from '../core/twin.js';
import Trends from '../core/trends.js';
import Scans from '../core/scans.js';
import { checkinsForTwin } from '../core/checkinSource.js';
import { useStore } from '../store.jsx';
import { fmtDate } from '../lib/format.js';
import { changeRow, AREAS_ORDER, careTeamLine } from '../lib/changes.js';

function tapRate(c) {
  const t = c.tapping; if (!t) return null;
  const v = [t.right, t.left].filter((x) => x?.ok).map((x) => x.rate);
  return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null;
}

function ChangeList({ flags }) {
  const rows = flags.map((f) => ({ ...changeRow(f), id: f.id }));
  return (
    <div className="changes">
      {AREAS_ORDER.map((a) => {
        const rs = rows.filter((r) => r.area === a);
        if (!rs.length) return null;
        return (
          <details key={a} className="chg-group">
            <summary><span className="chg-area">{a}</span><span className="chg-sum">{rs.map((r) => r.label).join(', ')}</span></summary>
            <ul>
              {rs.map((r) => (
                <li key={r.id}>
                  <div><b>{r.label}</b>{r.how && <span>{r.how}</span>}</div>
                  {r.was != null && <p className="chg-vals"><span>{r.was}</span><i aria-label="to">→</i><b>{r.now}</b></p>}
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </div>
  );
}

const METRICS = [
  { name: 'Walking pace', unit: 'steps/min', get: (c) => (c.gait?.ok ? c.gait.cadence : null), hint: 'Steps per minute' },
  { name: 'Step evenness', unit: 'of 1', get: (c) => (c.gait?.ok ? c.gait.stepRegularity : null), hint: 'Closer to 1 is more even', min: 0, max: 1 },
  { name: 'Step timing variation', unit: '%', get: (c) => (c.gait?.ok ? c.gait.stepTimeCV : null), hint: 'Higher means less steady timing' },
  { name: 'Standing sway', unit: 'index', get: (c) => (c.balance?.ok ? +(c.balance.swayRms * 100).toFixed(1) : null), hint: 'Higher means more wobble' },
  { name: 'Eyes-closed sway', unit: '× eyes open', get: (c) => (c.balance?.ok && c.balanceClosed?.ok ? +(c.balanceClosed.swayRms / c.balance.swayRms).toFixed(2) : null), hint: 'Higher means you rely more on your eyes' },
  { name: 'Tapping speed', unit: 'taps/s', get: tapRate, hint: 'Average of both hands' },
  { name: 'Feet symptoms', unit: '/10', get: (c) => Math.max(c.symptoms?.feetNumb || 0, c.symptoms?.feetPain || 0), hint: 'Your own rating', min: 0, max: 10 },
  { name: 'Hand symptoms', unit: '/10', get: (c) => c.symptoms?.handsNumb || 0, hint: 'Your own rating', min: 0, max: 10 },
];

function sourceKind(checkin) {
  const taskSources = Object.values(checkin.measurementSources || {});
  const hasSample = taskSources.includes('sample');
  const hasSensor = taskSources.includes('sensor');
  if (hasSample && (hasSensor || checkin.source === 'sensor')) return 'mixed';
  if (hasSample) return 'sample';
  if (hasSensor && checkin.source === 'sample') return 'mixed';
  return checkin.source || (checkin.demo ? 'simulated' : 'unknown');
}

function sourceDescription(checkin) {
  switch (sourceKind(checkin)) {
    case 'sensor': return 'Phone sensor measurements.';
    case 'sample': return 'Sample measurements; not captured from the phone.';
    case 'mixed': return 'A mix of sample data and phone sensor measurements.';
    case 'simulated': return 'Simulated demo data.';
    default: return 'Measurement source was not recorded.';
  }
}

export default function Twin({ go }) {
  const { checkins, scans, user } = useStore();
  const demoMode = user?.mode === 'demo';
  const [sel, setSel] = useState(checkins.length - 1);
  useEffect(() => { setSel(checkins.length - 1); }, [checkins.length]);
  const twinInputs = useMemo(
    () => checkinsForTwin(checkins, demoMode),
    [checkins, demoMode],
  );
  const twin = useMemo(() => FunctionTwin.run(twinInputs), [twinInputs]);
  const tumor = useMemo(() => Scans.tumorSeries(scans), [scans]);

  if (!checkins.length) {
    return (
      <div className="wrap">
        <h1>Your function twin</h1>
        <div className="card"><p>Your twin appears after your first check-in. It takes about two minutes.</p>
          <div className="actions" style={{ marginBottom: 0 }}><button type="button" className="btn primary" onClick={() => go('checkin')}>Start my first check-in <Icon name="arrowRight" size={18} /></button></div></div>
      </div>
    );
  }
  const i = Math.min(sel, checkins.length - 1);
  const base = checkins[0], cur = checkins[i], step = twin[i];
  const personalBase = twinInputs[0] || base;
  const personalCur = twinInputs[i] || cur;
  const flags = Trends.compare(personalBase, personalCur);
  const level = i === 0 || !flags.length ? null : Trends.overall(flags);
  const sourceNotes = checkins
    .map((c) => ({ cycle: c.cycle, source: sourceKind(c), description: sourceDescription(c) }))
    .filter((c, index) => c.source !== 'sensor'
      || Object.values(checkins[index].measurementSources || {}).includes('sample'));
  // One short line instead of a per-cycle list; the demo strip already covers demo data.
  const sourceNotice = sourceNotes.length && !demoMode
    ? 'Some check-ins used sample measurements instead of your phone’s sensors. Those are left out of your score; your symptom answers still count.'
    : '';
  const symptomsOnly = !personalCur.gait?.ok && !personalCur.balance?.ok && !personalCur.balanceClosed?.ok
    && !personalCur.tapping?.right?.ok && !personalCur.tapping?.left?.ok;
  const sampleOnlyPhysical = symptomsOnly && (cur.gait?.ok || cur.balance?.ok || cur.balanceClosed?.ok
    || cur.tapping?.right?.ok || cur.tapping?.left?.ok);

  const eva = i > 0 ? FunctionTwin.expectedVsActual(step) : null;
  const tell = careTeamLine(level);
  const listening = i > 0 ? FunctionTwin.disagreements(step) : null;

  return (
    <div className="wrap wide page-ed tw-page">
      <section className="tw-hero" aria-labelledby="twin-h">
        <h1 id="twin-h">Your function twin</h1>
        <p className="mono tw-k">Cycle {cur.cycle}, {fmtDate(cur.date)}</p>
        <div className="tw-score">
          <b>{Math.round(step.score)}</b>
          <span>out of 100<em>{i === 0 ? 'your starting point' : `likely ${Math.round(step.scoreLow)} to ${Math.round(step.scoreHigh)}`}</em></span>
        </div>
        <p className="tw-sub">One score for your walking, balance, and hand function. 100 is how you were at your first check-in. Lower means more change.</p>
        {eva && <p className={eva.direction === 'faster' ? 'tw-eva-line worse' : 'tw-eva-line'}>{eva.line} <span className="muted">Expected about {eva.expected}.</span></p>}
        {tell && <p className={`care-line ${tell.level}`}><span className="dot" aria-hidden="true" /><span><b>{tell.lead}</b> {tell.text}</span></p>}
      </section>
      {sourceNotice && <p className="notice rose" role="note">{sourceNotice}</p>}
      {symptomsOnly && !sampleOnlyPhysical && <p className="notice rose" role="note">Symptoms-only check-in. Walking, balance, and hands weren’t measured this time.</p>}
      {sampleOnlyPhysical && <p className="notice rose" role="note">This check-in only has sample measurements, so only your symptom answers count toward your score.</p>}
      <section className="tw-chart" aria-label="Your score at each cycle">
        <div className="tw-chart-top"><h2>Your score at each cycle</h2></div>
        <BandChart steps={twin} selected={i} showRange />
        <ul className="legend" aria-label="Chart key">
          <li><span className="k k-line" />Your score</li>
          <li><span className="k k-band" />Likely range</li>
          {twin.some((s) => s.surprise === 'worse') && <li><span className="k k-worse" />Red point: changed more than your own pattern expected</li>}
        </ul>
        {checkins.length > 1 && <div className="beads" role="tablist" aria-label="Choose a check-in">
          {checkins.map((c, k) => (
            <button key={c.id} type="button" role="tab" aria-selected={k === i} className="bead" onClick={() => setSel(k)} aria-label={`Cycle ${c.cycle}, ${fmtDate(c.date)}`}>C{c.cycle}<small>{fmtDate(c.date)}</small></button>
          ))}
        </div>}
      </section>
      <div className="page-ed-body">

      {i > 0 && <>
        <h2>What changed since your first check-in</h2>
        {flags.length ? <><p className="muted chg-intro">Tap an area to see the numbers.</p><ChangeList flags={flags} /></>
          : <p className="muted">Nothing changed enough to point out.</p>}
      </>}
      {i === 0 && <p className="muted">{checkins.length === 1 ? 'This is your starting point. Your next check-in will be compared with it.' : 'This is your starting point. Pick a later cycle to see what changed.'}</p>}

      <div className="actions">
        <button type="button" className="btn primary" onClick={() => go('report')}><Icon name="report" size={18} /> Share with my care team</button>
      </div>

      <h2>More detail</h2>
      <details className="more tw-more">
      <summary>Each measurement over time</summary>
      <div className="trends">
        {METRICS.map((m) => {
          const vals = checkins.map(m.get);
          return (
            <div className="card trend" key={m.name}>
              <h3>{m.name}</h3>
              <div><span className="val">{vals[i] ?? '—'}</span> <span className="muted">{m.unit}</span></div>
              <p className="fine" style={{ margin: 0 }}>{m.hint}</p>
              <Sparkline values={vals} selected={i} min={m.min} max={m.max} label={`${m.name}: ${vals.map((v) => v ?? 'none').join(', ')}`} />
            </div>
          );
        })}
      </div>
      </details>

      <details className="more tw-more">
      <summary>Your scans and your function, side by side</summary>
      <section className="card">
        <p className="muted" style={{ marginTop: 0 }}>Tumor sizes come from your radiology reports. When two doctors read the same scan, the shaded bar shows the range between them. The app never weighs one against the other: that’s a conversation for you and your oncologist.</p>
        <DualTimeline tumor={tumor} twin={twin} />
        <div className="actions" style={{ marginBottom: 0 }}><button type="button" className="btn rose" onClick={() => go('scans')}><Icon name="scan" size={18} /> {scans.length ? 'View scan reports' : 'Add a scan report'}</button></div>
      </section>
      </details>

      <details className="more tw-more">
        <summary>How the twin works</summary>
        <p>Each test on its own is noisy. The twin combines your walking, balance, tapping, and symptom answers, trusts the steadier ones more, and gives one score. 100 is how you were at your first check-in.</p>
        {i > 0 && <>
          <p className="muted">{listening || ''} The bar shows each signal; the tick is the twin’s combined score. “Counts” is how much each signal contributes.</p>
          <div className="card drivers">
            {step.signals.map((g) => {
              const v = g.score == null ? null : Math.max(0, Math.min(100, g.score));
              return (
                <div key={g.id} className={`driver${v == null ? ' missing' : ''}`}>
                  <span>{g.label}</span>
                  <span className="track" aria-hidden="true">{v != null && <span className="fill" style={{ width: `${v}%` }} />}<span className="est" style={{ left: `${Math.min(99, step.score)}%` }} /></span>
                  <span className="v">{v == null ? 'not measured' : `${Math.round(v)}, counts ${Math.round(g.share * 100)}%`}</span>
                </div>
              );
            })}
          </div>
        </>}
        <p>Under the hood it is an experimental state-space model (a Kalman filter). It assumes each chemo cycle may bring a little change, compares that expectation with your signals, and learns your own pattern after a few cycles. The likely range is the model’s uncertainty, not a clinical confidence interval.</p>
        <p>It estimates function, not your nerves directly. Changes can come from nerve side effects, tiredness, anemia, pain, or other causes. Its settings aren’t clinically calibrated, it doesn’t predict your future, and it isn’t a diagnosis.</p>
      </details>
      </div>
    </div>
  );
}
