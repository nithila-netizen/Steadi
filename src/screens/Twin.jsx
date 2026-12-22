import { useMemo } from 'react';
import ProCtcae from '../core/proCtcae.js';
import Icon from '../components/Icon.jsx';
import { BandChart, Sparkline, DualTimeline } from '../components/Viz.jsx';
import FunctionTwin from '../core/twin.js';
import Trends from '../core/trends.js';
import Scans from '../core/scans.js';
import { checkinsForTwin } from '../core/checkinSource.js';
import { useStore } from '../store.jsx';
import { bringUpItems } from '../lib/changes.js';
import { eventsSince } from '../core/schedule.js';
import BodyScene from '../components/BodyScene.jsx';
import { Rating, WalkPicture, SwayPicture, TapPicture } from '../components/ChangePictures.jsx';
import { bodyAreas, startingAreas } from '../lib/bodyAreas.js';

function tapRate(c) {
  const t = c.tapping; if (!t) return null;
  const v = [t.right, t.left].filter((x) => x?.ok).map((x) => x.rate);
  return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null;
}

function AreaCard({ area, base, cur }) {
  const was = base.symptoms || {}, now = cur.symptoms || {};
  // The 0 to 10 picture already leads with the number, so don't print it twice.
  const rated = /^(Numbness|Pain) /.test(area.headline);
  return (
    <section className="area-card" id={`area-${area.id}`} tabIndex={-1} aria-labelledby={`area-${area.id}-h`}>
      <h3 id={`area-${area.id}-h`}>{area.title}{!rated && <span>{area.headline}</span>}</h3>
      {area.id === 'feet' && <>
        <Rating label="Numbness or tingling" first={was.feetNumb || 0} now={now.feetNumb || 0} />
        <Rating label="Burning or pain" first={was.feetPain || 0} now={now.feetPain || 0} />
      </>}
      {area.id === 'walking' && <WalkPicture base={base} cur={cur} />}
      {area.id === 'balance' && <SwayPicture base={base} cur={cur} />}
      {area.id === 'hands' && <>
        <Rating label="Numbness or tingling" first={was.handsNumb || 0} now={now.handsNumb || 0} />
        <TapPicture base={base} cur={cur} hand={area.hand} />
      </>}
      {area.also.length > 0 && <ul className="area-also">{area.also.map((t) => <li key={t}>{t}</li>)}</ul>}
    </section>
  );
}

