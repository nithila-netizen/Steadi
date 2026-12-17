#!/usr/bin/env node
/*
 * Check the walk analyzer against real accelerometer data from PhysioNet:
 * "Labeled raw accelerometry data captured during walking, stair climbing and
 * driving" (Karas et al., doi:10.13026/51h0-a262), 32 healthy adults, sensors on
 * the left hip, wrist and both ankles at 100 Hz. Data are ODbL licensed, so they
 * are downloaded on demand into .cache/ and never committed. Testing only: the
 * analyzer is not tuned or trained on them.
 *
 * Usage: npm run validate:physionet [-- --people 8 --rate 60]
 *
 * What it does:
 *   - Cuts every labeled walking bout into 30 s windows, like the app's walk test.
 *   - Phone signal: the hip sensor (closest to a trouser pocket), optionally
 *     thinned to --rate Hz with timing jitter to mimic a phone.
 *   - Reference steps: one swing per stride found on EACH ankle sensor, added
 *     together. Windows where left and right ankles disagree by more than one
 *     stride, or either ankle has no clear rhythm, are skipped.
 *   - Also runs the driving segments, which should be rejected as "not walking".
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Gait from '../src/core/gait.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BASE = 'https://physionet-open.s3.amazonaws.com/accelerometry-walk-climb-drive/1.0.0/';
const CACHE = path.join(ROOT, '.cache', 'physionet-awcd');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? +args[i + 1] : d; };
const PEOPLE = opt('people', 32), RATE = opt('rate', 60);
const G = 9.80665, FS = 100, WIN = 30, TRIM = 2;

async function files() {
  fs.mkdirSync(CACHE, { recursive: true });
  const list = await (await fetch(BASE.replace(/accelerometry.*/, '') + '?list-type=2&prefix=accelerometry-walk-climb-drive/1.0.0/raw_accelerometry_data/id')).text();
  const keys = [...list.matchAll(/<Key>([^<]+\.csv)<\/Key>/g)].map((m) => m[1]).slice(0, PEOPLE);
  const out = [];
  for (const k of keys) {
    const f = path.join(CACHE, path.basename(k));
    if (!fs.existsSync(f)) {
      process.stderr.write(`downloading ${path.basename(k)}\n`);
      const r = await fetch('https://physionet-open.s3.amazonaws.com/' + k);
      if (!r.ok) throw new Error(`download failed: ${r.status} ${k}`);
      fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
    }
    out.push(f);
  }
  return out;
}

function lowpass(x, fc) {
  const w0 = (2 * Math.PI * fc) / FS, al = Math.sin(w0) / (2 * Math.SQRT1_2), c = Math.cos(w0), a0 = 1 + al;
  const b0 = (1 - c) / 2 / a0, b1 = (1 - c) / a0, b2 = b0, a1 = (-2 * c) / a0, a2 = (1 - al) / a0;
  const run = (v) => { const o = new Float64Array(v.length); let x1 = v[0], x2 = v[0], y1 = v[0], y2 = v[0]; for (let i = 0; i < v.length; i++) { const y = b0 * v[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; o[i] = y; x2 = x1; x1 = v[i]; y2 = y1; y1 = y; } return o; };
  return run(run(x).reverse()).reverse();
}

// One peak per stride on an ankle: low-passed acceleration magnitude, stride
// period from autocorrelation, peaks at least 0.6 stride apart.
function ankleStrides(mag) {
  const m = mag.reduce((a, b) => a + b, 0) / mag.length;
  const x = lowpass(mag.map((v) => v - m), 2.5);
  const ac = (L) => { let s = 0, e = 0; for (let i = 0; i + L < x.length; i++) { s += x[i] * x[i + L]; e += x[i] * x[i]; } return s / e; };
  const acs = []; for (let L = 60; L <= 200; L++) acs[L] = ac(L);
  let reg = -1, lag = 0;
  for (let L = 61; L < 200; L++) if (acs[L] > acs[L - 1] && acs[L] >= acs[L + 1] && acs[L] > reg) { reg = acs[L]; lag = L; }
  const sd = Math.sqrt(x.reduce((a, b) => a + b * b, 0) / x.length), md = Math.round(0.6 * lag), pk = [];
  for (let i = 1; i < x.length - 1; i++) if (x[i] > 0.3 * sd && x[i] > x[i - 1] && x[i] >= x[i + 1]) {
    if (pk.length && i - pk[pk.length - 1] < md) { if (x[i] > x[pk[pk.length - 1]]) pk[pk.length - 1] = i; } else pk.push(i);
  }
  return { pk, reg };
}

function toPhone(win) {
  const samples = []; let next = 0, seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < win.length; i++) {
    const t = i * 10; if (t + 1e-9 < next) continue;
    samples.push({ t, ax: win[i][0] * G, ay: win[i][1] * G, az: win[i][2] * G });
    next = t + 1000 / RATE + (RATE < 100 ? (rnd() - 0.5) * 4 : 0);
  }
  return samples;
}

