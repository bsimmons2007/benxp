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

## Small gaps (known, low impact)
- [x] Nutrition quest "hit your targets" progress ignores the training-aware pref (`nutrition_target_days` in `challengeTemplates.ts` passes no resolver). S / 1
- [x] On-target nutrition XP (30/day) is not in the weekly recap or edge-function level math (needs weight + profile server-side). S / 1

## Open by design
- [ ] **Golf scorecards and Basketball box scores stay bespoke pages.** `Golf.tsx` needs an "N sub-scores per entry" concept and course autocomplete; `Basketball.tsx` has multi-metric shooting stats and a coaching card. Not worth forcing into `GameLogPage`.

## Notes
- The SQL copy of the XP math (`get_xp_aggregates`) cannot be value-tested in CI; TS, the edge function and the extension are (`xpFormulaParity.test.ts`). Spot-check the live RPC after any SQL change.
- Quest progress queries return 0 on error by design (a failed query can never fake a completion).
