import ProCtcae from '../src/core/proCtcae.js';
import { buildDemoCheckins } from '../src/core/demo.js';

let failed = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${info}`); if (!ok) failed++; };

check('two items: numbness interference and tiredness severity', ProCtcae.ITEMS.map((x) => x.id).join() === 'numbInterference,fatigueSeverity');
check('no numbness: the interference question is skipped', !ProCtcae.asksNumbInterference({ feetNumb: 0, handsNumb: 0 }));
check('some numbness: the interference question is asked', ProCtcae.asksNumbInterference({ feetNumb: 0, handsNumb: 2 }));
check('skipped interference is saved as not at all', ProCtcae.withSkips({ numbInterference: null, fatigueSeverity: 1 }, { feetNumb: 0, handsNumb: 0 }).numbInterference === 0);
check('answered interference is kept', ProCtcae.withSkips({ numbInterference: 3, fatigueSeverity: 1 }, { feetNumb: 4, handsNumb: 0 }).numbInterference === 3);
check('every item uses the NCI 7-day recall wording', ProCtcae.ITEMS.every((x) => x.text.startsWith('In the last 7 days, ')));
check('five answer choices each', ProCtcae.ITEMS.every((x) => x.scale.length === 5));
check('answer shown as words', ProCtcae.answerWord({ proCtcae: { fatigueSeverity: 2 } }, 'fatigueSeverity') === 'Moderate');
check('older check-in without the questions reads as not asked', ProCtcae.answerWord({}, 'fatigueSeverity') === null);
check('out-of-range answer is ignored', ProCtcae.answerWord({ proCtcae: { fatigueSeverity: 7 } }, 'fatigueSeverity') === null);
check('empty answers are all unanswered', Object.values(ProCtcae.emptyAnswers()).every((v) => v === null));
const demo = buildDemoCheckins();
check('demo check-ins carry answers', demo.every((c) => ProCtcae.ITEMS.every((x) => ProCtcae.answerWord(c, x.id))));
check('demo balance has front-to-back, side-to-side and speed', demo.every((c) => c.balance.ok && c.balance.swayApRms > 0 && c.balance.swayMlRms > 0 && c.balance.swayFreqHz > 0),
  JSON.stringify(demo[0].balance));

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
