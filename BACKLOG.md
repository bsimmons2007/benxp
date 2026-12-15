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
- [ ] Nutrition panel leftovers (review/nutrition-2026-12-14): edge fn send-notifications repo copy has the latest-weight/zero-protein fix but is NOT redeployed (recap only); on-target XP still re-scores past days against current settings (by design: recompute-from-source); Copy to today still earns meal XP (4/day cap); history fetch has no pagination past 1000 rows; usability list (pink Mood color vs --cat-nutrition, 28px buttons, history header clip at 375px, setup checklist needs weight, Describe-it error copy, custom foods, re-log single past meal).
- [ ] Phone-check: the Logging for control (Today/Yesterday/date plus meal type chips) on /nutrition, carb and fat bars + fiber/sodium goals (set in Settings > Nutrition), and Copy to today on history day cards.
- [ ] Phone-check USDA food search (Find food), recipe builder (Add to recipe in Quick add), and the micros line on /nutrition.

## Small gaps (known, low impact)
- [x] Nutrition quest "hit your targets" progress ignores the training-aware pref (`nutrition_target_days` in `challengeTemplates.ts` passes no resolver). S / 1
- [x] On-target nutrition XP (30/day) is not in the weekly recap or edge-function level math (needs weight + profile server-side). S / 1

## Open by design
- [ ] **Golf scorecards and Basketball box scores stay bespoke pages.** `Golf.tsx` needs an "N sub-scores per entry" concept and course autocomplete; `Basketball.tsx` has multi-metric shooting stats and a coaching card. Not worth forcing into `GameLogPage`.

## Notes
- The SQL copy of the XP math (`get_xp_aggregates`) cannot be value-tested in CI; TS, the edge function and the extension are (`xpFormulaParity.test.ts`). Spot-check the live RPC after any SQL change.
- Quest progress queries return 0 on error by design (a failed query can never fake a completion).
