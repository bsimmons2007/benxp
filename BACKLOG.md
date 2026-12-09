# YouXP: Open Work

Everything shipped has been cleared from this list (see git history). Effort: S (<1hr), M (1 session), L (multi-session). Impact: 1 (cosmetic) to 5 (correctness/major UX).

## Needs Ben
- [ ] **Look at the live app on a real phone (375px).** Nothing from Dec 2026 has been seen rendered: age gate, streak nudge card, calm mode, reminder time row, warm-up row, muscle group bars, body-map tier hatching, sticky Save in quick log, Cardio elevation field, Chess/DiscGolf/Volleyball configs, Records/lifting page, Settings cards, Basketball box score, Golf scorecard.
- [ ] **Pick designs for two small items** (on the design canvas "Still to decide"): rep-bracket chips (chip row vs three stat tiles) and the sticky Log button (full-width bar vs bar with "+15 XP" preview).
- [ ] **Check the next hourly run of `send-notifications` v11** (worker pool over subscriptions, deployed Dec 8, not run in a Deno test).

## Open by design
- [ ] **Golf scorecards and Basketball box scores stay bespoke pages.** `Golf.tsx` needs an "N sub-scores per entry" concept and course autocomplete; `Basketball.tsx` has multi-metric shooting stats and a coaching card. Not worth forcing into `GameLogPage`.

## Small leftovers (low priority)
- [ ] The SQL copy of the XP math (`get_xp_aggregates`) cannot be value-tested in CI; TS, the edge function and the extension are (`xpFormulaParity.test.ts`). Re-run a spot check against the live RPC after SQL changes.
- [ ] Quest progress queries in `challenges.ts` swallow errors to 0 (a failed query shows 0 progress, never an error). S / Low.

Done Dec 8 (audit notes): Jan 1 season rollover is computed from the current date on every fetch and tested (`xp.test.ts`); the remaining empty catches are storage-quota or offline fallbacks and were left alone.
