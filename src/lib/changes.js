import { fmtDate } from './format.js';
// Turns a Trends.compare flag into a short, patient-readable row: what it is, how it changed, before and now.
// "What changed" grouped by area, one tidy row per change: what it is, how it changed, before → now.
export const AREA_OF = { cadence: 'Walking', regularity: 'Walking', variability: 'Walking', hesitations: 'Walking', sway: 'Balance', romberg: 'Balance', falls: 'Balance', 'tap-right': 'Hands', 'tap-left': 'Hands', buttons: 'Hands' };
export const LABEL = { cadence: 'Walking pace', regularity: 'Step evenness', variability: 'Step timing', hesitations: 'Pauses while walking', sway: 'Sway, standing still', romberg: 'Sway with eyes closed', falls: 'Trips and falls', 'tap-right': 'Right-hand tapping', 'tap-left': 'Left-hand tapping', buttons: 'Buttons and zips' };
export function changeRow(f) {
  const t = f.text;
  let m;
  if ((m = t.match(/Reports (.+) at (\d+)\/10 \(baseline (\d+)\/10\)/))) return { area: 'Symptoms', label: (m[1][0].toUpperCase() + m[1].slice(1)).replace(/ in the (feet|hands)$/, ', $1'), how: '', was: `${m[3]} of 10`, now: `${m[2]} of 10` };
  const paren = t.match(/\(([^)]*)\)\.?$/);
  const range = paren && paren[1].match(/^(?:regularity )?(.+?) → (.+)$/);
  const base = paren?.[1].match(/^baseline: (.+)$/);
  let how = t.replace(/\s*\([^)]*\)\.?$/, '').replace(/\.$/, '');
  if ((m = how.match(/is (\d+%) (slower|higher)/))) how = `${m[1]} ${m[2]}`;
  else if ((m = how.match(/is ([\d.]+×) baseline/))) how = `${m[1]} as much`;
  else if (/much more/.test(how)) how = 'Much more than before';
  else if (/varies more|rises more/.test(how)) how = 'More than before';
  else if (/much less even/.test(how)) how = 'Much less even';
  else if (/less even/.test(how)) how = 'Less even';
  else if (f.id === 'hesitations') how = '';
  else if (f.id === 'buttons') how = 'New since your first check-in';
  else if (f.id === 'falls') how = /near-fall/.test(t) ? 'A near-fall since last time' : 'A fall since last time';
  return { area: AREA_OF[f.id] || 'Other', label: LABEL[f.id] || how, how, was: range ? range[1] : base ? base[1] : null, now: range ? range[2].replace(/ eyes-open sway$/, '') : f.id === 'hesitations' ? t.match(/^(\d+)/)[1] : null };
}
export const AREAS_ORDER = ['Walking', 'Balance', 'Hands', 'Symptoms', 'Other'];

// Short phrase for one change, used in the "bring this up" list. Always says what changed, with numbers.
const SYMPTOM_PHRASE = { 'numbness or tingling in the feet': 'numbness or tingling in your feet', 'numbness or tingling in the hands': 'numbness or tingling in your hands', 'burning or pain in the feet': 'burning or pain in your feet' };
export function shortPhrase(f) {
  const t = f.text;
  let m;
  if ((m = t.match(/Reports (.+) at (\d+)\/10 \(baseline (\d+)\/10\)/))) return `${SYMPTOM_PHRASE[m[1]] || m[1]} went from ${m[3]} to ${m[2]} out of 10`;
  if (f.id === 'cadence' && (m = t.match(/(\d+)% slower.*?\((\d+) → (\d+)/))) return `walking ${m[1]}% slower (${m[2]} → ${m[3]} steps a minute)`;
  if (f.id === 'hesitations' && (m = t.match(/^(\d+) pause/))) return `${m[1]} pause${+m[1] > 1 ? 's' : ''} during the walk (none at first)`.replace('(none at first)', /baseline: 0\)/.test(t) ? '(none at first)' : '');
  if (f.id === 'regularity') return 'steps less even';
  if (f.id === 'variability') return 'step timing less steady';
  if (f.id === 'sway') return (m = t.match(/([\d.]+)×/)) ? `${m[1]} times more sway standing still` : 'more sway standing still';
  if (f.id === 'romberg') return 'much more sway with eyes closed';
  if ((f.id === 'tap-right' || f.id === 'tap-left') && (m = t.match(/(\d+)% slower/))) return `${f.id === 'tap-right' ? 'right' : 'left'}-hand tapping ${m[1]}% slower`;
  if (f.id === 'buttons') return 'new trouble with buttons, zips, or small objects';
  if (f.id === 'falls') return /near-fall/.test(t) ? 'a near-fall since your last check-in' : 'a fall since your last check-in';
  return t.replace(/\.$/, '');
}

const BRING_ORDER = ['Symptoms', 'Walking', 'Balance', 'Hands', 'Other'];
const AREA_TITLE = { Symptoms: 'Numbness and pain', Walking: 'Walking', Balance: 'Balance', Hands: 'Hands', Other: 'Other' };
/**
 * What a patient should bring up at their next appointment, one line per area, each with the
 * actual change. Only the larger ("notable") changes since the first check-in, a score that
 * dropped faster than the person's own pattern, and falls they logged.
 */
export function bringUpItems({ flags = [], step = null, prevStep = null, events = [] }) {
  const out = [];
  // Only once the twin has learned this person's own pattern (a few cycles), so the wording is true.
  if (step && step.personal && step.surprise === 'worse' && prevStep) {
    const text = `Dropped more than your earlier cycles predicted (${Math.round(prevStep.score)} → ${Math.round(step.score)})`;
    out.push({ key: 'score', title: 'Your score', points: [text], text });
  }
  const notable = flags.filter((f) => f.level === 'notable');
  for (const area of BRING_ORDER) {
    const fs = notable.filter((f) => (changeRow(f).area || 'Other') === area);
    if (fs.length) {
      const points = fs.map(shortPhrase).map((x) => x.charAt(0).toUpperCase() + x.slice(1));
      out.push({ key: area, title: AREA_TITLE[area], points, text: points.join('; ') });
    }
  }
  const falls = events.filter((e) => e.kind === 'fall' || e.kind === 'near');
  if (falls.length && !notable.some((f) => f.id === 'falls')) {
    const points = falls.map((e) => `${e.kind === 'fall' ? 'You fell' : 'You nearly fell'} on ${fmtDate(e.date)}`);
    out.push({ key: 'logged', title: 'Falls', points, text: points.join('; ') });
  }
  return out;
}
