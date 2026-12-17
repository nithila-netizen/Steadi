import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import { useStore } from '../store.jsx';
import { addDays, buildIcs } from '../core/schedule.js';
import { fmtLong, today } from '../lib/format.js';

// Infusion dates, so Steadi knows when a check-in is due and can put reminders in the phone's calendar.
export default function Schedule({ go }) {
  const { schedule, setSchedule, user } = useStore();
  const [date, setDate] = useState('');
  const [every, setEvery] = useState('21');
  const [count, setCount] = useState('4');
  const [msg, setMsg] = useState('');
  const t = today();
  const upcoming = schedule.filter((d) => d >= t);
  const past = schedule.filter((d) => d < t);

  async function save(dates, note) {
    try { await setSchedule(dates); setMsg(note); } catch (e) { setMsg(e.message); }
  }
  function addOne() {
    if (!date) return;
    save([...schedule, date], `Added ${fmtLong(date)}.`); setDate('');
  }
  function addRepeating() {
    if (!date) return;
    const n = Math.max(1, Math.min(12, +count || 1)), gap = +every;
    const dates = Array.from({ length: n }, (_, k) => addDays(date, k * gap));
    save([...schedule, ...dates], `Added ${n} infusion dates.`); setDate('');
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
      <p className="muted">Steadi uses these to tell you when a check-in is due, and can add a reminder to your calendar the evening before each infusion.</p>
      {user.mode === 'demo' && <p className="notice">Demo patient: these dates are made up and nothing is saved.</p>}

      <section className="card">
        <h2>Add dates</h2>
        <label className="field">Infusion date<input type="date" value={date} min={addDays(t, -365)} onChange={(e) => setDate(e.target.value)} /></label>
        <div className="actions">
          <button type="button" className="btn primary" disabled={!date} onClick={addOne}><Icon name="plus" size={16} /> Add this date</button>
        </div>
        <p className="fine">Same schedule every cycle? Add several at once:</p>
        <div className="sched-repeat">
          <label className="field">Every<select value={every} onChange={(e) => setEvery(e.target.value)}>
            <option value="7">week</option><option value="14">2 weeks</option><option value="21">3 weeks</option><option value="28">4 weeks</option>
          </select></label>
          <label className="field">How many<input type="number" inputMode="numeric" min="1" max="12" value={count} onChange={(e) => setCount(e.target.value)} /></label>
          <button type="button" className="btn" disabled={!date} onClick={addRepeating}>Add repeating dates</button>
        </div>
      </section>

      {msg && <p className="notice" role="status">{msg}</p>}

      <section className="card">
        <h2>Coming up</h2>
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
        <h2>Keep Steadi on your home screen</h2>
        <p>It opens like an app, one tap away.</p>
        <p className="fine">iPhone: in Safari, tap the Share button, then “Add to Home Screen”. Android: in Chrome, tap the menu, then “Add to Home screen” or “Install app”.</p>
      </section>
      <button type="button" className="linkish" onClick={() => go('home')}>Back to Home</button>
    </div>
  );
}
