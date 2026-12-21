import ProCtcae from '../src/core/proCtcae.js';
import { buildDemoCheckins } from '../src/core/demo.js';

let failed = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${info}`); if (!ok) failed++; };

check('four items, two severity and two interference', ProCtcae.ITEMS.length === 4
  && ProCtcae.ITEMS.filter((x) => x.scale === ProCtcae.SEVERITY).length === 2);
check('every item uses the NCI 7-day recall wording', ProCtcae.ITEMS.every((x) => x.text.startsWith('In the last 7 days, ')));
check('five answer choices each', ProCtcae.ITEMS.every((x) => x.scale.length === 5));
check('answer shown as words', ProCtcae.answerWord({ proCtcae: { numbSeverity: 2 } }, 'numbSeverity') === 'Moderate');
check('older check-in without the questions reads as not asked', ProCtcae.answerWord({}, 'numbSeverity') === null);
check('out-of-range answer is ignored', ProCtcae.answerWord({ proCtcae: { numbSeverity: 7 } }, 'numbSeverity') === null);
check('empty answers are all unanswered', Object.values(ProCtcae.emptyAnswers()).every((v) => v === null));
const demo = buildDemoCheckins();
check('demo check-ins carry answers', demo.every((c) => ProCtcae.ITEMS.every((x) => ProCtcae.answerWord(c, x.id))));
check('demo balance has front-to-back, side-to-side and speed', demo.every((c) => c.balance.ok && c.balance.swayApRms > 0 && c.balance.swayMlRms > 0 && c.balance.swayFreqHz > 0),
  JSON.stringify(demo[0].balance));

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
