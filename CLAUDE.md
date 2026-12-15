# YouXP — Full Project Reference

## What it is
A personal life-tracking PWA for one user (Ben). Everything real-life earns XP — gym sets, miles run, books finished, games won, hours slept. XP accumulates into a lifetime level + title, plus a seasonal level that resets Jan 1. Built mobile-first, deployed on Vercel, works offline as a PWA, sends web-push notifications.

---

## Stack
| Layer | Tech |
|---|---|
| UI | React 19 + TypeScript + Vite (code-split lazy routes) |
| Styling | Tailwind CSS v4 + inline styles for dynamic/themed values |
| Data | Supabase (auth + PostgreSQL + Edge Functions) |
| State | Zustand (`useStore.ts`, `useNavStore.ts`) |
| Charts | Recharts |
| Forms | react-hook-form |
| Routing | react-router-dom v7 |
| Icons | lucide-react 1.16.0 (via `ui/Icon.tsx` wrappers only) |
| Animation | animejs (`lib/animations.ts`) |
| PWA | vite-plugin-pwa (generateSW, autoUpdate SW) + `public/push-sw.js` for push |
| Errors | Sentry (behind `VITE_SENTRY_DSN`) |
| Hosting | Vercel (auto-deploys `main`) |

**Fonts**: Space Grotesk (display/headings) + JetBrains Mono (stats, numbers, labels) — loaded via Google Fonts in `index.html`

**Env vars** (`.env.local` + Vercel): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY` (push; UI hides without it), `VITE_SENTRY_DSN` (optional)

**GitHub**: https://github.com/bsimmons2007/benxp

---

## Deploy workflow
Push directly to `main` — no branches, no PRs. Vercel auto-deploys on every push. Solo personal app.

```bash
git add <files>
git commit -m "..."
git pull --rebase origin main   # only if remote has commits you don't have locally
git push origin main
```

Always run `npm run typecheck` before pushing (bare `tsc --noEmit` from root checks nothing — solution tsconfig).

**Database changes** ship as SQL files in `migrations/` that Ben pastes into the Supabase SQL Editor (Supabase MCP connector exists but must be authorized via /mcp each time; SQL files remain the default). One-time infra setup steps live in `DEPLOY.md`. All client code must degrade gracefully when a migration hasn't run yet (feature-detect missing table/function → silent fallback).

---

## Session practices (read this — it saves a lot of rediscovery)

- **You cannot log into Ben's account.** The browser preview only reaches `/login`. Verify changes with `npm run typecheck` + `npm run build`, targeted greps, and construction; ask Ben to eyeball authed UI after deploy. Never claim you visually verified an authenticated page.
- **Before pushing a follow-up commit**, confirm the previous Vercel build landed: pick a hashed chunk name from that build's output and check
  `(Invoke-WebRequest -Uri "https://you-xp.com/sw.js" -UseBasicParsing).Content -match "<ChunkName->"`.
  If a Vercel build fails: stop, ask Ben to paste the error — don't self-diagnose blind.
- **Mobile-first**: audit new UI at 375px. `html/body` have `overflow-x: clip` (a too-wide component clips instead of side-scrolling — so overflow bugs hide; check widths deliberately). Bottom nav = Home + first 4 visible sections + More (`CORE_TABS` in BottomNav.tsx).
- **BACKLOG.md is the canonical future-work list.** Add newly discovered issues there (with file refs, Effort/Impact); check items off when fixed. Don't keep parallel lists.
- **Subagents are rarely token-optimal here** — they start cold and re-read the codebase. Work inline unless tasks are truly parallel and independent.
- **PowerShell quirks**: `npx` isn't on PATH (use `npm run …` or the Bash tool). Git commit messages via here-string must not contain double quotes (breaks native arg passing) — and the closing `'@` must be at column 0.
- **The service worker is autoUpdate** (`skipWaiting`+`clientsClaim`). Deploys reach installed PWAs on next open; `main.tsx` reloads on `vite:preloadError` for stale lazy chunks. Never switch back to `registerType: 'prompt'` without building the prompt UI (`useRegisterSW`) — that combination strands users on stale builds (caused a broken-login incident, July 2026).
- **New-user lens**: since the multi-user pivot (July 2026), evaluate every change for a zero-data account, not just Ben's. First-run flow: OnboardingPicker (zero XP only) → TutorialOverlay.

