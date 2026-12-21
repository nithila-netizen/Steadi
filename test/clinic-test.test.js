import Clinic from '../src/core/clinicTest.js';

let failed = 0;
function check(name, condition, detail = '') {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}  ${detail}`);
  if (!condition) failed++;
}

const base = { date: '2026-11-02', cycle: 0, tug: 8.4, aid: false, balance: 4, tapR: 5.2, tapL: 4.9, feet: 0, hands: 1, falls: 'none' };
const line = Clinic.encode(base);
check('encode: one line with the tag', line.startsWith(Clinic.TAG) && !line.includes('\n'), line);
const back = Clinic.decodeAll(`Seen today.\n${line}\nPlan per oncology.`);
check('decode: round trip from inside a longer note', back.length === 1 && JSON.stringify(back[0]) === JSON.stringify(Clinic.cleanResult(base)), JSON.stringify(back[0]));

const missing = Clinic.encode({ date: '2026-11-02', cycle: 0, tug: null, balance: null, feet: 2, hands: 0, falls: 'near' });
const m = Clinic.decodeAll(missing)[0];
check('decode: skipped parts stay missing, not zero', m.tug === null && m.balance === null && m.tapR === null && m.feet === 2, missing);

const c3 = { ...base, date: '2027-01-04', cycle: 3, tug: 10.9, aid: false, balance: 2, tapR: 4.0, tapL: 4.8, feet: 4, hands: 1, falls: 'none' };
const both = Clinic.decodeAll(Clinic.encode(c3) + '\n' + line);
check('baseline: the earliest cycle wins even if pasted second', Clinic.findBaseline(Clinic.encode(c3) + '\n' + line).cycle === 0 && both[1].cycle === 3);

const ch = Clinic.compare(base, c3);
const ids = ch.map((x) => x.id);
check('compare: slower Up and Go flagged', ids.includes('tug') && ch.find((x) => x.id === 'tug').text.includes('2.5 s longer'), JSON.stringify(ch));
check('compare: balance stage drop flagged', ids.includes('balance'));
check('compare: right tapping slower flagged, left within threshold not', ids.includes('tapR') && !ids.includes('tapL'));
check('compare: feet rating up by 4 flagged, hands unchanged not', ids.includes('feet') && !ids.includes('hands'));
check('compare: CDC balance reference line is a safety item', ch.find((x) => x.id === 'balance-ref')?.level === 'safety');

const same = Clinic.compare(base, { ...base, cycle: 2, tug: 8.9 });
check('compare: small changes are not flagged', same.length === 0, JSON.stringify(same));
check('compare: baseline visit has only safety lines', Clinic.compare(null, { ...base, tug: 13.1 }).map((x) => x.id).join() === 'tug-ref');
check('compare: a fall is a safety item', Clinic.compare(base, { ...base, cycle: 1, falls: 'fall' })[0]?.level === 'safety');

const note = Clinic.chartNote(base, c3);
check('note: ends with the code line for next time', note.trim().split('\n').pop().startsWith(Clinic.TAG));
check('note: compares with the baseline date', note.includes('baseline 8.4 s') && note.includes('since baseline (2026-11-02)'));
check('note: wording rule, no nerve or diagnosis claims', !/nerve|neuropath|CIPN|diagnos(e|is of)|grade [0-9]|reduce the dose/i.test(note.replace('Not a diagnosis or a grade', '')), note);
check('note: baseline note tells staff what to do next', Clinic.chartNote(null, base).includes('Paste this note at the next cycle'));

check('clean: nonsense values are dropped', JSON.stringify(Clinic.cleanResult({ tug: -3, balance: 9, feet: 'x', falls: 'maybe' })) === JSON.stringify({ date: null, cycle: 0, tug: null, aid: false, balance: 4, tapR: null, tapL: null, feet: null, hands: null, falls: null }));

if (failed) { console.log(`\n${failed} clinic test check(s) failed`); process.exit(1); }
console.log('\nAll clinic test checks passed');
