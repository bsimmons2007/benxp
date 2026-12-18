# YouXP: Open Work

Everything shipped has been cleared from this list (see git history). Effort: S (<1hr), M (1 session), L (multi-session). Impact: 1 (cosmetic) to 5 (correctness/major UX).

## Needs Ben
- [ ] **Phone-check the new lifting and nutrition work** (all verified by typecheck, tests and build only): rest timer, wake lock, PR sounds, per-set types, plates and warm-up panel, pinned notes, superset link and reorder, progression hint, custom exercises, Recent workouts, training calendar, Sets per muscle card; on /nutrition: Quick add (describe, find, scan or typed barcode, edit the numbers), Logging for control, Meals ring goal count in Settings, weekly report, how-it-is-calculated, hidden + button.
- [ ] **Look at the live app on a real phone (375px).** Nothing from Dec 2026 has been seen rendered: age gate, streak nudge card, calm mode, reminder time row, warm-up row, muscle group bars, body-map tier hatching, sticky Save in quick log, Cardio elevation field, Chess/DiscGolf/Volleyball configs, Records/lifting page, Settings cards, Basketball box score, Golf scorecard.
- [ ] **Pick designs for two small items** (on the design canvas "Still to decide"): rep-bracket chips (chip row vs three stat tiles) and the sticky Log button (full-width bar vs bar with "+15 XP" preview).

- [ ] Nutrition leftovers that need more than code: (1) `send-notifications` repo copy has the weight/zero-protein fix but the live function is the old one; redeploying means pasting a 38 KB file, so do it from the Supabase dashboard or tell me to push it through the connector. (2) Copy day / Log again still earn meal XP (4/day cap); stopping that needs a marker column plus a change to `get_xp_aggregates` in SQL. (3) Barcode scan on iPhone: no camera scan yet, typing the number works (a JS decoder library would add weight). (4) Past on-target days from before Dec 17 are still scored by current settings; days from now on keep their own targets.

## Blocked on database access
- [ ] Progress photos: code is pushed but `migrations/phase13-progress-photos.sql` is NOT applied (auto mode blocked the Supabase call). Run it, or tell me to retry.

## Notes
- The SQL copy of the XP math (`get_xp_aggregates`) cannot be value-tested in CI; TS, the edge function and the extension are (`xpFormulaParity.test.ts`). Spot-check the live RPC after any SQL change.