---

## Repository layout
```
migrations/                  # SQL files for Supabase SQL Editor (numbered by phase)
DEPLOY.md                    # One-time setup: migrations, VAPID keys, edge function, cron
supabase/functions/
└── send-notifications/      # Scheduled push sender (Deno, deployed via dashboard)
public/
├── manifest.webmanifest     # PWA manifest incl. shortcuts (Quick Log, Water, Workout, Today)
└── push-sw.js               # push + notificationclick handlers (importScripts'd into Workbox SW)
src/
├── App.tsx                  # Router, auth guard, OnboardingPicker → TutorialOverlay ordering,
│                            #   LevelUpOverlay, QuickLogHost (?quicklog=<id|open> deep-link),
│                            #   auto-subscribe push on load
├── index.css                # All CSS variables, keyframes, utility classes, :focus-visible
├── main.tsx                 # seedPrefsFromLegacy() before first paint, then hydratePrefs()
├── components/
│   ├── GameLogPage.tsx      # Config-driven W/L sport page (see "GameLogPage" section)
│   ├── QuickLogSheet.tsx    # Universal quick-log bottom sheet (TopBar + button)
│   ├── DailyRing.tsx        # Home: daily ring (sleep/water/move) with 1-tap inline logging + ring streak
│   ├── TodayCard.tsx        # Home: 'Also today' extras (mood/meals)
│   ├── stats/               # statWidgets.tsx (STAT_DEFS, StatWidget, makeCardProps) shared by Home + StatsOverview
│   ├── OnboardingPicker.tsx # First-run interest picker (new accounts, before tutorial) —
│   │                        #   seeds section order/hidden + homeStatPicks
│   ├── OnThisDayCard.tsx    # Home: events exactly 1/2/3 years ago (renders nothing if none)
│   ├── BodyMap.tsx          # SVG muscle diagram — colored by rank/recency
│   ├── StrengthTab.tsx      # Lifting log UI (sets table, PRs, trends)
│   ├── ErrorBoundary.tsx
│   ├── brand/Wordmark.tsx
│   ├── settings/PushNotificationsSection.tsx  # hidden unless pushSupported+pushConfigured
│   ├── layout/              # TopBar (opens QuickLogSheet), BottomNav, SideNav, PageWrapper
│   ├── ui/
│   │   ├── Icon.tsx         # lucide-react wrappers via adapt() shim — ALL icons come from here
│   │   ├── EditModal.tsx    # Two-tap delete confirm (armed 3s), --overlay scrim
│   │   ├── Toast.tsx        # Drain bar + optional Undo action (deletes inserted row)
│   │   ├── HistoryControls.tsx  # Shared search + 30d/90d/Year/All range hook+UI
│   │   ├── ErrorState.tsx   # EmptyState-shaped error card with Retry
│   │   ├── FreezeTokens.tsx # Snowflake + token count next to Home streak
│   │   ├── EmptyState.tsx / Badge / Button / Card / Input (auto inputMode) / ProgressBar
│   │   ├── Skeleton / SkillCard / StatCard / StreakFire / XPCoins / MoodFace / Confetti
│   │   └── LevelUpOverlay / MilestoneOverlay / BossConqueredOverlay / TutorialOverlay
│   └── charts/              # BodyweightChart, LiftTrendChart, VolumeTrendChart
├── hooks/
│   ├── useXP.ts             # store init(); totalXP/seasonXP/level/progress
│   ├── useStats.ts          # Reads stats from the store — no fetching
│   ├── useStreak.ts         # Pure useMemo over rawRows; freeze-token-aware streak walk,
│   │                        #   returns freezeTokens + tokenSaving
│   ├── useAchievements.ts   # 100+ badges — pure useMemo over rawRows
│   ├── useSkills.ts         # 7 skill trees — pure useMemo over rawRows
│   ├── useWellnessScore.ts  # 0–100 composite (still does its own small fetch)
│   └── useAuth / useCountUp / usePageTitle / usePullToRefresh / useUserName
├── lib/
│   ├── xp.ts                # XP_RATES, level math (capped curve), season level, aggregates,
│   │                        #   fetchXPAndStats(), milestones, PR detection — see XP section
│   ├── prefs.ts             # Cross-device prefs: getPref/setPref over JSONB doc — see Prefs
│   ├── push.ts              # Web-push client plumbing — see Push section
│   ├── streakTokens.ts      # Freeze token earn/spend math — see Streak tokens
│   ├── lastUsed.ts          # getLastUsed/setLastUsed form defaults (youxp-lastused-*)
│   ├── challenges.ts        # Quest sync; rerolls + seen templates via prefs (synced)
│   ├── challengeTemplates.ts# Quest template defs — scaleTarget(), xpForTarget(), PROGRESS_FNS
│   ├── sections.ts          # SectionKey defs + order/hide (synced via prefs; first 4 visible
│   │                        #   = bottom-nav core tabs; drives QuickLogSheet)
│   ├── theme.ts             # 40+ themes; auto-switch by hour; persisted via prefs (synced)
│   ├── notifications.ts     # In-app daily reminder + streak-break warning (token-aware)
│   ├── offlineQueue.ts      # Queues writes made offline
│   ├── publicProfile.ts     # Auto-sync leaderboard XP after refreshXP (public profiles only)
│   ├── animations.ts / sounds.ts / muscleScore.ts / skills.ts / tutorial.ts / utils.ts
│   ├── audit.ts / sentry.ts / validation.ts / changelog.ts / strengthData.ts
│   └── supabase.ts          # Supabase client
├── pages/                   # All lazy-loaded in App.tsx
│   ├── Home.tsx             # XP hero (level ring, season line, progress), week dots +
│   │                        #   FreezeTokens, TodayCard, QuestCard (claimable banner OR
│   │                        #   nearest-to-done quest — single fetch), OnThisDayCard,
│   │                        #   WellnessWidget, stat widgets, activity feed
│   ├── Records.tsx          # Lifting log — route /lifting (/records redirects)
│   ├── Progress.tsx         # /progress — Week/Month/Year/History/PRs tabs (?tab= deep link;
│   │                        #   /weekly /monthly /yearly /xp-history /pr-feed redirect here)
│   ├── Weekly / Monthly / Yearly / XPHistory / PRFeed  # export *Content components
│   │                        #   rendered as Progress tabs (no page shells of their own)
│   ├── Pickleball / Pool / Spikeball / TableTennis  # thin configs over GameLogPage
│   ├── Basketball / Chess / Golf / DiscGolf / Volleyball  # bespoke (box scores, ELO,
│   │                        #   scorecards, dual formats) but share all conventions
│   ├── Cardio / Sleep / Books / Water / Mood / Skate / Hiking / Fortnite / Measurements
│   ├── Challenges.tsx       # /challenges (/quests redirects) — quests + tutorial mode
│   ├── Goals / Hobbies / Profile / Leaderboard (public_profiles) / More / Strength
│   ├── Settings.tsx         # Theme grid, sections, PushNotificationsSection, XP rates,
│   │                        #   privacy, CSV export (all tables), account deletion
│   ├── DevSettings.tsx      # /dev — XP engine debugger, PIN 1337
│   ├── Login / ResetPassword / AuthCallback / Terms / Privacy / NotFound
├── store/
│   ├── useStore.ts          # XP/seasonXP/level/stats/rawRows/activity, levelUpPending,
│   │                        #   stale-while-revalidate cache (youxp-xp-cache-v3)
│   └── useNavStore.ts       # Sidebar + quickLogOpen/quickLogTarget state
└── types/index.ts           # All Supabase row types — check here before adding interfaces
```

