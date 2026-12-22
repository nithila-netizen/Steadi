import { useState } from 'react';
import Icon from './Icon.jsx';
import Pose from './Pose.jsx';
import { useStore } from '../store.jsx';
import { EVENT_KINDS, eventLabel, eventsSince } from '../core/schedule.js';
import { fmtDate, today } from '../lib/format.js';

// Log a fall, near-fall, or dropped object on any day, in a couple of taps.
// Entries since the last check-in appear here and in the care-team report.
const QUICK = [
  { kind: 'fall', label: 'I fell' },
  { kind: 'near', label: 'I nearly fell' },
  { kind: 'dropped', label: 'I dropped something' },
];

export default function QuickLog({ sinceDate }) {
  const { events, addEvent, removeEvent } = useStore();
  const [note, setNote] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const recent = eventsSince(events, sinceDate);

  async function log(kind, text) {
    const e = { id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, date: today(), kind };
    if (text) e.note = text.slice(0, 200);
    try { await addEvent(e); setMsg(kind === 'other' ? 'Noted. It’s on the page for your care team.' : `Noted: ${EVENT_KINDS[kind]}. It’s on the page for your care team.`); }
    catch (err) { setMsg(err.message); }
  }

  return (
    <section className="qlog" aria-labelledby="qlog-h">
      <h2 id="qlog-h">Did something happen?</h2>
      <p className="muted">Tap to note it. It goes on the page for your care team.</p>
      <div className="qlog-buttons">
        {QUICK.map((q) => <button key={q.kind} type="button" className="pic-btn" onClick={() => log(q.kind)}><Pose kind={q.kind} />{q.label}</button>)}
      </div>
      <div>
        <button type="button" className="btn ghost" aria-expanded={noteOpen} onClick={() => setNoteOpen(!noteOpen)}>Something else…</button>
      </div>
      {noteOpen && (
        <form className="qlog-note" onSubmit={(e) => { e.preventDefault(); if (note.trim()) { log('other', note.trim()); setNote(''); setNoteOpen(false); } }}>
          <label className="field">What happened?<input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="For example: my feet felt numb on the stairs" /></label>
          <button type="submit" className="btn primary" disabled={!note.trim()}>Log it</button>
        </form>
      )}
      {msg && <p className="fine" role="status">{msg}</p>}
      {recent.length > 0 && (
        <ul className="qlog-list" aria-label="Logged since your last check-in">
          {recent.map((e) => (
            <li key={e.id}>
              <span>{fmtDate(e.date)}: {eventLabel(e)}</span>
              <button type="button" className="linkish" aria-label={`Remove ${EVENT_KINDS[e.kind]} on ${fmtDate(e.date)}`} onClick={() => removeEvent(e.id)}><Icon name="trash" size={16} /> Remove</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
