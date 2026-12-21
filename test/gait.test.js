// Run: node test/gait.test.js
// Checks the engine recovers known cadence / variability from synthetic walks.
import Gait from '../src/core/gait.js';

let failed = 0;
function check(name, cond, detail) {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}  ${detail || ''}`);
  if (!cond) failed++;
}

const cases = [
  { name: 'steady healthy walk', o: { cadence: 112, cv: 1.5, seed: 3 } },
  { name: 'slow walk', o: { cadence: 85, cv: 2, seed: 4 } },
  { name: 'fast walk', o: { cadence: 128, cv: 1.5, seed: 5 } },
  { name: 'irregular walk', o: { cadence: 100, cv: 6, seed: 6 } },
  { name: 'asymmetric walk', o: { cadence: 105, cv: 2, asymmetry: 12, seed: 7 } },
  { name: 'walk with pauses', o: { cadence: 100, cv: 3, pauses: 2, seed: 8, seconds: 40 } },
  { name: 'low sample rate (30 Hz)', o: { cadence: 110, cv: 2, rate: 30, seed: 9 } },
];

for (const c of cases) {
  const { samples, trueStepTimes } = Gait.synthesizeWalk(c.o);
  const r = Gait.analyze(samples);
  if (!r.ok) { check(c.name, false, r.reason); continue; }
  const cadErr = Math.abs(r.cadence - c.o.cadence) / c.o.cadence * 100;
  check(`${c.name}: cadence`, cadErr < 5, `true ${c.o.cadence}, got ${r.cadence} (${cadErr.toFixed(1)}% err)`);
  // Steps inside the analysed window (2 s trimmed each end)
  const dur = (samples[samples.length - 1].t) / 1000;
  const inWin = trueStepTimes.filter((t) => t >= 2 && t <= dur - 2).length;
  check(`${c.name}: step count`, Math.abs(r.steps - inWin) <= 2, `true ${inWin}, got ${r.steps}`);
  // stepTimeCV is stride-to-stride, so it is about step CV / sqrt(2) for independent step noise.
  if (c.o.cv >= 5) check(`${c.name}: high variability flagged`, r.stepTimeCV > 2.5, `CV ${r.stepTimeCV}%`);
  if (c.o.cv <= 2 && !c.o.asymmetry) check(`${c.name}: low variability`, r.stepTimeCV < 2.5, `CV ${r.stepTimeCV}%`);
  if (c.o.asymmetry) check(`${c.name}: asymmetry does not inflate timing variation`, r.stepTimeCV < 2.5, `CV ${r.stepTimeCV}%`);
  if (c.o.asymmetry) check(`${c.name}: asymmetry flagged`, r.stepAsymmetry > 6, `asym ${r.stepAsymmetry}%`);
  if (c.o.pauses) check(`${c.name}: hesitations found`, r.hesitations >= 1, `hesitations ${r.hesitations}`);
}

// Failure modes
const still = Array.from({ length: 2000 }, (_, i) => ({ t: i * 16, ax: 0.1, ay: 9.8, az: 0.2 }));
check('phone lying still is rejected', !Gait.analyze(still).ok, Gait.analyze(still).reason);
// Irregular shaking with no repeating stride (like a car or bus ride) is not a walk.
{
  let accepted = 0;
  for (let seed = 1; seed <= 20; seed++) {
    let st = seed; const r = () => { st = (st * 1664525 + 1013904223) >>> 0; return st / 4294967296; };
    let lv = 0; const shake = [];
    for (let i = 0; i < 1800; i++) { lv = 0.9 * lv + (r() - 0.5) * 2.5; shake.push({ t: Math.round((i * 1000) / 60), ax: 0.3 + lv, ay: 9.7 + 0.5 * lv, az: 1 + (r() - 0.5) }); }
    if (Gait.analyze(shake).ok) accepted++;
  }
  check('irregular shaking is not accepted as a walk', accepted === 0, `${accepted} of 20 accepted`);
}
check('walk results carry the method version', Gait.analyze(Gait.synthesizeWalk({ seed: 2 }).samples).version === 2);
check('too-short recording rejected', !Gait.analyze(Gait.synthesizeWalk({ seconds: 8 }).samples).ok);

// Balance
const calm = Gait.analyzeBalance(Gait.synthesizeStand({ sway: 0.03 }).samples);
const shaky = Gait.analyzeBalance(Gait.synthesizeStand({ sway: 0.12, wobbles: 3 }).samples);
check('balance: steady stance measured', calm.ok, JSON.stringify(calm));
check('balance: unsteady stance shows more sway', shaky.ok && shaky.swayRms > 2 * calm.swayRms, `${calm.swayRms} vs ${shaky.swayRms}`);
// Balance parts: front-to-back vs side-to-side, and sway speed
const swayAt = ({ apHz = 0, apAmp = 0, mlHz = 0, mlAmp = 0, flat = false }) => Array.from({ length: 24 * 60 }, (_, i) => {
  const t = i / 60, ap = apAmp * Math.sin(2 * Math.PI * apHz * t), ml = mlAmp * Math.sin(2 * Math.PI * mlHz * t + 1);
  const n = 0.005 * Math.sin(i * 1.7);
  return flat ? { t: Math.round(t * 1000), ax: ml + n, ay: ap + n, az: 9.8 } : { t: Math.round(t * 1000), ax: ml + n, ay: 9.8 + n, az: ap + n };
});
const fwd = Gait.analyzeBalance(swayAt({ apHz: 0.6, apAmp: 0.15, mlHz: 0.6, mlAmp: 0.03 }));
check('balance parts: front-to-back sway found', fwd.ok && fwd.swayApRms > 3 * fwd.swayMlRms, JSON.stringify(fwd));
const side = Gait.analyzeBalance(swayAt({ apHz: 1.5, apAmp: 0.03, mlHz: 1.5, mlAmp: 0.15 }));
check('balance parts: side-to-side sway found', side.ok && side.swayMlRms > 3 * side.swayApRms, JSON.stringify(side));
check('balance parts: slow sway speed', Math.abs(fwd.swayFreqHz - 0.6) < 0.15, `${fwd.swayFreqHz} Hz`);
check('balance parts: faster sway reads faster', Math.abs(side.swayFreqHz - 1.5) < 0.2, `${side.swayFreqHz} Hz`);
const flat = Gait.analyzeBalance(swayAt({ apHz: 0.8, apAmp: 0.1, flat: true }));
check('balance parts: phone not upright leaves out the split', flat.ok && flat.swayApRms === null && flat.swayFreqHz > 0, JSON.stringify(flat));
check('balance: walking during balance test rejected', !Gait.analyzeBalance(Gait.synthesizeWalk({}).samples).ok);

// Recording quality: bad recordings must ask for a redo, not feed the twin
const slow = Gait.analyze(Gait.synthesizeWalk({ rate: 15 }).samples);
check('quality: too-slow sensor rate rejected', !slow.ok && /too slowly/.test(slow.reason), slow.reason);
const gappy = Gait.synthesizeWalk({}).samples.filter((s) => s.t < 12000 || s.t > 13500);
const gapR = Gait.analyze(gappy);
check('quality: recording with a pause rejected', !gapR.ok && /paused/.test(gapR.reason), gapR.reason);
const gapBal = Gait.analyzeBalance(Gait.synthesizeStand({}).samples.filter((s) => s.t < 8000 || s.t > 9000));
check('quality: balance with a pause rejected', !gapBal.ok && /paused/.test(gapBal.reason), gapBal.reason);
const halfWalk = Gait.synthesizeWalk({ seconds: 14 }).samples
  .concat(Array.from({ length: 16 * 60 }, (_, i) => ({ t: 14000 + i * 16.7, ax: 0.1, ay: 9.8, az: 0.2 })));
const halfR = Gait.analyze(halfWalk);
check('quality: walk that stops halfway rejected', !halfR.ok, halfR.reason || `cadence ${halfR.cadence}`);
for (const rate of [50, 60, 100]) {
  const r = Gait.analyze(Gait.synthesizeWalk({ rate, seed: rate }).samples);
  check(`quality: normal walk at ${rate} Hz still accepted`, r.ok, r.reason || '');
}
check('quality: steady stance still accepted', Gait.analyzeBalance(Gait.synthesizeStand({ sway: 0.03 }).samples).ok);

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