---

## XP & Leveling (`src/lib/xp.ts`)

### XP Rates (`XP_RATES`) — key values (full list in `xp.ts`)
| Activity | XP |
|---|---|
| Gym set | 15 |
| Workout day bonus | 60 |
| New PR | 200 |
| Skate mile | 12 |
| Book finished | 250 |
| Fortnite win / blitz win / kill | 100 / 30 / 3 |
| Sleep log | 20 |
| Sleep quality bonus (≥7h) | 35 |
| Cardio per mile (run/bike/swim/walk) | 15 / 6 / 25 / 4 |
| Mood log | 15 |
| Water goal reached (64oz) | 50 |
| Quest completed | varies (stored in DB) |

Plus per-sport rates (basketball, pickleball, golf, disc golf, hiking, table tennis, chess, volleyball, spikeball, pool) — see `XP_RATES`.

### Level formula — capped curve
```ts
// sqrt curve through level 30, flat cost per level after (continuous):
// LEVEL_CAP = 30, CAP_XP = 126,150, FLAT_STEP = 8,550
xpForLevel(L)  = L <= 30 ? (L-1)² * 150 : CAP_XP + (L-30) * 8550
calculateLevel = inverse of the above
```
Always go through `calculateLevel` / `xpForLevel` / `levelProgress` — never inline sqrt math.

