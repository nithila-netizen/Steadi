# Change log

What changed in Steadi, newest first, in plain words. Each entry names its pull request (PR).
Add a line here in the same PR as the change.

## Waiting for review

- **Sturdier everyday use** (PR 9)
  - A check-in on a device without motion sensors (like a laptop) says so at the start and makes Skip the main button.
  - You can delete one check-in from Results, under More detail, then "Your check-ins".
  - Account has "Download a backup" and "Restore" for data kept on this device.
  - Once added to the home screen, the app opens without internet.
  - On-device "Sign out" is now "Close this profile", and the page says your check-ins stay on the device.
  - On small phones (under 380px wide), the 0 to 10 rating boxes wrap into two rows so each box is big enough to tap. The check-in date box no longer gets cut off.
  - Small links, the profile button, and "More detail" rows have a bigger tap area (at least 44px) with no change in look.
- **Step counting checked against open walking data** (PR 7): step count error under 1% on PhysioNet recordings. Fixed half-counted steps and car rides counted as walking.
- **Steadi Test for clinics** (PR 10): a 3-minute nurse-run check before chemo and each cycle.

## Dec 21, 2026

- **Research-based questions and balance details** (PR 11 and PR 12)
  - The check-in adds two standard questions from the US National Cancer Institute (PRO-CTCAE®): how much numbness or tingling got in the way of daily life (only asked if you have some), and how bad tiredness was. They sit on their own short page after Steadi's 5 questions, so the first page isn't crowded. The check-in is 6 questions with no numbness, 7 with some. Answers show in Results and the care-team report.
  - The balance test now also shows front-to-back sway, side-to-side sway, and how fast you sway. Research on chemo-related walking and balance changes found these parts change, not just the total.
  - Fixed: the Back button on the first check-in page sometimes needed several taps to go home.
- **Every page simplified for patients** (PR 8)
  - One "Bring this up at your next appointment" card lists what changed, with numbers, and what to do.
  - The score chart is one line with the score written on each point and a "Your start = 100" line.
  - "My twin" is now "Results". Details sit behind taps. The care team report starts with "What to talk about".
  - "Share with my care team" stays on Home and Results.

## Dec 19, 2026

- **Cleaned-up sky look** (PR 3): consistent colors and type, no ALL CAPS labels, clearer focus outlines. Added the Hallmark and unslop design guides.

## Dec 17, 2026

- **Required answers, expected vs. actual, larger text** (PR 6): check-in questions must be answered, Results compares your change with what was expected after 3 cycles, and a setting makes text and buttons bigger.
- **Infusion reminders, fall log, home-screen install** (PR 5): add infusion dates with calendar reminders, log a fall or near fall in one tap, install the app on the home screen.
- **Fixes** (PR 4): report layout on phones, starting-point rings, sign-up wording.
- **Sensor checks** (PR 2): bad recordings are rejected, and a hidden phone sensor test page.
- **Simpler app** (PR 1): built around three things: check in, see what changed, share.
