import { useMemo } from 'react';
import Icon from '../components/Icon.jsx';
import { BandChart } from '../components/Viz.jsx';
import FunctionTwin from '../core/twin.js';
import Trends from '../core/trends.js';
import { checkinsForTwin, hasExcludedPhysicalMeasurements } from '../core/checkinSource.js';
import { useStore } from '../store.jsx';
import { fmtDate, fmtLong, greeting, today } from '../lib/format.js';
import { checkinStatus } from '../core/schedule.js';
import QuickLog from '../components/QuickLog.jsx';
import { changeRow, careTeamLine } from '../lib/changes.js';

export default function Home({ go }) {
  const { user, checkins, scans, schedule } = useStore();
  const twinInputs = useMemo(
    () => checkinsForTwin(checkins, user?.mode === 'demo'),
    [checkins, user?.mode],
  );
  const twin = useMemo(() => FunctionTwin.run(twinInputs), [twinInputs]);
  const last = checkins[checkins.length - 1];
  const step = twin[twin.length - 1];
  const flags = checkins.length > 1 ? Trends.compare(twinInputs[0], twinInputs[twinInputs.length - 1]) : [];
  const level = flags.length ? Trends.overall(flags) : null;
  const doneToday = last?.date === today() && !last.demo;
  const demoMode = user?.mode === 'demo';
  const sched = checkinStatus(schedule, demoMode ? checkins.map((c) => ({ ...c, demo: false })) : checkins, today());
  const upToDate = doneToday || !!sched.doneForNext;
  const when = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);
  const nextLine = sched.next
    ? `Your next infusion is ${fmtLong(sched.next)}, ${when(sched.daysUntil)}.${sched.due ? ' Your check-in is due.' : sched.doneForNext ? ' You’ve already checked in for it.' : ''}`
    : null;

  const sinceLast = twinInputs.length > 1 ? Trends.compare(twinInputs[twinInputs.length - 2], twinInputs[twinInputs.length - 1]) : [];
  // Biggest changes first, as "Walking pace: 17% slower" rather than a full sentence.
  const notes = [...sinceLast].sort((a, b) => (b.level === 'notable') - (a.level === 'notable')).slice(0, 3)
    .map((f) => { const r = changeRow(f); return { id: f.id, label: r.label, detail: r.how || (r.was != null ? `${r.was} → ${r.now}` : '') }; });
  const worse = step?.surprise === 'worse';
  const tell = careTeamLine(level);
  return (
    <div className="wrap wide home-ed">
      <section className="ed-hero" aria-labelledby="greet-h">
        <div>
          <h1 id="greet-h">{greeting()},<br />{user.name}.</h1>
          <p className="mono ed-kicker ed-date">{fmtDate(today())}</p>
        </div>
        <div className="ed-next">
          {nextLine && <p className="ed-next-t">{nextLine}</p>}
          {!upToDate && <p className="ed-next-t">{checkins.length ? 'Your check-in takes about two minutes.' : 'Start with a two-minute check-in. It becomes your starting point.'}</p>}
          <button type="button" className="btn primary" onClick={() => go(upToDate ? 'twin' : 'checkin')}>
            {upToDate ? 'See my results' : checkins.length ? 'Start check-in' : 'Do your first check-in'} <Icon name="arrowRight" size={18} />
          </button>
          {!schedule.length && <p className="fine"><button type="button" className="linkish" onClick={() => go('schedule')}>Add your infusion dates to get reminders</button></p>}
        </div>
      </section>

      {checkins.length > 0 && (
        <section className="ed-twin" aria-labelledby="twin-sum">
          <div className="ed-twin-chart">
            <div className="ed-twin-head">
              <h2 id="twin-sum">{checkins.length === 1 ? 'Your starting point is set.' : <>{Math.round(step.score)}<small> out of 100</small></>}</h2>
            </div>
            <p className="ed-twin-what">{checkins.length === 1
              ? 'After your next check-in, you’ll see how your walking, balance, and hands compare with today.'
              : 'Your walking, balance, and hand function. 100 is how you were at your first check-in. Lower means more change.'}</p>
            {tell && <p className={`care-line ${tell.level}`}><span className="dot" aria-hidden="true" /><span><b>{tell.lead}</b> {tell.text}</span></p>}
            {checkins.length > 1 && <BandChart steps={twin} selected={twin.length - 1} compact />}
            {worse && <p className="ed-worse">This cycle changed more than your own pattern expected. Worth mentioning to your care team.</p>}
          </div>
          <aside className="ed-side">
            <h3>Since last time</h3>
            {checkins.length < 2 ? <p className="muted">Changes appear after your second check-in.</p>
              : notes.length ? <ul className="ed-notes">{notes.map((f) => <li key={f.id}><b>{f.label}</b>{f.detail && <span>{f.detail}</span>}</li>)}</ul>
              : <p>Nothing changed enough to point out.</p>}
            {user?.mode !== 'demo' && hasExcludedPhysicalMeasurements(checkins) && <p className="fine">Sample measurements are left out of your score.</p>}
            <p className="fine">An experimental estimate, not a diagnosis.</p>
            <button type="button" className="btn small" onClick={() => go('twin')}>See what changed <Icon name="arrowRight" size={16} /></button>
          </aside>
        </section>
      )}

      {checkins.length > 0 && <QuickLog sinceDate={last.date} />}

      <section className="home-more" aria-label="Also in Steadi">
        <button type="button" onClick={() => go('report')}><Icon name="report" size={20} /><span><b>Share with your care team</b><small>One page to copy, print, or show.</small></span><Icon name="arrowRight" size={18} /></button>
        <button type="button" onClick={() => go('scans')}><Icon name="scan" size={20} /><span><b>Scan reports</b><small>{scans.length ? `${scans.length} added` : 'Optional'}</small></span><Icon name="arrowRight" size={18} /></button>
        {schedule.length > 0 && <button type="button" onClick={() => go('schedule')}><Icon name="calendar" size={20} /><span><b>Infusion dates</b><small>{schedule.length} saved, with reminders</small></span><Icon name="arrowRight" size={18} /></button>}
      </section>
    </div>
  );
}
