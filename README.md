# Steadi (formerly Chemo Nerve Check)

A React web app that helps people on chemotherapy notice and share changes in their **walking, balance, and hand function** between infusions, next to the nerve symptoms they report and how their tumor is responding on scans.

Built for Gator Hack V (an official MLH Hack Day).

**AI model:** Gemma 4, specifically **`gemma-4-26b-a4b-it`** (Gemma 4 26B A4B, instruction-tuned), called through the Gemini API (Google AI Studio). Set `GEMMA_MODEL=gemma-4-31b-it` to use the 31B model.

## The problem

Many chemotherapy drugs (taxanes, platinum drugs, vinca alkaloids, bortezomib) can damage the nerves in the feet and hands: chemotherapy-induced peripheral neuropathy. It shows up as numbness, unsteady walking, falls, and clumsy hands. Oncologists may lower or pause the dose because of it, but between infusions it is usually checked with a quick question at the visit, and patients tend to under-report it.

## What it does

- **Home page and accounts:** a landing page, sign up / sign in with email and password (Supabase), an on-device profile option with no password, and a demo patient.
- **Check-in (about 2 minutes):** symptom ratings (0–10 buttons), four questions from the NCI PRO-CTCAE® (numbness or tingling, and tiredness: how bad at worst and how much they get in the way), a 30-second walk with the phone in a pocket, one optional 20-second balance stance with eyes open, and a 10-second finger-tapping test per hand. Each physical task can be skipped.
- **Function twin:** an experimental Kalman-filter model that combines symptom answers and eligible physical measurements. Its function score is 100 at the first check-in and drops as the model estimates more change; the displayed range is model uncertainty, not a clinical confidence interval or a measured physical decline. Fixed rules separately flag recorded changes from baseline.
- **What you can see:** a body map that glows with reported symptoms, walking step-timing illustrations (not a reconstruction of movement), and measurements over time. Sample, simulated, and unverified physical measurements are labeled and excluded from personal estimates; skipped tests remain unmeasured.
- **Scan reports:** paste, upload (PDF or text), or photograph a radiology report. Gemma 4 extracts each measurement and the radiologist's conclusion. **Every size is checked against the report text, and anything not found word for word is dropped.** Tumor size is plotted next to the twin.
- **Two doctors, one scan:** reports of the same scan within 7 days are compared lesion by lesion, and Gemma explains the differences neutrally without picking a side.
- **Care-team report:** patient summary, twin summary, scans, clinician summary, and questions for the next visit. Copy or print it.

### What it does not claim

The phone measures **function, not nerves**. Walking, balance, and hand function can change from neuropathy, but also from fatigue, anemia, pain, deconditioning, or other causes. The app never diagnoses, grades neuropathy, weighs tumor response against side effects, or suggests treatment changes.

### Where the AI is and isn't used

| Job | Done by |
| --- | --- |
| Step detection, sway, tapping metrics | Signal processing (`src/core/gait.js`) |
| Which changes get flagged | Fixed rules (`src/core/trends.js`) |
| Function change estimate | Kalman filter (`src/core/twin.js`) |
| Reading radiology reports, including photos | **Gemma 4**, every number verified against the text (`lib/scans-ai.js`) |
| Plain-language explanations, two-doctor comparison, care-team report | **Gemma 4** (`lib/explain.js`) |

Without a Gemma key, the app still runs using built-in rules and template text, labeled as such.

## What's new (the recent technology)

- **Gemma 4** (released April 2, 2026, Apache 2.0) reads photos of printed reports and writes the explanations.
- The test design follows **NeuroDetect** (JMIR, 2025), a smartphone study in chemotherapy patients compared against specialists' neurological exams. Phone gait and balance tests detected foot neuropathy (AUC about 0.84); its Romberg-style stance contributed most for feet and finger tapping most for hands (hand detection was not statistically significant). This app's new check-ins currently collect one optional eyes-open stance.

## Run it

Requires Node 18 or newer.

```bash
npm install
cp .env.example .env        # then fill in GEMINI_API_KEY (from aistudio.google.com)
npm run dev                 # app + Gemma API on http://localhost:5173
```

Production build:

```bash
npm run build
npm start                   # serves dist/ and the API on http://localhost:3000
```

Phones only share motion sensors with **https** pages. To test the walk and balance tests on a phone, deploy (below) or use a tunnel such as `npx localtunnel --port 5173`.

### Real accounts (optional, Supabase)

