import Trends from '../core/trends.js';
import { shortPhrase } from './changes.js';

// Groups what changed by the part of the body a patient would point to, for the Results page.
export const AREA_TITLES = { balance: 'Balance', hands: 'Hands', walking: 'Walking', feet: 'Feet' };
const ORDER = ['feet', 'balance', 'walking', 'hands'];
const AREA_FLAGS = {
  feet: ['feetNumb', 'feetPain'],
  walking: ['cadence', 'hesitations', 'regularity', 'variability'],
  balance: ['falls', 'sway', 'romberg'],
  hands: ['handsNumb', 'tap-right', 'tap-left', 'buttons'],
};
// Changes the card's picture already shows, so they aren't repeated in words under it.
const DRAWN = ['feetNumb', 'feetPain', 'handsNumb', 'cadence', 'sway'];

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const pct = (a, b) => (b ? ((a - b) / b) * 100 : 0);
const both = (a, b) => !!(a?.ok && b?.ok);

/** The hand to draw: the one that slowed the most, or null if neither hand was measured both times. */
export function slowerHand(base, cur) {
  return ['right', 'left']
    .filter((h) => both(base.tapping?.[h], cur.tapping?.[h]))
    .sort((a, b) => pct(cur.tapping[a].rate, base.tapping[a].rate) - pct(cur.tapping[b].rate, base.tapping[b].rate))[0] || null;
}

function headline(f, base, cur) {
  switch (f.id) {
    case 'feetNumb': case 'handsNumb': return `Numbness ${cur.symptoms[f.id]} out of 10`;
    case 'feetPain': return `Pain ${cur.symptoms.feetPain} out of 10`;
    case 'cadence': return `${Math.abs(pct(cur.gait.cadence, base.gait.cadence)).toFixed(0)}% slower`;
    case 'hesitations': return `${cur.gait.hesitations} pause${cur.gait.hesitations > 1 ? 's' : ''}`;
    case 'regularity': return 'Steps less even';
    case 'variability': return 'Step timing less steady';
    case 'sway': {
      const times = cur.balance.swayRms / base.balance.swayRms;
      if (times >= 1.95 && times < 2.05) return 'Twice as much sway';
      return times >= 2 ? `${times.toFixed(1)} times as much sway` : `${pct(cur.balance.swayRms, base.balance.swayRms).toFixed(0)}% more sway`;
    }
    case 'romberg': return 'More sway with eyes closed';
    case 'tap-right': case 'tap-left': {
      const h = f.id.slice(4);
      return `Tapping ${Math.abs(pct(cur.tapping[h].rate, base.tapping[h].rate)).toFixed(0)}% slower`;
    }
    case 'buttons': return 'Trouble with buttons';
    case 'falls': return cur.falls === 'fall' ? 'A fall' : 'A near-fall';
    default: return cap(shortPhrase(f));
  }
}

// Nothing got worse enough to flag. Say so, but don't call a clear improvement "no change".
function calmHeadline(id, base, cur) {
  const s0 = base.symptoms || {}, s1 = cur.symptoms || {};
  if (id === 'feet') {
    if (!s1.feetNumb && !s1.feetPain) return 'No numbness or pain';
    if ((s0.feetNumb || 0) - (s1.feetNumb || 0) >= 2) return `Numbness down to ${s1.feetNumb || 0}`;
    if ((s0.feetPain || 0) - (s1.feetPain || 0) >= 2) return `Pain down to ${s1.feetPain || 0}`;
  }
  if (id === 'hands') {
    if ((s0.handsNumb || 0) - (s1.handsNumb || 0) >= 2) return `Numbness down to ${s1.handsNumb || 0}`;
    if (!s1.handsNumb && !slowerHand(base, cur)) return 'No numbness';
  }
  if (id === 'walking') {
    if (!both(base.gait, cur.gait)) return 'Not measured';
    const d = pct(cur.gait.cadence, base.gait.cadence);
    if (d >= 8) return `${d.toFixed(0)}% faster`;
  }
  if (id === 'balance') {
    if (!both(base.balance, cur.balance)) return 'Not measured';
    if (pct(cur.balance.swayRms, base.balance.swayRms) <= -33) return 'Less sway';
  }
  return 'No big change';
}

/**
 * One entry per body area, in the order the cards appear.
 * level: 'notable' (bring up at the next appointment), 'watch' (smaller change), or 'calm'.
 * also: flagged changes that the card has to put in words because its picture doesn't show them.
 */
export function bodyAreas(flags, base, cur) {
  return ORDER.map((id) => {
    const mine = AREA_FLAGS[id].map((k) => flags.find((f) => f.id === k)).filter(Boolean)
      .sort((a, b) => (b.level === 'notable') - (a.level === 'notable'));
    const hand = id === 'hands' ? slowerHand(base, cur) : null;
    const lead = mine[0];
    return {
      id,
      title: AREA_TITLES[id],
      level: lead ? lead.level : 'calm',
      headline: lead ? headline(lead, base, cur) : calmHeadline(id, base, cur),
      also: mine.filter((f) => f !== lead && !DRAWN.includes(f.id) && f.id !== `tap-${hand}`).map((f) => cap(shortPhrase(f))),
      hand,
    };
  });
}

/** Labels for the very first check-in, when there is nothing to compare with yet. */
export function startingAreas(cur) {
  const rating = (v, word) => (v ? `${word} ${v} out of 10` : `No ${word.toLowerCase()}`);
  const s = cur.symptoms || {};
  const text = {
    feet: s.feetNumb || !s.feetPain ? rating(s.feetNumb, 'Numbness') : rating(s.feetPain, 'Pain'),
    walking: cur.gait?.ok ? `${Math.round(cur.gait.cadence)} steps a minute` : 'Not measured',
    balance: cur.balance?.ok ? 'Starting point saved' : 'Not measured',
    hands: rating(s.handsNumb, 'Numbness'),
  };
  return ORDER.map((id) => ({ id, title: AREA_TITLES[id], level: 'calm', headline: text[id], also: [], hand: null }));
}

/** Body areas for a list of check-ins, oldest first: the latest compared with the first. */
export function areasFor(checkins) {
  const first = checkins[0], last = checkins[checkins.length - 1];
  return checkins.length > 1 ? bodyAreas(Trends.compare(first, last), first, last) : startingAreas(last);
}

/**
 * The stretch of a walk to draw: `seconds` long, moved to show a pause if the walk had one.
 * Returns step times counted from the start of the stretch, and the pause as [from, to] or null.
 */
export function walkStretch(stepTimes, seconds) {
  const t = stepTimes || [];
  if (t.length < 4) return { steps: [], pause: null };
  const gaps = t.slice(1).map((v, i) => v - t[i]);
  const mid = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
  const k = gaps.findIndex((g) => g > 1.8 * mid && g < seconds);
  const latest = Math.max(t[0], t[t.length - 1] - seconds);
  const from = k < 0 ? t[0] : Math.max(t[0], Math.min(latest, (t[k] + t[k + 1]) / 2 - seconds / 2));
  const steps = t.filter((v) => v >= from && v <= from + seconds).map((v) => v - from);
  const shown = k >= 0 && t[k] >= from && t[k + 1] <= from + seconds;
  return { steps, pause: shown ? [t[k] - from, t[k + 1] - from] : null };
}
