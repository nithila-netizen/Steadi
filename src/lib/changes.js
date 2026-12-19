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

// A plain sentence for the overall Trends level, so "tell your care team" reads as a statement
// about this person's changes and never as a chart key.
export function careTeamLine(level) {
  if (level === 'notable') return { level, lead: 'Mention this at your next visit.', text: 'Some changes since your first check-in are big enough to tell your care team about.' };
  if (level === 'watch') return { level, lead: 'Worth mentioning.', text: 'A few small changes since your first check-in could be worth bringing up at your next visit.' };
  return null;
}
