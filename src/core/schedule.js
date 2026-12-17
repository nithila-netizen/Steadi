/*
 * Infusion schedule and between-check-in log. Framework-free (shared with tests).
 *
 * schedule: sorted array of ISO dates ('YYYY-MM-DD') of infusions
 * events:   [{ id, date, kind: 'fall' | 'near' | 'dropped' | 'other', note? }]
 */

const DAY = 86400000;
const toDay = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
export const daysBetween = (a, b) => Math.round((toDay(b) - toDay(a)) / DAY);
export const addDays = (iso, n) => new Date(toDay(iso) + n * DAY).toISOString().slice(0, 10);

export const EVENT_KINDS = {
  fall: 'Fell',
  near: 'Nearly fell (tripped or caught myself)',
  dropped: 'Dropped something or fumbled with my hands',
  other: 'Something else I want to mention',
};

/** One line for an event: the note itself for "something else", otherwise its kind plus any note. */
export const eventLabel = (e) => (e.kind === 'other' && e.note ? e.note : `${EVENT_KINDS[e.kind] || 'Logged'}${e.note ? ` (${e.note})` : ''}`);

export function cleanSchedule(dates) {
  return [...new Set((dates || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
}

// How many days before an infusion the check-in is "due".
export const DUE_WINDOW_DAYS = 3;

/**
 * checkinStatus(schedule, checkins, today)
 * -> { next: date|null, daysUntil, due: bool, doneForNext: bool, last: date|null }
 * A check-in counts for the next infusion when it was done after the previous
 * infusion (or within the due window if there was no previous one).
 */
export function checkinStatus(schedule, checkins, today) {
  const s = cleanSchedule(schedule);
  const next = s.find((d) => d >= today) || null;
  const last = [...s].reverse().find((d) => d < today) || null;
  if (!next) return { next: null, daysUntil: null, due: false, doneForNext: false, last };
  const daysUntil = daysBetween(today, next);
  const windowStart = last && daysBetween(last, next) <= 30 ? addDays(last, 1) : addDays(next, -DUE_WINDOW_DAYS);
  const doneForNext = (checkins || []).some((c) => !c.demo && c.date >= windowStart && c.date <= next);
  return { next, daysUntil, due: daysUntil <= DUE_WINDOW_DAYS && !doneForNext, doneForNext, last };
}

/** Events logged on or after the given date, newest first. Check-ins have no time
 * of day, so something logged on the day of a check-in counts as after it. */
export function eventsSince(events, sinceDate) {
  return (events || []).filter((e) => !sinceDate || e.date >= sinceDate).sort((a, b) => b.date.localeCompare(a.date));
}

export function describeEvents(events) {
  const n = (k) => events.filter((e) => e.kind === k).length;
  const parts = [];
  const count = (c, one, many) => (c === 1 ? one : `${c} ${many}`);
  if (n('fall')) parts.push(count(n('fall'), 'a fall', 'falls'));
  if (n('near')) parts.push(count(n('near'), 'a near-fall', 'near-falls'));
  if (n('dropped')) parts.push(`dropping or fumbling things (${n('dropped')} ${n('dropped') === 1 ? 'time' : 'times'})`);
  if (n('other')) parts.push(count(n('other'), 'another note', 'other notes'));
  if (!parts.length) return '';
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
  return `Logged between check-ins: ${list}.`;
}

/* ---------- Calendar reminders (.ics) ---------- */
const icsEscape = (t) => String(t).replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
const icsDate = (iso) => iso.replace(/-/g, '');

/**
 * buildIcs(schedule, { now, url }) -> iCalendar text with, for each upcoming
 * infusion, a reminder event the evening before (6:00–6:15 PM, the phone's own
 * time zone) with an alert at the start.
 */
export function buildIcs(schedule, { now = new Date(), today, url = '' } = {}) {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const todayIso = today || now.toISOString().slice(0, 10);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Steadi//Check-in reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const d of cleanSchedule(schedule).filter((x) => x >= todayIso)) {
    const eve = icsDate(addDays(d, -1));
    lines.push(
      'BEGIN:VEVENT',
      `UID:steadi-checkin-${icsDate(d)}@steadi.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${eve}T180000`,
      `DTEND:${eve}T181500`,
      `SUMMARY:${icsEscape('Steadi check-in (2 minutes)')}`,
      `DESCRIPTION:${icsEscape(`Your infusion is tomorrow. Do your Steadi check-in so your report is ready.${url ? `\n${url}` : ''}`)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape('Steadi check-in')}`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
