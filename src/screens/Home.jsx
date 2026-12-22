import { useMemo } from 'react';
import Icon from '../components/Icon.jsx';
import { BandChart } from '../components/Viz.jsx';
import BodyScene, { CHECKIN_PREVIEW } from '../components/BodyScene.jsx';
import QuickLog from '../components/QuickLog.jsx';
import FunctionTwin from '../core/twin.js';
import Trends from '../core/trends.js';
import { checkinsForTwin } from '../core/checkinSource.js';
import { checkinStatus, eventsSince } from '../core/schedule.js';
import { useStore } from '../store.jsx';
import { fmtLong, greeting, today } from '../lib/format.js';
import { bringUpItems } from '../lib/changes.js';
import { areasFor } from '../lib/bodyAreas.js';

// Home: one next step, anything to bring up at the next appointment, and the score at a glance.
export default function Home({ go }) {
  const { user, checkins, scans, schedule, events } = useStore();
  const demoMode = user?.mode === 'demo';
  const twinInputs = useMemo(() => checkinsForTwin(checkins, demoMode), [checkins, demoMode]);
  const twin = useMemo(() => FunctionTwin.run(twinInputs), [twinInputs]);
  const last = checkins[checkins.length - 1];
  const step = twin[twin.length - 1];
  const flags = twinInputs.length > 1 ? Trends.compare(twinInputs[0], twinInputs[twinInputs.length - 1]) : [];
  const items = bringUpItems({ flags, step, prevStep: twin[twin.length - 2], events: last ? eventsSince(events, last.date) : [] });

  const areas = twinInputs.length ? areasFor(twinInputs) : CHECKIN_PREVIEW;
  const bigAreas = areas.filter((a) => a.level === 'notable').map((a) => a.title);

  const sched = checkinStatus(schedule, demoMode ? checkins.map((c) => ({ ...c, demo: false })) : checkins, today());
  const doneToday = last?.date === today() && !last.demo;
  const upToDate = doneToday || !!sched.doneForNext;
  const when = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);

  let headline, action;
  if (!checkins.length) { headline = 'Start with a two-minute check-in. It becomes your starting point.'; action = ['Do your first check-in', 'checkin']; }
  else if (upToDate) { headline = sched.next ? `You’re all set for your infusion ${when(sched.daysUntil)}.` : 'You’re all set. Check in again before your next infusion.'; action = ['See my results', 'twin']; }
  else { headline = sched.next ? `Your infusion is ${when(sched.daysUntil)}, ${fmtLong(sched.next)}. Time for your two-minute check-in.` : 'Time for your two-minute check-in.'; action = ['Start check-in', 'checkin']; }

  return (
    <div className="wrap wide home-ed">
      <section className="ed-hero" aria-labelledby="greet-h">
        <div>
          <h1 id="greet-h">{greeting()},<br />{user.name}.</h1>
          <div className="ed-next">
            <p className="ed-next-t">{headline}</p>
            <button type="button" className="btn primary" onClick={() => go(action[1])}>{action[0]} <Icon name="arrowRight" size={18} /></button>
          </div>
        </div>
        <BodyScene areas={areas} onPick={checkins.length > 1 ? () => go('twin') : null} />
      </section>

      {items.length > 0 && <section className="home-bring" aria-labelledby="hb-h">
        <div>
          <h2 id="hb-h">Bring up at your next appointment</h2>
          <ul>{[...bigAreas, ...items.filter((it) => it.key === 'score' || it.key === 'logged').map((it) => it.title)].map((t) => <li key={t}>{t}</li>)}</ul>
          <p>Fell and got hurt, or suddenly feel much worse? <b>Call your care team today.</b></p>
        </div>
        {action[1] !== 'twin' && <button type="button" className="btn" onClick={() => go('twin')}>See what changed <Icon name="arrowRight" size={16} /></button>}
      </section>}

      {checkins.length > 0 && (
        <section className="ed-twin solo" aria-labelledby="twin-sum">
          <div className="ed-twin-chart">
            <h2 id="twin-sum">{checkins.length === 1 ? 'Your starting point is set' : <>Your score: {Math.round(step.score)}<small> out of 100</small></>}</h2>
            <p className="ed-twin-what">{checkins.length === 1
              ? 'After your next check-in, you’ll see how your walking, balance, and hands compare with today.'
              : 'You started at 100. A lower score means more change.'}</p>
            {checkins.length > 1 && <BandChart steps={twin} selected={twin.length - 1} compact />}
            {checkins.length > 1 && !items.length && <p className="ed-ok">Nothing big to bring up right now.</p>}
            {checkins.length > 1 && !items.length && <button type="button" className="linkish" onClick={() => go('twin')}>See what changed</button>}
          </div>
        </section>
      )}

      {checkins.length > 0 && <QuickLog sinceDate={last.date} />}

      <section className="home-more" aria-label="Also in Steadi">
        <button type="button" onClick={() => go('report')}><Icon name="report" size={20} /><span><b>Share with your care team</b><small>One page to show, copy, or print</small></span><Icon name="arrowRight" size={18} /></button>
        <button type="button" onClick={() => go('schedule')}><Icon name="calendar" size={20} /><span><b>Infusion dates</b><small>{schedule.length ? `${schedule.length} saved` : 'Add them to get reminders'}</small></span><Icon name="arrowRight" size={18} /></button>
        <button type="button" onClick={() => go('scans')}><Icon name="scan" size={20} /><span><b>Scan reports</b><small>{scans.length ? `${scans.length} added` : 'Optional'}</small></span><Icon name="arrowRight" size={18} /></button>
      </section>
    </div>
  );
}
