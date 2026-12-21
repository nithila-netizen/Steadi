/*
 * Four questions from the NCI PRO-CTCAE® item library (English, Item Library Version 1.0):
 * item 39 (numbness and tingling) and item 53 (fatigue), each with its severity and
 * interference question. NCI's terms of use allow selecting items but not changing their
 * wording, so the question text and answer choices below are copied exactly.
 * Source: https://healthcaredelivery.cancer.gov/pro-ctcae/
 *
 * Answers are stored 0-4 (0 = None / Not at all ... 4 = Very severe / Very much).
 * They are shown next to the check-in, and not fed into the twin.
 */
export const SEVERITY = ['None', 'Mild', 'Moderate', 'Severe', 'Very severe'];
export const INTERFERENCE = ['Not at all', 'A little bit', 'Somewhat', 'Quite a bit', 'Very much'];

export const ITEMS = [
  { id: 'numbSeverity', short: 'Numbness or tingling, worst', scale: SEVERITY,
    text: 'In the last 7 days, what was the SEVERITY of your NUMBNESS OR TINGLING IN YOUR HANDS OR FEET at its WORST?' },
  { id: 'numbInterference', short: 'Numbness or tingling, effect on daily activities', scale: INTERFERENCE,
    text: 'In the last 7 days, how much did NUMBNESS OR TINGLING IN YOUR HANDS OR FEET INTERFERE with your usual or daily activities?' },
  { id: 'fatigueSeverity', short: 'Tiredness, worst', scale: SEVERITY,
    text: 'In the last 7 days, what was the SEVERITY of your FATIGUE, TIREDNESS, OR LACK OF ENERGY at its WORST?' },
  { id: 'fatigueInterference', short: 'Tiredness, effect on daily activities', scale: INTERFERENCE,
    text: 'In the last 7 days, how much did FATIGUE, TIREDNESS, OR LACK OF ENERGY INTERFERE with your usual or daily activities?' },
];

export const ATTRIBUTION = 'These four questions are from the PRO-CTCAE®, developed by the US National Cancer Institute. Use of the PRO-CTCAE® is subject to NCI’s Terms of Use.';

export const emptyAnswers = () => Object.fromEntries(ITEMS.map((x) => [x.id, null]));

/** The answer as words, or null when the question was not asked (older check-ins). */
export function answerWord(checkin, id) {
  const item = ITEMS.find((x) => x.id === id);
  const v = checkin?.proCtcae?.[id];
  return item && Number.isInteger(v) && v >= 0 && v < item.scale.length ? item.scale[v] : null;
}

export default { SEVERITY, INTERFERENCE, ITEMS, ATTRIBUTION, emptyAnswers, answerWord };
