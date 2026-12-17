import { checkinStatus, cleanSchedule, eventLabel, describeEvents, eventsSince, buildIcs, addDays, daysBetween } from '../src/core/schedule.js';

let failed = 0;
function check(name, condition, detail = '') {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}  ${detail}`);
  if (!condition) failed++;
}

check('dates: add and count days across a month', addDays('2026-12-30', 3) === '2027-01-02' && daysBetween('2026-12-30', '2027-01-02') === 3);
check('schedule: cleaned, sorted, deduplicated', JSON.stringify(cleanSchedule(['2027-01-09', 'x', '2026-12-19', '2027-01-09'])) === '["2026-12-19","2027-01-09"]');

const sched = ['2026-11-28', '2026-12-19', '2027-01-09'];
let st = checkinStatus(sched, [], '2026-12-10');
check('status: next infusion found', st.next === '2026-12-19' && st.daysUntil === 9 && !st.due, JSON.stringify(st));
st = checkinStatus(sched, [], '2026-12-17');
check('status: due within 3 days of the infusion', st.due && st.daysUntil === 2);
st = checkinStatus(sched, [{ date: '2026-12-16', cycle: 2 }], '2026-12-17');
check('status: not due once checked in after the last infusion', !st.due && st.doneForNext);
st = checkinStatus(sched, [{ date: '2026-11-27', cycle: 1 }], '2026-12-17');
check('status: a check-in before the previous infusion does not count', st.due);
st = checkinStatus(sched, [{ date: '2026-12-16', demo: true }], '2026-12-17');
check('status: demo check-ins do not count', st.due);
st = checkinStatus(sched, [], '2026-12-19');
check('status: infusion day itself is still due', st.due && st.daysUntil === 0);
st = checkinStatus(sched, [], '2027-02-01');
check('status: no upcoming infusion', st.next === null && !st.due);

const ev = [{ id: 'a', date: '2026-12-01', kind: 'near' }, { id: 'b', date: '2026-12-10', kind: 'fall' }, { id: 'c', date: '2026-12-12', kind: 'near' }, { id: 'd', date: '2026-12-12', kind: 'dropped' }];
const since = eventsSince(ev, '2026-12-05');
check('events: same day as the check-in counts', eventsSince(ev, '2026-12-12').length === 2);
check('events: from the last check-in on, newest first', since.length === 3 && since[0].date === '2026-12-12');
check('events: described for the report', describeEvents(since) === 'Logged between check-ins: a fall, a near-fall and dropping or fumbling things (1 time).', describeEvents(since));
check('events: nothing logged gives no sentence', describeEvents([]) === '');

const ics = buildIcs(sched, { now: new Date('2026-12-17T12:00:00Z'), today: '2026-12-17', url: 'https://example.com' });
check('calendar: one reminder per upcoming infusion', (ics.match(/BEGIN:VEVENT/g) || []).length === 2);
check('calendar: reminder the evening before, with an alert', ics.includes('DTSTART:20261218T180000') && ics.includes('BEGIN:VALARM'));
check('calendar: uses CRLF line endings', ics.includes('\r\n') && !/[^\r]\n/.test(ics));

check('events: a note stands on its own', eventLabel({ kind: 'other', note: 'Numb feet on stairs' }) === 'Numb feet on stairs');
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
