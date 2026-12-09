# YouXP: Open Work

Everything shipped has been cleared from this list (see git history). Effort: S (<1hr), M (1 session), L (multi-session). Impact: 1 (cosmetic) to 5 (correctness/major UX).

## Needs Ben
- [ ] **Look at the live app on a real phone (375px).** Nothing from Dec 2026 has been seen rendered: age gate, streak nudge card, calm mode, reminder time row, warm-up row, muscle group bars, body-map tier hatching, sticky Save in quick log, Cardio elevation field, Chess/DiscGolf/Volleyball configs, Records/lifting page, Settings cards, Basketball box score, Golf scorecard.
- [ ] **Pick designs for two small items** (on the design canvas "Still to decide"): rep-bracket chips (chip row vs three stat tiles) and the sticky Log button (full-width bar vs bar with "+15 XP" preview).
- [ ] **Check the next hourly run of `send-notifications` v11** (worker pool over subscriptions, deployed Dec 8, not run in a Deno test).

## Open by design
- [ ] **Golf scorecards and Basketball box scores stay bespoke pages.** `Golf.tsx` needs an "N sub-scores per entry" concept and course autocomplete; `Basketball.tsx` has multi-metric shooting stats and a coaching card. Not worth forcing into `GameLogPage`.

## Small leftovers (low priority)
- [ ] Warm-up sets still earn XP (card says "no PR"). Making them earn none means changing SQL, `xp.ts`, the edge function and the extension. M / Low.
- [ ] Dropset and failure set types exist in the DB (`lifting_log.set_type`) but nothing writes them. S / Low.
- [ ] Milestone wording uses the e1RM rather than the actual weight lifted. S / Low.
- [ ] `useXP` selectors and lazy-loading the Login/Home extras. S / Low.
- [ ] XP math is still hand-synced across TS, SQL, the edge function and the extension; drift tests guard keys and rates, not values. A single generated rates file would fix it. L / 3.
- [ ] Not audited: season rollover at midnight Jan 1 on a real device; `.catch` swallowing beyond a grep (4 empty catches remain).
