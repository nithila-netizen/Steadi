/*
 * Steadi Test: a short, nurse-run function check before chemotherapy and
 * before each later cycle. Framework-free (shared by the browser and tests).
 *
 * Parts, all familiar to clinic staff:
 *   - Two 0–10 ratings: numbness or tingling in the feet, and in the hands.
 *   - Falls since the last visit.
 *   - Timed Up and Go (CDC STEADI form): chair, line 3 m away, regular shoes,
 *     walking aid allowed; time from "Go" until seated again.
 *   - 4-Stage Balance Test (CDC STEADI form): feet together, semi-tandem,
 *     tandem, one foot; 10 s each, stop at the first stage not held.
 *   - Steadi's 10-second alternating tap test, each hand.
 *
 * No patient data is stored. The result is carried by one line of text that
 * goes into the clinic note ("[Steadi Test v1] ..."). At the next cycle, staff
 * paste the earlier note and today's test is compared with the baseline in it.
 *
 * Change thresholds are conservative, illustrative values for a prototype,
 * not validated clinical cut-offs. The two CDC reference lines (Timed Up and Go
 * of 12 s or more, not holding the tandem stand for 10 s) come from CDC STEADI
 * fall-risk screening for older adults:
 *   https://www.cdc.gov/steadi/pdf/steadi-assessment-tug-508.pdf
 *   https://www.cdc.gov/steadi/media/pdfs/STEADI-Assessment-4Stage-508.pdf
 */

export const TAG = '[Steadi Test v1]';
export const BALANCE_STAGES = [
  { n: 1, name: 'Feet side by side', text: 'Feet side by side, touching.' },
  { n: 2, name: 'Semi-tandem', text: 'The instep of one foot touching the big toe of the other.' },
  { n: 3, name: 'Tandem', text: 'One foot directly in front of the other, heel touching toe.' },
  { n: 4, name: 'One foot', text: 'Standing on one foot.' },
];
export const TUG_REFERENCE_S = 12;
const FALLS = ['none', 'near', 'fall'];

const num = (v) => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);
const clampInt = (v, lo, hi) => (num(v) == null ? null : Math.max(lo, Math.min(hi, Math.round(+v))));
const round1 = (v) => (v == null ? null : Math.round(v * 10) / 10);

/** Normalise a result so encode/compare can trust its fields. */
export function cleanResult(r = {}) {
  return {
    date: /^\d{4}-\d{2}-\d{2}$/.test(r.date || '') ? r.date : null,
    cycle: clampInt(r.cycle, 0, 99) ?? 0,
    tug: round1(num(r.tug) != null && +r.tug > 0 && +r.tug < 600 ? +r.tug : null),
    aid: !!r.aid,
    balance: clampInt(r.balance, 0, 4),
    tapR: round1(num(r.tapR) != null && +r.tapR >= 0 ? +r.tapR : null),
    tapL: round1(num(r.tapL) != null && +r.tapL >= 0 ? +r.tapL : null),
    feet: clampInt(r.feet, 0, 10),
    hands: clampInt(r.hands, 0, 10),
    falls: FALLS.includes(r.falls) ? r.falls : null,
  };
}

/** One line for the clinic note. Missing values are written as "-". */
export function encode(r) {
  const c = cleanResult(r);
  const v = (x) => (x == null ? '-' : String(x));
  return `${TAG} date=${v(c.date)} cycle=${c.cycle} tug=${v(c.tug)} aid=${c.aid ? 1 : 0} bal=${v(c.balance)} tapR=${v(c.tapR)} tapL=${v(c.tapL)} feet=${v(c.feet)} hands=${v(c.hands)} falls=${v(c.falls)}`;
}

/**
 * Find every Steadi Test line in pasted text (a whole clinic note is fine).
 * Returns results oldest first.
 */
export function decodeAll(text) {
  const out = [];
  if (!text) return out;
  const re = /\[Steadi Test v1\]([^\n\r]*)/g;
  let m;
  while ((m = re.exec(String(text)))) {
    const f = {};
    for (const kv of m[1].trim().split(/\s+/)) {
      const i = kv.indexOf('=');
      if (i > 0) f[kv.slice(0, i)] = kv.slice(i + 1) === '-' ? null : kv.slice(i + 1);
    }
    out.push(cleanResult({ ...f, balance: f.bal, aid: f.aid === '1' }));
  }
  return out.sort((a, b) => (a.cycle - b.cycle) || String(a.date).localeCompare(String(b.date)));
}

/** The baseline is the lowest cycle found (cycle 0 = before chemo). */
export function findBaseline(text) {
  return decodeAll(text)[0] || null;
}

const pct = (a, b) => (b ? ((a - b) / b) * 100 : 0);

/**
 * compare(base, cur) -> [{ id, level, text }]
 *   level 'changed' = worth mentioning to the treating team
 *   level 'safety'  = a fall was reported, or a CDC fall-risk reference line was met
 * base may be null (baseline visit): then only safety lines are returned.
 */