### Seasonal level
`seasonLevel(seasonXP) = floor(sqrt(seasonXP / 100))` — XP since Jan 1, resets naturally by date. Shown on Home hero + Profile. Exposed as `seasonXP` via the store/`useXP`.

### Level titles (every 5 levels)
1 Newcomer → 5 Rookie → 10 Contender → 15 Grinder → 20 Athlete → … → 100 Godlike. Full list in `LEVEL_TITLES`.

### How XP is computed — recompute-from-source (retroactive by design)
XP is always re-derived from raw activity data × `XP_RATES`, so changing a rate retroactively rewrites history/level everywhere (XPHistory included). `fetchXPAndStats()`:
1. Calls the `get_xp_aggregates(uid)` Postgres RPC (server-side counts/sums, incl. `_season` variants) and computes XP client-side via `xpFromAggregates()` — rates stay in TS.
2. **Fallback**: if the RPC is missing (migration not run), computes identical numbers from full rows via `aggregatesFromRawRows()`.
3. Also returns `rawRows` (slim column sets) for streaks/achievements/trends/activity feed.

Returns `{ totalXP, seasonXP, stats, rawRows }`. Cache key `youxp-xp-cache-v3`.

### Strength milestones
`LIFT_MILESTONES` — lift thresholds (135/225/315 bench etc.) → `MilestoneOverlay`. `checkForPR()` handles PR detection.

---

## GameLogPage (`src/components/GameLogPage.tsx`)
Config-driven page for win/loss sports. A sport page is just a `GameLogConfig<Row>`: table name, title, backTo, select/text/toggle fields (essential vs optional), stat cards (`StatDef`), monthly W/L chart, XP rate keys, toast copy. Provides for free: required Win/Loss segmented pick (no default, submit disabled until chosen), two-tier form ("Add details…"), last-used select defaults, undo toast, search + date-range filters (HistoryControls), load-more (10 + 20/tap), monthly chart placeholder (<2 months), edit modal, ErrorState, EmptyState.

**Current consumers**: Pickleball, Pool, Spikeball, TableTennis, Chess (`ratingField`), DiscGolf (`resultMode: 'vs-par'`), Volleyball (`variants`). Basketball (box score) and Golf (per-hole scorecards) stay bespoke but follow the same conventions. **New W/L sport → write a config, not a page.**

---

## Daily ring & navigation (Dec 2026)
- **Ring** (`lib/dailyRing.ts`): segments sleep (any log), water (64oz), mood (from 2026-12-08), move (lift/cardio/skate/hike/sport); a rest day (pref `ringRestDates`, max 2 per Mon-Sun week, enforced in computeRing/extension/edge fn) waives move; `ringSegments` pref can shrink the set. Closed day = +`XP_RATES.ring_day` (40) **only for dates >= `RING_START`** (2026-12-05, so deploy never rewrites past levels). Ring bonus is derived client-side in `fetchXPAndStats` from rawRows (no SQL; the edge function and XPHistory do not include it). Separate "ring streak" — the any-activity streak/freeze tokens are untouched.
- **Nav v2** (pref `navLayout`, default `v2`, toggle in Settings): bottom nav = Home / Train / Life / Stats / You (`lib/navGroups.ts` maps routes to groups; `/train /life /play /you` are hub pages via `pages/GroupHub.tsx`; Play is a sub-hub under Life). Old routes never moved. `classic` restores user-ordered section tabs. Floating `+` (bottom-right, `BottomNav`) opens QuickLogSheet in both layouts.
- **Stats** = `/stats` (alias of `/progress`): "All" tab lists every `STAT_DEFS` widget with a star to pin to Home (max 6, same `homeStatPicks` pref).

