# YouXP: Open Work

Everything shipped has been cleared from this list (see git history). Effort: S (<1hr), M (1 session), L (multi-session). Impact: 1 (cosmetic) to 5 (correctness/major UX).

## Needs Ben
- [ ] **Look at the live app on a real phone (375px).** Nothing from Dec 2026 has been seen rendered: age gate, streak nudge card, calm mode, reminder time row, warm-up row, muscle group bars, body-map tier hatching, sticky Save in quick log, Cardio elevation field, Chess/DiscGolf/Volleyball configs, Records/lifting page, Settings cards, Basketball box score, Golf scorecard.
- [ ] **Pick designs for two small items** (on the design canvas "Still to decide"): rep-bracket chips (chip row vs three stat tiles) and the sticky Log button (full-width bar vs bar with "+15 XP" preview).

- [x] **Turn on Describe-it:** add the secret `ANTHROPIC_API_KEY` to the `estimate-meal` edge function (Supabase dashboard > Edge Functions > Secrets). Until then the Describe it tab says the service is off and Find food still works.
- [ ] **Try the new nutrition flow on a phone:** Quick add card on /nutrition (describe, find food, scan, usuals), the Fuel ring segment (Settings > Daily ring goals), on-target XP days.

- [ ] **Phone-check the round-2 nutrition pieces:** protein ring on /nutrition, Save as usual + saved meals, training-aware toggle (Settings > Nutrition), nutrition streak line, intake trend chart, Fuel row in the extension popup (reload it at chrome://extensions).
- [x] **Run `migrations/phase11-meal-micros.sql`** in the Supabase SQL Editor (adds fiber_g, sugar_g, sodium_mg to meals). Until then meals log without those fields (the insert retries without them).
- [ ] **Optional: add secret `FDC_API_KEY`** to the `food-search` edge function (free key at fdc.nal.usda.gov/api-key-signup). Without it USDA search uses the shared DEMO_KEY and can rate-limit.
- [ ] Phone-check manual fiber/sugar/sodium fields (Add a meal, edit modal), the training-burn line and the on-target day line on /nutrition. The on-target moment is a plain line for now; the design session's A/B/C pick will restyle it.
- [ ] Nutrition panel leftovers (review/nutrition-2026-12-14): send-notifications repo copy has the weight/zero-protein fix but is NOT redeployed (recap only); on-target XP re-scores past days against current settings (needs per-day target snapshots); Copy day / Log again still earn meal XP (4/day cap; needs a marker column); true custom-food library (saved meals now show up in Find food).
- [ ] Run `migrations/phase12-workout-sessions.sql` in the Supabase SQL Editor (Ben) so workout sessions start saving.
- [ ] Phone-check the rest timer, wake lock and PR sound in a real gym session (Log Workout on /lifting).
- [ ] Phone-check: the Logging for control (Today/Yesterday/date plus meal type chips) on /nutrition, carb and fat bars + fiber/sodium goals (set in Settings > Nutrition), and Copy to today on history day cards.
- [ ] Phone-check USDA food search (Find food), recipe builder (Add to recipe in Quick add), and the micros line on /nutrition.

## Nutrition: from the Dec 14 expert panel (reviews in review/nutrition-2026-12-14/)
- [ ] Edit an estimate's calories/macros in the draft card before logging (today you must log then edit). `QuickFood.tsx`. S / 4
- [ ] Barcode Scan is hidden on iOS (no BarcodeDetector): show a note and add a JS decoder fallback. `QuickFood.tsx`. M / 4
- [ ] Per-100 g USDA results: rank generic/restaurant above noisy branded SKUs, dedupe near-duplicates, show a real per-item weight. `food-search`. M / 3
- [ ] Describe it: sanity-check macros against calories, cache repeat descriptions, show it is an estimate more clearly. `estimate-meal`. S / 3
- [ ] Rate limits on edge functions are per-instance memory only; move to a table-backed counter if abuse ever shows. S / 2
- [ ] Fuel ring segment: rename to Meals, make the meal count configurable (2/3/4). `dailyRing.ts`, `DailyRingCard.tsx`. S / 3
- [ ] Label the daily target 'Training day' / 'Rest day' on the Today card when training-aware is on; show the activity/goal assumption under the target. S / 3
- [ ] Accessibility: ProgressBar role=progressbar with values, aria-live on search/estimate results, remaining contrast checks (green text on paper). S / 3
- [ ] Floating + button covers right-edge actions mid-scroll on /nutrition (Estimate, Search, Copy, Save). `BottomNav.tsx`. S / 3
- [ ] Consistent calorie wording (Calories vs kcal vs cal) across the page. S / 1
- [ ] Explain on-target day, BMR/TDEE and training-aware in plain words (collapsible 'How is this calculated?'). S / 3
- [ ] Weekly nutrition report (averages, protein hit rate, top foods) and per-meal micros view: the main remaining gap vs MyFitnessPal. L / 3
- [ ] Mobile page order: move Today's Meals (proof of logging) above the manual Add form; merge manual entry into Quick add as a third tab. M / 3
- [ ] Push copy for the nutrition reminders and recap: re-read for jargon and tone. S / 2

## Lifting: from the Hevy/Strong comparison (review/competitors/REPORT-hevy-strong-vs-youxp.md)
- [x] Rest timer: sticky bar in Log Workout, auto-starts when a (non-warm-up) set is logged, -15/+15, Skip, 1:00-4:00 default chips (stored on device), sound + haptic at zero, end-timestamp based. Not yet: per-exercise lengths, a push/notification when the phone is locked (a PWA cannot ring in the background), Live Activity.
- [x] Workout session record: name + notes fields in Log Workout, saved with duration, sets and volume in new `workout_sessions` table (needs `migrations/phase12-workout-sessions.sql` pasted into Supabase); 'Recent workouts' card on /lifting with editable notes. Not yet: show a session's exercises when tapped, per-workout XP, edit title, tie it to the calendar/report.
- [x] Muscle volume stats: 'Sets per muscle' card on the Strength tab (groups or 25 muscles, week picker, vs last week, 10-20 set ticks). Not yet: month/year ranges, a body-figure view of the week.
- [ ] Per-set types (warm-up/drop/failure) saved and shown in history; exclude from PR, volume and skill XP. M / 4
- [ ] More PR types (best weight per rep count, set volume, reps). A live 'NEW PR' pill already showed on the logging hero; it now also plays the PR sound and haptic when the set is logged. S-M / 3
- [ ] Custom exercises with muscle mapping so they light the Strength Map. S-M / 4
- [x] Screen Wake Lock while the Log Workout panel is open (re-acquired when the tab returns).
- [ ] Notes: exercise-level and pinned notes (workout-level notes done with the session record). S-M / 3
- [ ] Training calendar (heat-calendar + day view). S-M / 4
- [ ] Plate calculator and warm-up set calculator. S / 3
- [ ] Later: supersets, replace/reorder exercise, save workout as template, progression suggestion, progress photos. Dropped (Ben, Dec 17): CSV import (no history elsewhere) and any social sharing. Supersets: not used today but wanted as an option. Ben logs live in the gym, so rest timer, wake lock and live PR banner rank first.
- [ ] Bug: volume chart tooltip hard-codes "lbs" (ignores kg setting). S / 2
- [ ] Bug: lifting skill XP (`skills.ts`) does not exclude warm-ups. S / 2
- [ ] Bug: XP is per row, so identical live sets collapse into one row and earn 15 XP while three different weights earn 45. M / 3
- [ ] Bug: RPE badge in `LiftCard.tsx` uses a hard-coded purple (use a token). S / 1
- [ ] Cleanup: `rest_secs` and `pr_history.notes` are in the types but unused; Lifts list reads only the last 200 rows. S / 2

## Small gaps (known, low impact)
- [x] Nutrition quest "hit your targets" progress ignores the training-aware pref (`nutrition_target_days` in `challengeTemplates.ts` passes no resolver). S / 1
- [x] On-target nutrition XP (30/day) is not in the weekly recap or edge-function level math (needs weight + profile server-side). S / 1

## Notes
- The SQL copy of the XP math (`get_xp_aggregates`) cannot be value-tested in CI; TS, the edge function and the extension are (`xpFormulaParity.test.ts`). Spot-check the live RPC after any SQL change.