export function compare(baseIn, curIn) {
  const cur = cleanResult(curIn), base = baseIn ? cleanResult(baseIn) : null;
  const out = [];
  if (base) {
    if (base.tug != null && cur.tug != null) {
      const d = round1(cur.tug - base.tug);
      if (d >= 1) out.push({ id: 'tug', level: 'changed', text: `Timed Up and Go took ${d} s longer than at baseline (${base.tug} s → ${cur.tug} s).` });
    }
    if (cur.aid && !base.aid) out.push({ id: 'aid', level: 'changed', text: 'Used a walking aid for Timed Up and Go; did not at baseline.' });
    if (base.balance != null && cur.balance != null && cur.balance < base.balance) {
      out.push({ id: 'balance', level: 'changed', text: `Balance: held ${stageWords(cur.balance)}; at baseline held ${stageWords(base.balance)}.` });
    }
    for (const [k, h] of [['tapR', 'Right'], ['tapL', 'Left']]) {
      if (base[k] == null || cur[k] == null || !base[k]) continue;
      const d = pct(cur[k], base[k]);
      if (d <= -15) out.push({ id: k, level: 'changed', text: `${h}-hand tapping ${Math.abs(d).toFixed(0)}% slower than at baseline (${base[k]} → ${cur[k]} taps/s).` });
    }
    for (const [k, where] of [['feet', 'feet'], ['hands', 'hands']]) {
      if (base[k] == null || cur[k] == null) continue;
      if (cur[k] - base[k] >= 2) out.push({ id: k, level: 'changed', text: `Numbness or tingling in the ${where} rated ${cur[k]}/10 (baseline ${base[k]}/10).` });
    }
  }
  const when = cur.cycle === 0 ? 'in the past 3 months' : 'since the last visit';
  if (cur.falls === 'fall') out.push({ id: 'falls', level: 'safety', text: `Reports a fall ${when}.` });
  else if (cur.falls === 'near') out.push({ id: 'falls', level: 'changed', text: `Reports tripping or catching themselves ${when}.` });
  if (cur.tug != null && cur.tug >= TUG_REFERENCE_S) {
    out.push({ id: 'tug-ref', level: 'safety', text: `Timed Up and Go ${cur.tug} s: at or above the ${TUG_REFERENCE_S} s line CDC STEADI uses to flag fall risk in older adults.` });
  }
  if (cur.balance != null && cur.balance < 3) {
    out.push({ id: 'balance-ref', level: 'safety', text: 'Did not hold the tandem stand for 10 s, the point CDC STEADI uses to flag fall risk in older adults.' });
  }
  return out;
}

export function stageWords(b) {
  if (b == null) return 'not tested';
  if (b === 0) return 'no stage for 10 s';
  if (b === 4) return 'all 4 stages';
  return b === 1 ? 'stage 1 only, feet side by side' : `stages 1–${b}, up to ${BALANCE_STAGES[b - 1].name.toLowerCase()}`;
}

const cycleWords = (c) => (c === 0 ? 'before chemotherapy (baseline)' : `before cycle ${c}`);

/** Plain-text note for the chart. Ends with the code line for next time. */
export function chartNote(baseIn, curIn) {
  const cur = cleanResult(curIn), base = baseIn ? cleanResult(baseIn) : null;
  const lines = [];
  lines.push(`Steadi Test, ${cycleWords(cur.cycle)}, ${cur.date || 'date not set'}.`);
  const row = (label, now, then) => lines.push(`- ${label}: ${now}${base ? ` (baseline ${then})` : ''}`);
  row('Timed Up and Go', cur.tug == null ? 'not done' : `${cur.tug} s${cur.aid ? ' with walking aid' : ''}`, base?.tug == null ? 'not done' : `${base.tug} s${base.aid ? ' with walking aid' : ''}`);
  row('4-stage balance', stageWords(cur.balance), stageWords(base?.balance));
  const tap = (r) => (r?.tapR == null && r?.tapL == null ? 'not done' : `right ${r.tapR ?? '-'}, left ${r.tapL ?? '-'} taps/s`);
  row('Tapping', tap(cur), tap(base));
  const rate = (v) => (v == null ? 'not asked' : `${v}/10`);
  row('Numbness or tingling, feet', rate(cur.feet), rate(base?.feet));
  row('Numbness or tingling, hands', rate(cur.hands), rate(base?.hands));
  lines.push(`- Falls ${cur.cycle === 0 ? 'in the past 3 months' : 'since last visit'}: ${{ none: 'none', near: 'tripped or caught themselves', fall: 'fell' }[cur.falls] || 'not asked'}`);
  const changes = compare(base, cur);
  lines.push('');
  if (base) {
    lines.push(changes.length ? `Changes since baseline (${base.date || 'date not set'}):` : `No changes past the set thresholds since baseline (${base.date || 'date not set'}).`);
  } else if (changes.length) {
    lines.push('Worth noting today:');
  }
  for (const c of changes) lines.push(`- ${c.text}`);
  if (!base) {
    if (changes.length) lines.push('');
    lines.push(cur.cycle > 0 ? 'No baseline was available, so nothing was compared.' : 'Baseline recorded. Paste this note at the next cycle to compare.');
  }
  lines.push('');
  lines.push('Function screen only: walking, balance, and hand speed. Not a diagnosis or a grade; these can change for many reasons. Interpretation and any treatment decision rest with the treating team.');
  lines.push(encode(cur));
  return lines.join('\n');
}

const api = { TAG, BALANCE_STAGES, TUG_REFERENCE_S, cleanResult, encode, decodeAll, findBaseline, compare, chartNote, stageWords };
export default api;
