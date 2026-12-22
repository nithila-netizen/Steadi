import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import { useStore } from '../store.jsx';
import { addDays, buildIcs, daysBetween } from '../core/schedule.js';
import { fmtDate, fmtLong, today } from '../lib/format.js';

// Infusion dates, so Steadi knows when a check-in is due and can put reminders in the phone's calendar.
export default function Schedule({ go }) {
  const { schedule, setSchedule, user } = useStore();
  const [date, setDate] = useState('');
  const [every, setEvery] = useState('0');
  const [count, setCount] = useState('4');
  const [msg, setMsg] = useState('');
  const t = today();
  const upcoming = schedule.filter((d) => d >= t);
  const past = schedule.filter((d) => d < t);

  async function save(dates, note) {
    try { await setSchedule(dates); setMsg(note); } catch (e) { setMsg(e.message); }
  }
  function add() {
    if (!date) return;
    const gap = +every;
    const n = gap ? Math.max(1, Math.min(12, +count || 1)) : 1;
    const dates = Array.from({ length: n }, (_, k) => addDays(date, k * gap));
    save([...schedule, ...dates], n === 1 ? `Added ${fmtLong(date)}.` : `Added ${n} infusion dates.`); setDate('');
  }
  function downloadCalendar() {
    const ics = buildIcs(schedule, { today: t, url: location.origin });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = 'steadi-check-in-reminders.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMsg('Open the downloaded file and choose “Add all” to put the reminders in your calendar.');
  }

  return (
    <div className="wrap sched">
      <h1>Your infusion dates</h1>
      <p className="muted">Steadi uses these to remind you to check in the evening before each infusion.</p>
      {user.mode === 'demo' && <p className="notice">Demo patient: these dates are made up and nothing is saved.</p>}

      {msg && <p className="notice" role="status">{msg}</p>}

      <section className="card">
        <h2>Coming up</h2>
        {upcoming.length > 0 && <>
          <p className="sched-next"><b>{daysBetween(t, upcoming[0])}</b> {daysBetween(t, upcoming[0]) === 1 ? 'day' : 'days'} until your next infusion</p>
          <ol className="sched-line" aria-hidden="true">{schedule.slice(Math.max(0, past.length - 4), past.length + 4).map((d) => <li key={d} className={d < t ? 'past' : d === upcoming[0] ? 'next' : ''}><i />{fmtDate(d)}</li>)}</ol>
        </>}
        {upcoming.length ? (
          <ul className="sched-list">
            {upcoming.map((d) => <li key={d}><span>{fmtLong(d)}</span><button type="button" className="linkish" aria-label={`Remove ${fmtLong(d)}`} onClick={() => save(schedule.filter((x) => x !== d), `Removed ${fmtLong(d)}.`)}><Icon name="trash" size={16} /> Remove</button></li>)}
          </ul>
        ) : <p className="muted">No upcoming infusions yet.</p>}
        {upcoming.length > 0 && <div className="actions" style={{ marginBottom: 0 }}>
          <button type="button" className="btn primary" onClick={downloadCalendar}>Add reminders to my calendar</button>
        </div>}
        {past.length > 0 && <p className="fine">{past.length} past infusion {past.length === 1 ? 'date' : 'dates'} kept for your history.</p>}
      </section>

      <section className="card">
        <h2>Add a date</h2>
        <label className="field">Infusion date<input type="date" value={date} min={addDays(t, -365)} onChange={(e) => setDate(e.target.value)} /></label>
        <div className="sched-repeat">
          <label className="field">Repeats<select value={every} onChange={(e) => setEvery(e.target.value)}>
            <option value="0">No, just this date</option><option value="7">Every week</option><option value="14">Every 2 weeks</option><option value="21">Every 3 weeks</option><option value="28">Every 4 weeks</option>
          </select></label>
          {every !== '0' && <label className="field">How many infusions<input type="number" inputMode="numeric" min="1" max="12" value={count} onChange={(e) => setCount(e.target.value)} /></label>}
        </div>
        <div className="actions" style={{ marginBottom: 0 }}>
          <button type="button" className="btn primary" disabled={!date} onClick={add}><Icon name="plus" size={16} /> Add</button>
        </div>
      </section>

      <button type="button" className="linkish" onClick={() => go('home')}>Back to Home</button>
    </div>
  );
}
