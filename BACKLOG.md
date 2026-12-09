# YouXP — Future Work Backlog

A prioritized, grounded audit of the codebase (July 2026) — every item below traces to something actually read in `src/`, `migrations/`, or `supabase/functions/`.

**Legend** — Effort: **S** (<1hr), **M** (1 session), **L** (multi-session/structural). Impact: **1** (cosmetic) – **5** (correctness/data-integrity/major UX).

---

## Refactors

- [ ] **Golf's per-hole scorecards + course autocomplete are the hardest GameLogPage gap — defer.** `Golf.tsx` (500 lines) needs a "N sub-scores per entry" concept (`holeScores` array persisted via separate `SCORECARDS_KEY`) that doesn't exist in GameLogPage's model at all. Do this only after DiscGolf's vs-par variant lands and proves the pattern. Effort: L, Impact: 2.
- [ ] **Basketball's box-score model stays bespoke — don't force it into GameLogPage.** `Basketball.tsx` (605 lines) has multi-metric shooting stats (FG/3PT/FT%), 3 reused trend charts, auto-coaching "weakest skill" card, and efficiency stats — this is a fundamentally different data shape (many numeric fields, not one score pair) from every other GameLogPage config. Recommend explicitly documenting it as permanently bespoke rather than carrying it on the "could migrate" list. Effort: n/a (decision only), Impact: 1.

## Testing & tooling


---

**Item counts**: Quick wins 8 · Bugs & risks 6 · Refactors 9 · Performance 5 · Features 8 · Design/UX 5 · Data & infra 6 · Testing & tooling 8 — **55 items total**.

## Added Dec 2026 (expert review round: UX friction, a11y, product clarity)

- [ ] **Verify on a real phone** (a 375px harness render was checked for ~35 pages with no overflow; the global spacing fix in 9cb3b48 changed spacing on ~770 utility usages, so eyeball Basketball box score, Golf scorecard, long history lists, and the FAB over right-edge content): 375px layout after the 11px text bump (nav labels, chip rows, Basketball box score), Android back button closing sheets, the new hit-area CSS. Nothing in this round was rendered.
- [ ] **Audit round 2 findings (Dec 2026).** Fixed: history range cutoffs used UTC `toISOString` (off by a day in the evening) in GameLogPage + HistoryControls. Checked OK: modal focus traps/Escape/back-button (`useModal`), reduced-motion CSS, insert buttons all have busy guards. Open: `send-notifications` `overallStreak`/`weeklyXP` use UTC dates, so evening streak checks can be a day off for US timezones (Effort: S, Impact: 2); numeric log inputs (oz, hours, miles) have no upper sanity bounds beyond Sleep's 1.5-18h warning (Effort: S-M, Impact: 2); precache size (2.1MB) not re-measured.
- [ ] **Eyeball after the Dec 6 refactor batch (nothing rendered):** Chess/DiscGolf/Volleyball (now GameLogPage configs: rating hero, par auto-fill, Indoor/Sand tabs, 4 older consumers), Records/lifting page, Settings cards + jump list, theme boot with a non-default theme (first boot after deploy may flash Coral once), XPHistory/Profile/Goals via hooks, extension popup XP block (reload extension), offline logging round-trip. Known: hooks routing covered XPHistory/Profile/Goals only (~50 of ~180 call sites; Hobbies had none). Effort: S, Impact: 4.

## From the Dec 2026 20-agent review (full report: REVIEW-2026-12.md)

Done: paged fetches (fetchAll), canonical lift names, single-rep e1RM + no first-log PR bonus, pending-set fix + workout draft, sign-out cleanup, offline flush lock/idempotent upserts/owner tag, one evening push/day + quieter defaults, privacy policy corrections, toast above sheets, yesterday-sleep date.

Done Dec 8 2026: phase16 applied via the SQL editor; `send-notifications` redeployed (v8). phase17 applied too (90-day audit-log purge cron + leaderboard XP plausibility trigger).

Also done (second pass): inserts queue on network failure (client ids), keyboard-accessible body map with named tiles, 16px phone inputs, hubs honour hidden sections with a Show hidden link, starter freeze token, starter workout templates for brand-new lifters, health-information section in the privacy policy, RPC fallback judged fine now that rows are paged.

Not done yet (Effort/Impact):
- Audit-log 90-day purge (commented out in security-hardening.sql). S/Low

## From the 2026-12-08 20-reviewer pass (security items excluded on purpose)
Shipped: offline queue race/ids/.in/empty-filter/token-expiry, partial-fetch no longer burns tokens (+ backfill refund), edit-lift e1RM + pr_history sync, ring ignores future dates + gentle day, softer push copy + 3/7/14 lapsed taper, meals FK + delete sweep (phase19), push unsubscribe on logout, toast to top, dvh modal, tour a11y + only for zero-XP accounts + lifting step, skip link/focus, Input aria + max=today, sleep/mood chips, heavy-chunk runtime cache, REST-only Supabase cache, Wrapped December-only.
Open (Effort/Impact):
- Set types: warm-up flag shipped (phase23 `lifting_log.set_type`, warm-ups never PR/milestone); dropset/failure types unused so far. Rep-bracket bests and an RPE-adjusted e1RM are shown on the lift card (display only, `lib/repBrackets.ts`; deliberately not used for PRs/XP since RPE is self-reported). Still open: milestone wording from actual weight (S/Low). ~~Delete pr_history by id~~ (done Dec 8: undo deletes by id).
- Quick-log: sticky Save done, Back already closed the sheet; mode picker now above Win/Loss. Body-map hit areas widened; tier numbers in the grouped list serve as the non-color cue (map tiles now also carry tier hatching: denser lines = higher tier, legend matches).
- Endurance: splits and elevation now saved on cardio rows (phase22 applied; form field added). Elevation shows in history; old device-local splits upload to the row on next Cardio visit.