1. Create a free project at supabase.com.
2. In the SQL editor, run `supabase/schema.sql`. It creates one table with row-level security so each person sees only their own data.
3. Copy the project URL and anon key (Project settings → API) into `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Optional for a demo: in Authentication → Providers → Email, turn off "Confirm email" so new accounts can sign in right away.

Without these keys the app offers an on-device profile instead. This is health data: fine for a hackathon demo, but real patient use would need a HIPAA-ready setup, consent, and a security review.

### Deploy (Vercel)

1. Push to a public GitHub repo and import it at vercel.com (it detects Vite).
2. Add environment variables: `GEMINI_API_KEY`, and if using accounts, `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Open the https link on your phone.

The Gemma key is only read on the server and never reaches the browser. Never commit `.env`.

## Tests

```bash
npm test                    # gait, twin, scan/glossary, provenance, confirmation/save, sensor, and Gemma tests (simulated API)
node test/validate.js trial.csv --steps 52 --time t --ax accX --ay accY --az accZ --time-unit s --accel-unit g
npm run validate:physionet  # downloads ~760 MB of open PhysioNet walking data into .cache/ and checks step counting
```

`validate.js` checks step detection against real accelerometer recordings, for example a trial from the open **WearGait-PD** dataset (Scientific Data, 2026, CC BY 4.0) or your own phone walking a counted number of steps.

`validate:physionet` runs the walk analyzer on PhysioNet's labeled walking, stair and driving recordings (Karas et al., 32 healthy adults, hip sensor as the phone, both ankle sensors as the step reference). The data are ODbL licensed, so they are downloaded, not committed, and are used for testing only. Results in December 2026, at a simulated 60 Hz phone rate, on 437 half-minute walks: step count off by 0.9% on average (worst 4.3%), cadence off by 1.2 steps/min, and 14 of 1,224 driving windows mistaken for a walk. Limits: a belt-clipped hip sensor is not a phone loose in a pocket, everyone was healthy, and the ankle reference is itself an algorithm, not a hand count.

## Project layout

```
src/
  core/         framework-free logic: gait.js, twin.js, trends.js, scans.js, demo data
  screens/      Landing, Auth, Home, CheckIn, Twin, ScansScreen, Report, Account
  components/   Icon, Chip, Logo, Confirm dialog, Viz (chart wrappers)
  viz/draw.js   SVG drawing: body map, walkers, charts
  lib/          sensors, file reading, API calls with fallbacks, formatting
  store.jsx     accounts (Supabase / device / demo) and data
lib/            server-side Gemma 4 calls and API routes
api/            Vercel serverless functions
server.js       production server
supabase/       database schema
test/           tests and validation script
```

## Limitations

- Not a medical device and not clinically validated. The twin's settings are not calibrated on patients:
  - **Walking pace** is literature-informed: its scale and noise come from published gait studies of people with chemo-induced neuropathy and from smartphone test-retest studies (sources in `src/core/twin.js`).
  - **Everything else** (the other signals' scales and noise, and the per-cycle change) is a hand-picked starting value.
  - **To calibrate:** (1) a repeat-testing study in people not on chemo, to measure each signal's day-to-day noise; (2) a side-by-side study where patients do the phone check-in at each infusion while the clinic records standard neuropathy grading (NCI CTCAE, EORTC QLQ-CIPN20, Total Neuropathy Score), then fit the scales and per-cycle change by maximum likelihood; (3) test on patients the fit never saw.
- Phone measurements depend on pocket placement, shoes, floor, and phone model; compare only with the same person's earlier check-ins.
- The 0–10 symptom ratings are Steadi's own. The check-in also asks four PRO-CTCAE® items (39a/b numbness and tingling, 53a/b fatigue), copied word for word as NCI's terms require. PRO-CTCAE is free, but before real patient use or a study: register at https://healthcaredelivery.cancer.gov/pro-ctcae/ and confirm with NCI that use in this app is covered by its Terms of Use (they require prior agreement to distribute it to third parties and forbid use in anything sold). The answers are shown in Results and the care-team report; they do not feed the twin. The EORTC QLQ-CIPN20 (license needed) remains an option.
- The balance result is split into front-to-back sway, side-to-side sway, and sway speed (average sway frequency, 0.1–3 Hz). Published wearable studies report changes in these parts (Shah et al., JCO Precision Oncology 2024: higher sway frequency with neuropathy symptoms; Brownson-Smith et al., BMC Cancer 2026: front-to-back sway rose mid-taxane). The split assumes the phone is upright in a front trouser pocket and is left out otherwise. These are shown, not flagged: there are no validated thresholds for them yet.
- The eyes-open balance stance is optional and can be unsafe for people with severe neuropathy. Existing historical eyes-closed measurements remain available in saved check-ins.
- Websites can't read Apple Watch sensors; a native app with HealthKit would be the next step.

## License

MIT. See `LICENSE`.