function windows(file, activity) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const head = lines[0].replace(/"/g, '').split(',');
  const col = ['lh_x', 'lh_y', 'lh_z', 'la_x', 'la_y', 'la_z', 'ra_x', 'ra_y', 'ra_z'].map((n) => head.indexOf(n));
  const out = []; let bout = [];
  const flush = () => { for (let s = 0; s + WIN * FS <= bout.length; s += WIN * FS) out.push(bout.slice(s, s + WIN * FS)); bout = []; };
  for (let k = 1; k < lines.length; k++) {
    const c = lines[k].split(','); if (c.length < 14) continue;
    if (+c[0] === activity) bout.push(col.map((i) => +c[i])); else if (bout.length) flush();
  }
  flush();
  return out;
}

const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(p * (b.length - 1))]; };
const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;

const list = await files();
const walk = [], byPerson = {};
let skipped = 0, rejected = 0, drives = 0, driveAccepted = 0;
for (const f of list) {
  for (const w of windows(f, 1)) {
    const L = ankleStrides(w.map((r) => Math.hypot(r[3], r[4], r[5]))), R = ankleStrides(w.map((r) => Math.hypot(r[6], r[7], r[8])));
    const inWin = (p) => p >= TRIM * FS && p < (WIN - TRIM) * FS;
    const nl = L.pk.filter(inWin).length, nr = R.pk.filter(inWin).length;
    if (Math.abs(nl - nr) > 1 || L.reg < 0.5 || R.reg < 0.5) { skipped++; continue; }
    const r = Gait.analyze(toPhone(w), { trimSeconds: TRIM });
    if (!r.ok) { rejected++; continue; }
    const ref = nl + nr, row = { ref, steps: r.steps, err: ((r.steps - ref) / ref) * 100, cadErr: r.cadence - (ref / (WIN - 2 * TRIM)) * 60, cv: r.stepTimeCV, hes: r.hesitations };
    walk.push(row); (byPerson[f] = byPerson[f] || []).push(row);
  }
  for (const w of windows(f, 4)) { drives++; if (Gait.analyze(toPhone(w), { trimSeconds: TRIM }).ok) driveAccepted++; }
}

const abs = walk.map((r) => Math.abs(r.err));
const cvSd = Object.values(byPerson).filter((a) => a.length > 2).map((a) => { const m = avg(a.map((r) => r.cv)); return Math.sqrt(a.reduce((s, r) => s + (r.cv - m) ** 2, 0) / (a.length - 1)); });
console.log(`PhysioNet walk/climb/drive, ${list.length} people, hip sensor thinned to ${RATE} Hz, ${WIN} s windows`);
console.log(`walking windows: ${walk.length} analyzed, ${rejected} rejected by the app, ${skipped} skipped (unclear ankle reference)`);
console.log(`step count error: mean ${avg(walk.map((r) => r.err)).toFixed(2)}%, mean absolute ${avg(abs).toFixed(2)}%, 90th percentile ${q(abs, 0.9).toFixed(1)}%, worst ${Math.max(...abs).toFixed(1)}%, within 5%: ${((abs.filter((v) => v <= 5).length / abs.length) * 100).toFixed(1)}%`);
console.log(`cadence error: mean ${avg(walk.map((r) => r.cadErr)).toFixed(2)} steps/min, mean absolute ${avg(walk.map((r) => Math.abs(r.cadErr))).toFixed(2)} steps/min`);
console.log(`timing variation (healthy adults): median ${q(walk.map((r) => r.cv), 0.5)}%, 95th percentile ${q(walk.map((r) => r.cv), 0.95)}%; same-person spread (SD) median ${q(cvSd, 0.5).toFixed(2)} points`);
console.log(`pauses reported in steady walking: ${walk.filter((r) => r.hes > 0).length} of ${walk.length} windows`);
console.log(`driving windows accepted as a walk: ${driveAccepted} of ${drives}`);
const fail = avg(abs) > 3 || q(abs, 0.9) > 6 || driveAccepted / Math.max(1, drives) > 0.05 || rejected / Math.max(1, walk.length + rejected) > 0.05;
if (fail) { console.error('FAIL: accuracy below the expected level'); process.exit(1); }
console.log('OK');
