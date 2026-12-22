import { bodyAreas, startingAreas, walkStretch } from '../src/lib/bodyAreas.js';
import { bringUpItems } from '../src/lib/changes.js';
import { buildDemoCheckins } from '../src/core/demo.js';
import Trends from '../src/core/trends.js';

let failed = 0;
function check(name, condition, detail = '') {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}  ${detail}`);
  if (!condition) failed++;
}
const demo = buildDemoCheckins();
const get = (b, c) => Object.fromEntries(bodyAreas(Trends.compare(b, c), b, c).map((a) => [a.id, a]));

// Every flagged change must land in an area at least as serious, so nothing is dropped from the Results page.
const HOME = { feetNumb: 'feet', feetPain: 'feet', handsNumb: 'hands', cadence: 'walking', regularity: 'walking', variability: 'walking', hesitations: 'walking', sway: 'balance', romberg: 'balance', falls: 'balance', 'tap-right': 'hands', 'tap-left': 'hands', buttons: 'hands' };
for (let i = 1; i < demo.length; i++) {
  const flags = Trends.compare(demo[0], demo[i]), a = get(demo[0], demo[i]);
  const bad = flags.filter((f) => !HOME[f.id] || a[HOME[f.id]].level === 'calm' || (f.level === 'notable' && a[HOME[f.id]].level !== 'notable'));
  check(`cycle ${i + 1}: every change has a place on the body`, !bad.length, bad.map((f) => f.id).join());
  check(`cycle ${i + 1}: agrees with Home on whether there is anything to bring up`, bringUpItems({ flags }).length > 0 === Object.values(a).some((x) => x.level === 'notable'));
}

const last = get(demo[0], demo[5]);
check('headline: walking pace uses the measured numbers', /^\d+% slower$/.test(last.walking.headline), last.walking.headline);
check('headline: feet rating', last.feet.headline === 'Numbness 7 out of 10', last.feet.headline);
check('also: pauses are put in words', last.walking.also.some((t) => /pause/.test(t)), last.walking.also.join('; '));

const fell = get(demo[0], { ...demo[0], id: 'x', falls: 'fall' });
check('a fall leads the balance area', fell.balance.level === 'notable' && fell.balance.headline === 'A fall');
const only = { ...demo[0], id: 'y', gait: null, balance: null, balanceClosed: null, tapping: null };
const skipped = get(demo[0], only);
check('a skipped test says so', skipped.walking.headline === 'Not measured' && skipped.balance.headline === 'Not measured');
const better = get({ ...demo[0], symptoms: { feetNumb: 5, handsNumb: 0, feetPain: 0 } }, { ...demo[0], symptoms: { feetNumb: 1, handsNumb: 0, feetPain: 0 } });
check('an improvement is not called "no big change"', better.feet.headline === 'Numbness down to 1', better.feet.headline);
check('first check-in: nothing is marked as changed', startingAreas(demo[0]).every((a) => a.level === 'calm'));

const even = Array.from({ length: 40 }, (_, k) => 1 + k * 0.5);
const paused = even.map((t) => (t > 15 ? t + 1 : t));
check('walk drawing: ten seconds of steps, no pause', walkStretch(even, 10).steps.length === 21 && !walkStretch(even, 10).pause);
const p = walkStretch(paused, 10);
check('walk drawing: moves to show the pause', p.pause && p.pause[0] >= 0 && p.pause[1] <= 10 && p.steps.every((t) => t >= 0 && t <= 10), JSON.stringify(p.pause));
check('walk drawing: too few steps draws nothing', walkStretch([1, 2], 10).steps.length === 0);

process.exit(failed ? 1 : 0);