- **Fuel segment** (opt-in, 3 meals logged, from `RING_FUEL_START` 2026-12-13): `DEFAULT_RING_SEGMENTS` stays the original four; the extension and edge function ignore `fuel`. **On-target nutrition days** (`nutritionTargetDays`, 30 XP, protein >=90% of target and calories within 85-115%, from 2026-12-13) are derived client-side in `fetchXPAndStats` like the ring bonus, so the edge function, extension and XPHistory do not include them.
- **Micros + search + recipes**: meals have optional `fiber_g/sugar_g/sodium_mg` (`migrations/phase11-meal-micros.sql`; `insertMeals` in `lib/mealQuick.ts` retries without them if the columns are missing). Find food merges USDA FoodData Central (edge fn `food-search`, optional `FDC_API_KEY`, else DEMO_KEY) with Open Food Facts. Quick add has an 'Add to recipe' tray (servings stepper; saved recipes live in saved meals with `items`).
- **Nutrition quick add** (`components/nutrition/QuickFood.tsx`): Describe it (edge fn `estimate-meal`, needs `ANTHROPIC_API_KEY` secret; 503 = not configured, UI falls back), Find food / barcode via Open Food Facts (`lib/foodLookup.ts`, allowed in CSP `connect-src`; camera allowed in Permissions-Policy), usuals + same-as-yesterday (`lib/mealQuick.ts`).

## Chrome extension (`extension/`)
Plain-JS MV3 extension (no bundler): toolbar badge shows today's ring (`2/3` / `OK`) refreshed every 15 min; popup has 1-click sleep/water/mood logging with undo and the ring + ring streak. Signs in with its own email+password session (not the web app's, to avoid refresh-token rotation clashes) and talks to Supabase REST directly under RLS. `lib.js` re-implements the ring math from `src/lib/dailyRing.ts` — keep in sync. `npm run extension` generates `extension/config.js` (gitignored) from `.env.local` and copies the icon; then Load unpacked at chrome://extensions.

## Offline & hooks (Dec 2026)
- `src/lib/supabase.ts` wraps `.insert/.update/.delete` and `auth.getUser()`: while `navigator.onLine` is false, writes are queued in localStorage (`offlineStore.ts`, flushed by `offlineQueue.ts`) and resolve as success with a synthetic `offline-` id; edits/deletes of rows made offline fold into the queued insert.
- `migrations/phase9-cron-secret.sql`: push cron authenticates with a random secret in `public.cron_auth` (not the service role key). Function `send-notifications` accepts it.
- Settings is composed from `src/components/settings/*Card.tsx`; Records from `src/components/records/*`; non-default theme palettes live in `themePalettes.ts` (dynamic import, boot applies cached `youxp-theme-vars`).
- Data hooks: `useXPHistory`, `useProfileData`, `useGoals` in `src/hooks/`.
- Drift tests in `src/lib/__tests__/` (`edgeRatesDrift`, `aggregatesDrift`, `extensionXpDrift`, `xpDriftLive`) fail if XP rate/aggregate copies diverge. `xpDriftLive` pins the XPAggregates keys to `xpAggregateKeys.json` (keys the live RPC returns): after a migration that adds an aggregate, update that JSON from `select jsonb_object_keys(public.get_xp_aggregates(<uid>))`.
- `refreshXP(tables?)`: pass the tables you just wrote for a partial refresh (rest of rawRows reused; full refresh every 5 min / 5 partials; `partialRefresh.test.ts`). No hint = full refresh. Name EVERY table the write touched (e.g. lifting_log + pr_history).
- Offline inserts via `supabase.from().insert().select()` return the queued rows (with ids), so forms that read the result keep working; `checkForPR` takes `localRows` to detect PRs offline.

