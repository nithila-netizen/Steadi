/*
 * Two questions from the NCI PRO-CTCAE® item library (English, Item Library Version 1.0):
 * item 39b (how much numbness or tingling interfered with daily activities) and item 53a
 * (how bad fatigue was at its worst). NCI's terms of use allow selecting items but not
 * changing their wording, so the question text and answer choices below are copied exactly.
 * Source: https://healthcaredelivery.cancer.gov/pro-ctcae/
 *
 * Kept to two so the check-in stays short. Item 39a (numbness severity) is left out because
 * Steadi's own 0-10 feet and hands ratings already ask it, separately for feet and hands.
 * As in PRO-CTCAE's own skip logic, 39b is asked only when there is some numbness;
 * with none, it is recorded as 0 ("Not at all").
 *
 * Answers are stored 0-4 (0 = None / Not at all ... 4 = Very severe / Very much).
 * They are shown next to the check-in, and not fed into the twin.
 */
export const SEVERITY = ['None', 'Mild', 'Moderate', 'Severe', 'Very severe'];
export const INTERFERENCE = ['Not at all', 'A little bit', 'Somewhat', 'Quite a bit', 'Very much'];

export const ITEMS = [
  { id: 'numbInterference', short: 'Numbness or tingling, effect on daily activities', scale: INTERFERENCE,
    text: 'In the last 7 days, how much did NUMBNESS OR TINGLING IN YOUR HANDS OR FEET INTERFERE with your usual or daily activities?' },
  { id: 'fatigueSeverity', short: 'Tiredness, worst', scale: SEVERITY,
    text: 'In the last 7 days, what was the SEVERITY of your FATIGUE, TIREDNESS, OR LACK OF ENERGY at its WORST?' },
];

export const ATTRIBUTION = 'The questions about tiredness and about numbness getting in the way are from the PRO-CTCAE®, developed by the US National Cancer Institute. Use of the PRO-CTCAE® is subject to NCI’s Terms of Use.';

/** Ask the "get in the way" question only when feet or hands numbness is above 0. */
export const asksNumbInterference = (symptoms) => (symptoms?.feetNumb || 0) > 0 || (symptoms?.handsNumb || 0) > 0;

/** Fill in skipped answers: no numbness means it did not get in the way (0). */
export function withSkips(answers, symptoms) {
  return asksNumbInterference(symptoms) ? { ...answers } : { ...answers, numbInterference: 0 };
}

export const emptyAnswers = () => Object.fromEntries(ITEMS.map((x) => [x.id, null]));

/** The answer as words, or null when the question was not asked (older check-ins). */
export function answerWord(checkin, id) {
  const item = ITEMS.find((x) => x.id === id);
  const v = checkin?.proCtcae?.[id];
  return item && Number.isInteger(v) && v >= 0 && v < item.scale.length ? item.scale[v] : null;
}

export default { SEVERITY, INTERFERENCE, ITEMS, ATTRIBUTION, asksNumbInterference, withSkips, emptyAnswers, answerWord };
