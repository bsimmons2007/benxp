# YouXP: Open Work

Everything shipped has been cleared from this list (see git history). Effort: S (<1hr), M (1 session), L (multi-session). Impact: 1 (cosmetic) to 5 (correctness/major UX).

## Needs Ben
- [ ] **Look at the live app on a real phone (375px).** Nothing from Dec 2026 has been seen rendered: age gate, streak nudge card, calm mode, reminder time row, warm-up row, muscle group bars, body-map tier hatching, sticky Save in quick log, Cardio elevation field, Chess/DiscGolf/Volleyball configs, Records/lifting page, Settings cards, Basketball box score, Golf scorecard.
- [ ] **Pick designs for two small items** (on the design canvas "Still to decide"): rep-bracket chips (chip row vs three stat tiles) and the sticky Log button (full-width bar vs bar with "+15 XP" preview).
- [ ] **Confirm the next hourly `send-notifications` run after v12** returns 200 (v11 hourly runs already did).

## Open by design
- [ ] **Golf scorecards and Basketball box scores stay bespoke pages.** `Golf.tsx` needs an "N sub-scores per entry" concept and course autocomplete; `Basketball.tsx` has multi-metric shooting stats and a coaching card. Not worth forcing into `GameLogPage`.

## Notes
- The SQL copy of the XP math (`get_xp_aggregates`) cannot be value-tested in CI; TS, the edge function and the extension are (`xpFormulaParity.test.ts`). Spot-check the live RPC after any SQL change.
- Quest progress queries return 0 on error by design (a failed query can never fake a completion).