## Claude connector (MCP)
`supabase/functions/youxp-mcp` (JWT off) is a read-only MCP server over HTTP. Auth = personal token `yxp_...` in the URL path (or Bearer); only its SHA-256 is stored in `api_tokens` (`migrations/phase10-api-tokens.sql`). Settings > Claude connector (`ClaudeConnectorCard`) creates/revokes links. Tools: `list_tables`, `overview`, `get_log` (allowlisted activity tables, pinned to the token owner's user_id).

## Quick-log system
- **QuickLogSheet** (bottom sheet off TopBar +): activity tiles from user's active sections (`sections.ts` + rawRows), recency-sorted; inline minimal forms (water +8/+16/+24oz, mood 1–10 row, sleep, cardio, skate/hiking miles, W/L sports); complex pages (Lifting, Books, etc.) link out. Saves insert → XP toast with **Undo** → refreshXP/refreshActivity.
- **Deep links**: `?quicklog=<sectionId|open>` opens the sheet (used by PWA manifest shortcuts). Handled by `QuickLogHost` in App.tsx; param stripped after opening.
- **Undo**: Toast's optional undo callback deletes the inserted row (id from `.insert().select()`) and refreshes. Available until the drain bar empties.

---

## Prefs — cross-device sync (`src/lib/prefs.ts`)
Single JSONB doc per user in `user_preferences`, mirrored in localStorage (`youxp-prefs-cache`) for instant load. `getPref`/`setPref` are synchronous; writes debounce (1.5s) then upsert (last-write-wins). Missing table (migration not run) → localStorage-only, silently. `seedPrefsFromLegacy()` runs once (flag `youxp-prefs-seeded`) migrating old `youxp-*` keys; `hydratePrefs()` merges the server doc on boot (both called in `main.tsx`).

**Synced through prefs**: theme/mode/time-theme, Home stat picks + level style, quest rerolls + seen templates, streak-freeze spent dates, notification settings, section order + hidden sections (legacy `youxp-order`/`youxp-hidden` read as fallback). **Device-local by design**: `youxp-lastused-*` form defaults, tutorial-done, nav hints, XP cache, workout templates.

---

## Streak freeze tokens (`src/lib/streakTokens.ts`, `useStreak.ts`)
- **Earn**: max **1 token per calendar month** — granted if ANY category has logs in ≥3 distinct ISO weeks that month (consistency in five categories still = 1; no stacking). Deterministically recomputed from rawRows history.
- **Spend**: only spent dates are persisted (prefs key `streakFreezeSpent`); balance = earned − spent. `useStreak`'s walk auto-bridges an exactly-one-day gap when balance > 0 and records the spend idempotently.
- **UI**: `FreezeTokens` (snowflake + count) next to the Home streak; `checkStreakBreakWarning` copy is token-aware.

---

## Push notifications
- **Client** (`lib/push.ts`): `subscribeToPush()` (permission → SW subscription → upsert row), `autoSubscribeIfGranted()` (silent re-arm on every app load once permission granted — called from App.tsx), `unsubscribeFromPush()`, settings (4 type toggles all default **on**, quiet hours 22:00–08:00, IANA timezone) in prefs under `notificationSettings`. Whole feature hidden unless `pushSupported() && pushConfigured()` (needs `VITE_VAPID_PUBLIC_KEY` baked into the build — Vercel env + redeploy).
- **SW**: `public/push-sw.js` (push + notificationclick) imported into the Workbox SW via `workbox.importScripts` in `vite.config.ts`.
- **Sender**: `supabase/functions/send-notifications` (Deno + web-push), deployed via dashboard with JWT verification OFF; secrets `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`/`VAPID_SUBJECT`. Triggered hourly by pg_cron + pg_net (`migrations/phase5-cron.sql`); decides per-user local time. Sends: evening nothing-logged reminder + streak-at-risk (19–22 local), quest expiring ≤48h at ≥70% progress, Monday recap (07–10). Dedup via `last_sent` JSONB per type/day; deletes 404/410 subscriptions.
- **iOS**: push requires the PWA installed to the Home Screen.

---

## Skills system (`src/lib/skills.ts`, `useSkills.ts`)
7 independent trees — Lifting, Sports, Reading, Fortnite, Sleep, Cardio, Nutrition — each `level = floor(sqrt(xp / 50))` with its own title progression. `useSkills` derives XP purely from the store's `rawRows` (no queries). Displayed on Profile via `SkillCard`.

## Achievements (`useAchievements.ts`)
100+ badges evaluated client-side from rawRows. Pure useMemo, 5-min TTL cache keyed on `totalXP + revision`. Profile page.

---

## Quests system (`lib/challenges.ts` + `lib/challengeTemplates.ts`)

### Three tiers
| Tier | Reset | Slots | Color |
|---|---|---|---|
| Weekly | Every Monday | 5–10 (scales with active sections) | `var(--accent)` |
| Monthly | 1st of month | 3–6 | violet |
| Boss | Every Jan 1 | 4 fixed | gold |

- `syncUserChallenges` — section detection → per-section stats → round-robin template picks. Templates in `challengeTemplates.ts` (`key`, `section`, `period`, `name(target)`, `scaleTarget`, `xpForTarget`, `progressKey`); `PROGRESS_FNS` maps keys to live queries.
- Seen-template history (30 picks) + **rerolls (3/cycle/tier)** — stored via **prefs** (synced), same key strings as the old localStorage.
- **Boss**: `boss_bench/squat/deadlift/skate`; targets from PR × 1.1 or miles rounded to next 100; completion chains next target; Jan 1 full reset; dedup on every load. `getBossProgress` live from `pr_history`/`skate_sessions`.
- **Tutorial mode**: zero data in all tables → onboarding checklist instead of quests.
- The `challenges` table `notes` column stores the template key — this routes progress queries.

---

## Theme system & design tokens
- **Default: Coral** — accent `#e5443f`, Paper bg `#f3efe6`. 40+ themes in `theme.ts`, auto-switch by hour optional, preference synced via prefs. Light default; dark via `html[data-mode="dark"]`.
- Surface scale `--surface-0..3`; text `--text-primary/secondary/tertiary/disabled` (+ `--text-muted`); borders `--border-subtle/default/strong`; shadows/radius tokens; `--green`, `--red`, `--accent`, `--overlay` (modal scrims), `--chart-alt` (second chart series). Legacy aliases: `--card-bg`, `--base-bg`, `--input-bg`, `--nav-bg`, `--border`, `--border-faint`. Shared medal tiers: `--gold`/`--silver`/`--bronze` (same in both modes).
- **Rule — no hardcoded colors in components** (`#hex`/`rgba(...)`): use CSS vars + `color-mix(in srgb, var(--x) N%, transparent)` for tints. The full sweep was completed July 2026. **Intentional exceptions** (do not "fix"): Login hero gradient, Books `GENRE_COLORS` + `hexContrast()`, Mood's 3 chart series, Hobbies hub per-tile accents, ShareCard (image export), Confetti/MoodFace/BossConquered/Tutorial overlay effects, Fortnite's `RANK_COLORS` rank/placement-tier palette, `index.css`/`theme.ts` themselves.

---

## Supabase

### Activity tables (22)
```
lifting_log, pr_history, skate_sessions, fortnite_games, books, sleep_log,
cardio_sessions, goals, challenges, mood_log, body_measurements, water_log,
basketball_sessions, pickleball_games, golf_rounds, disc_golf_rounds,
hiking_sessions, table_tennis_games, chess_games, volleyball_sessions,
spikeball_games, pool_games
```

### Infra tables
```
user_preferences    — user_id PK, prefs jsonb, updated_at (owner-only RLS)
push_subscriptions  — endpoint unique, p256dh, auth, timezone, last_sent jsonb (owner-only RLS)
user_audit_log, user_privacy_settings, user_follows, user_blocks, public_profiles  — security/social
```

### Functions
- `get_xp_aggregates(uid)` RPC — SECURITY INVOKER, returns JSONB counts/sums (+`_season` variants). Client falls back to full-row math if absent.
- Edge Functions: `send-notifications` (scheduled), `upload-avatar`, `rate-limit-login`, `log-audit-event`.

---

## State architecture
- **`useStore`**: `totalXP`, `seasonXP`, `level`, `stats`, `rawRows`, `activity[]`, `levelUpPending`; `init()` loads cache instantly then revalidates via `fetchXPAndStats()`; `refreshXP`/`refreshActivity` after writes.
- **`useNavStore`**: sidebar + quick-log sheet open/target.
- `useStreak`/`useAchievements`/`useSkills`/trends are pure derivations over `rawRows` — zero extra queries. `useWellnessScore` still fetches its own.

---

## Conventions
- Pages in `src/pages/`, lazy-loaded in App.tsx. Shared UI in `src/components/ui/`.
- New W/L sport = `GameLogConfig`, not a new page implementation.
- Data hooks in `src/hooks/` — avoid new direct Supabase calls in components (legacy pages still do).
- **Inline styles** for themed/dynamic values; **Tailwind** for layout/spacing/responsive.
- All colors via CSS vars (see exceptions above). All icons via `ui/Icon.tsx` — no raw lucide imports, no unicode/emoji glyphs as UI.
- History lists: 10 rows + "Show more" (+20); search/range via `HistoryControls`; failed loads render `ErrorState` (with retry), never a fake empty state.
- Log forms: essentials visible, optionals under "Add details…"; select defaults via `lastUsed.ts`; `Input.tsx` auto-sets `inputMode`; every insert shows an undo toast.
- Synced user state → `prefs.ts` (`getPref`/`setPref`); truly device-local state → localStorage with `youxp-` prefix.
- Check `src/types/index.ts` before adding interfaces. `font-mono` on all numeric stats.
- Real `<button>`/`<input>` for interactive elements; `aria-label` on icon-only buttons (global `:focus-visible` styling exists).
- Charts: use `CHART_TOOLTIP_STYLE` from `lib/utils.ts` for `<Tooltip contentStyle>`; `var(--chart-alt)` for a second series.
- No comments unless the WHY is non-obvious. `data-tutorial="..."` attributes for onboarding spotlight targets.

---

## Tutorial system (`lib/tutorial.ts`, `ui/TutorialOverlay.tsx`)
9-step tour: `id`, `title`, `body`, `tip`, optional `target`/`tooltipPosition`/`navigateTo`. Spotlight cutout, pulse rings, keyboard nav, progress dots. Done flag `youxp-tutorial-done`; reset via Settings → About.

---

## Security (implemented)
- **Login** — generic errors (no enumeration); 5-attempt lockout w/ backoff; 13+ age gate
- **CSP + headers** — `vercel.json`: HSTS 2yr+preload, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy
- **OAuth** — Google + Apple (Supabase PKCE); `/auth/callback`
- **Sentry** — PII stripped; behind `VITE_SENTRY_DSN`
- **Account deletion** — 3-step confirm (type email)
- **Edge Functions** — upload-avatar (magic-byte validation), rate-limit-login, log-audit-event (JWT-verified)
- **Storage** — avatars bucket: public read, auth write, 5MB, JPEG/PNG/WebP
- VAPID private key lives ONLY in edge function secrets — never in `VITE_*` vars or the repo

---

## Mojibake — detection
Files were corrupted by UTF-8 → Windows-1252 re-encoding (fixed May 2026). If new files look garbled:

```python
import os
PATTERNS = {
    b'\xc3\xa2"\xe2\x82\xac':             '─ U+2500',
    b'\xc3\xa2\xe2\x80\xa0\xe2\x80\x99':  '→ U+2192',
    b'\xc3\xa2\xe2\x80\xa0\xe2\x80\x94':  '↗ U+2197',
    b'\xc3\xa2\xe2\x80\xa0\xe2\x80\x98':  '↑ U+2191',
    b'\xc3\xa2\xe2\x80\x94\xe2\x80\xb9':  '○ U+25CB',
    b'\xc3\x82\xc2\xb7':                  '· U+00B7',
    b'\xc3\xa2\xc5\x93\xe2\x80\xa2':      '✕ U+2715',
    b'\xc3\xa2\xc2\xad\xc2\x90':          '⭐ U+2B50',
}
for dirpath, _, files in os.walk('src'):
    for f in files:
        if not f.endswith(('.tsx','.ts','.css')): continue
        c = open(os.path.join(dirpath,f),'rb').read()
        hits = [(lbl,c.count(p)) for p,lbl in PATTERNS.items() if c.count(p)]
        if hits: print(f, hits)
```
Fix with binary replacement — text editors cannot reliably match these sequences. Prevention: write plain ASCII in code; icons come from `ui/Icon.tsx`.

---

## Known issues / future work
- Many legacy pages still call Supabase directly instead of via hooks — works, but contradicts the hooks convention
- Bespoke sport pages (Basketball, Chess, Golf, DiscGolf, Volleyball) could migrate to GameLogPage variants if their special features are ever generalized
- `useWellnessScore` still does its own fetch (could derive from rawRows)
- Main JS chunk is >500 kB minified (pre-existing Vite warning — cosmetic for a solo PWA)
- TypeScript check: `npx` not in PowerShell PATH — use `npm run typecheck` / `npm run build`, or Bash
- Agent worktrees branch from `origin/main`, not local HEAD — push prerequisite commits before spawning parallel agents