const METRICS = [
  { name: 'Walking pace', unit: 'steps/min', get: (c) => (c.gait?.ok ? c.gait.cadence : null), hint: 'Steps per minute' },
  { name: 'Step evenness', unit: 'of 1', get: (c) => (c.gait?.ok ? c.gait.stepRegularity : null), hint: 'Closer to 1 is more even', min: 0, max: 1 },
  { name: 'Step timing variation', unit: '%', get: (c) => (c.gait?.ok ? c.gait.stepTimeCV : null), hint: 'Higher means less steady timing' },
  { name: 'Standing sway', unit: 'index', get: (c) => (c.balance?.ok ? +(c.balance.swayRms * 100).toFixed(1) : null), hint: 'Higher means more wobble' },
  { name: 'Sway, front to back', unit: 'index', get: (c) => (c.balance?.ok && c.balance.swayApRms != null ? +(c.balance.swayApRms * 100).toFixed(1) : null), hint: 'Higher means more forward and back wobble' },
  { name: 'Sway, side to side', unit: 'index', get: (c) => (c.balance?.ok && c.balance.swayMlRms != null ? +(c.balance.swayMlRms * 100).toFixed(1) : null), hint: 'Higher means more side to side wobble' },
  { name: 'Sway speed', unit: 'per second', get: (c) => (c.balance?.ok && c.balance.swayFreqHz != null ? c.balance.swayFreqHz : null), hint: 'How many times a second you sway back and forth' },
  { name: 'Eyes-closed sway', unit: '× eyes open', get: (c) => (c.balance?.ok && c.balanceClosed?.ok ? +(c.balanceClosed.swayRms / c.balance.swayRms).toFixed(2) : null), hint: 'Higher means you rely more on your eyes' },
  { name: 'Tapping speed', unit: 'taps/s', get: tapRate, hint: 'Average of both hands' },
  { name: 'Feet symptoms', unit: '/10', get: (c) => Math.max(c.symptoms?.feetNumb || 0, c.symptoms?.feetPain || 0), hint: 'Your own rating', min: 0, max: 10 },
  { name: 'Hand symptoms', unit: '/10', get: (c) => c.symptoms?.handsNumb || 0, hint: 'Your own rating', min: 0, max: 10 },
  ...ProCtcae.ITEMS.map((x) => ({ name: x.short, unit: '', get: (c) => c.proCtcae?.[x.id] ?? null, fmt: (v) => (v == null ? '—' : x.scale[v]), hint: `Your answer, from ${x.scale[0].toLowerCase()} to ${x.scale[4].toLowerCase()}`, min: 0, max: 4 })),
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
  const { checkins, scans, user, events } = useStore();
  const demoMode = user?.mode === 'demo';
  const twinInputs = useMemo(
    () => checkinsForTwin(checkins, demoMode),
    [checkins, demoMode],
  );
  const twin = useMemo(() => FunctionTwin.run(twinInputs), [twinInputs]);
  const tumor = useMemo(() => Scans.tumorSeries(scans), [scans]);

  if (!checkins.length) {
    return (
      <div className="wrap">
        <h1>Your results</h1>
        <div className="card"><p>Your results appear after your first check-in. It takes about two minutes.</p>
          <div className="actions" style={{ marginBottom: 0 }}><button type="button" className="btn primary" onClick={() => go('checkin')}>Start my first check-in <Icon name="arrowRight" size={18} /></button></div></div>
      </div>
    );
  }
  const i = checkins.length - 1;
  const base = checkins[0], cur = checkins[i], step = twin[i];
  const personalBase = twinInputs[0] || base;
  const personalCur = twinInputs[i] || cur;
  const flags = Trends.compare(personalBase, personalCur);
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

  const items = bringUpItems({ flags, step, prevStep: twin[i - 1], events: eventsSince(events, cur.date) });
  // Things to bring up that aren't about one part of the body: the score itself, and falls logged between check-ins.
  const wider = items.filter((it) => it.key === 'score' || it.key === 'logged');
  const areas = i === 0 ? startingAreas(personalCur) : bodyAreas(flags, personalBase, personalCur);
  const bringUp = areas.filter((a) => a.level === 'notable');
  const smaller = areas.filter((a) => a.level === 'watch');
  const showArea = (id) => {
    const card = document.getElementById(`area-${id}`);
    card?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    card?.focus({ preventScroll: true });
  };
  const listening = i > 0 ? FunctionTwin.disagreements(step) : null;

  return (
    <div className="wrap wide page-ed tw-page">
      <section className="tw-hero" aria-labelledby="twin-h">
        <div className="tw-lead">
          <h1 id="twin-h">Your score</h1>
          <div className="tw-score">
            <b>{Math.round(step.score)}</b>
            <span>out of 100</span>
          </div>
          <p className="tw-sub">{i === 0
            ? 'This is your starting point. Your next check-in will be compared with it.'
            : 'You started at 100. A lower score means more change in your walking, balance, and hands.'}</p>
        </div>
        <BodyScene areas={areas} onPick={i > 0 ? showArea : null} />
      </section>
      {sourceNotice && <p className="notice rose" role="note">{sourceNotice}</p>}
      {symptomsOnly && !sampleOnlyPhysical && <p className="notice rose" role="note">This check-in only had your answers. Walking, balance, and hands weren’t measured.</p>}
      {sampleOnlyPhysical && <p className="notice rose" role="note">This check-in only has sample measurements, so only your answers count toward your score.</p>}

      {(bringUp.length > 0 || wider.length > 0) && <section className="tw-areas" aria-labelledby="bring-h">
        <h2 id="bring-h">Bring these up at your next appointment</h2>
        {wider.map((it) => <p key={it.key} className={`tw-wider ${it.key}`}><Icon name="alert" size={22} /><span><b>{it.title}</b> {it.points.join('. ')}</span></p>)}
        <div className="area-grid">{bringUp.map((a) => <AreaCard key={a.id} area={a} base={personalBase} cur={personalCur} />)}</div>
      </section>}
      {smaller.length > 0 && <section className="tw-areas" aria-labelledby="small-h">
        <h2 id="small-h">Smaller changes</h2>
        <div className="area-grid">{smaller.map((a) => <AreaCard key={a.id} area={a} base={personalBase} cur={personalCur} />)}</div>
      </section>}
      {i > 0 && !flags.length && !wider.length && <p className="tw-calm">Nothing changed enough to point out.</p>}
      <div className="tw-act">
        <button type="button" className="btn primary" onClick={() => go('report')}><Icon name="report" size={18} /> {items.length ? 'Show this to my care team' : 'Share with my care team'}</button>
        {i > 0 && <p>Fell and got hurt, or suddenly feel much worse? <b>Call your care team today.</b></p>}
      </div>

      {i > 0 && <section className="tw-chart" aria-label="Your score at each check-in">
        <h2>Your score at each check-in</h2>
        <BandChart steps={twin} selected={i} />
      </section>}
      <div className="page-ed-body">

      <h2>More detail</h2>
      <details className="more tw-more">
      <summary>Each measurement over time</summary>
      <div className="trends">
        {METRICS.map((m) => {
          const vals = checkins.map(m.get);
          return (
            <div className="card trend" key={m.name}>
              <h3>{m.name}</h3>
              <div><span className="val">{m.fmt ? m.fmt(vals[i]) : vals[i] ?? '—'}</span> <span className="muted">{m.unit}</span></div>
              <p className="fine" style={{ margin: 0 }}>{m.hint}</p>
              <Sparkline values={vals} selected={i} min={m.min} max={m.max} label={`${m.name}: ${vals.map((v) => v ?? 'none').join(', ')}`} />
            </div>
          );
        })}
      </div>
      </details>

      {scans.length > 0 && <details className="more tw-more">
      <summary>Your scans and your score, side by side</summary>
      <section className="card">
        <p className="muted" style={{ marginTop: 0 }}>Tumor sizes come from your radiology reports. When two doctors read the same scan, the shaded bar shows the range between them.</p>
        <DualTimeline tumor={tumor} twin={twin} />
      </section>
      </details>}

      <details className="more tw-more">
        <summary>How the score works</summary>
        <p>Steadi calls this your function twin. Each test on its own is noisy, so the twin combines your walking, balance, tapping, and symptom answers, trusts the steadier ones more, and gives one score. 100 is how you were at your first check-in.</p>
        <p>After a few cycles it learns your own pattern. If your score drops faster than that pattern, it shows up under “Bring this up at your next appointment”.</p>
        {i > 0 && <>
          <p className="muted">{listening || ''} The bar shows each signal; the tick is the combined score. “Counts” is how much each signal adds.</p>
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
          <p className="fine">The twin is unsure by a few points: this time your score is likely between {Math.round(step.scoreLow)} and {Math.round(step.scoreHigh)}.</p>
        </>}
        <p className="fine">Under the hood it is an experimental state-space model (a Kalman filter). It estimates function, not your nerves directly. Changes can come from nerve side effects, tiredness, anemia, pain, or other causes. Its settings aren’t clinically calibrated, it doesn’t predict your future, and it isn’t a diagnosis.</p>
      </details>
      </div>
    </div>
  );
}
