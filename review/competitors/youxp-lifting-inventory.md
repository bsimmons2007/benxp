# YouXP strength / gym logging: code-verified inventory (Dec 17 2026)

Source: repo at C:\Users\benth\Downloads\benxp. All claims come from reading code, migrations and (for exercise counts) a read-only query of the reference tables. No source file was edited. Visual verification of the authenticated UI was not possible; section 7 is derived from JSX/styles only.

---------------------------------------------------------------
## 1. Workout logging flow, step by step

Entry points to lifting: Train hub tile (`/lifting`), QuickLogSheet tile "Lifting" (link-out only, no inline form; `QuickLogSheet.tsx:77`), PWA manifest shortcut "Log Workout" -> `/lifting`, Home stat widgets (Bench/Squat/Deadlift/OHP PR, Strength Score, Sets Logged) link to `/records` or `/lifting`. `/records` redirects to `/lifting`. Page = `src/pages/Records.tsx`.

**Screen layout (phone):** TopBar "Lifting"; optional black "GYM STREAK" banner (current + best days, only if >0); pill tab switcher `Log | Strength Map`; Log tab shows `LogWorkoutPanel` then "Your Lifts - tap to expand" (muscle-group filter chips + one `LiftCard` per exercise ever logged, from the last 200 rows only, `Records.tsx:46`), then two charts (Weekly Volume bars, Bodyweight chart). Desktop (>=1280px) adds `DesktopLift`: Today table (lift / weight / reps x sets / PR), Strength-trend line, "Muscles this week" text list, and an "Add set" button.

**Starting a workout** (`LogWorkoutPanel.tsx`)
1. Big coral pill button "Log Workout" (56px). Beside it, only when applicable: "Resume workout (N)" (a draft saved in localStorage key `youxp-workout-draft`, written on every change while open), "Repeat" (re-loads the last logged workout from `youxp-last-workout`, device-local), "Templates" (if any exist).
2. Templates: stored in the synced pref `workoutTemplates` (legacy localStorage fallback). A brand-new lifter (zero lifts) is seeded once with 4 starter templates: Beginner full body (5 lifts), Push day, Pull day, Leg day (3 sets x 10 reps, no weight). Template = list of exercises with weight/sets/reps/RPE/duration/bodyweight; Load fills the form. Delete via red X (no confirm). "Save as Template" button is inside the open form (name, Enter to save). No template editing, rename, reorder, folders, or "start workout from template with last weights" (templates store the values saved at the time).
3. A first-ever lifter sees `FirstWorkoutGuide` (5 tips). Its step 5 says "The timer in the workout panel counts it for you" about rest, but NO rest timer exists (see section 8); the only timer-like thing is the elapsed "Workout / N min" counter, refreshed every 15 s.
4. Opened form: black rounded "hero" card showing `WORKOUT / {minutes} min`, `{n} sets logged`, the current exercise name in 30px type, and a coral chip like `135 x8, NEW PR` plus `+200 XP` when the last tapped-in set beats the lift's stored best est-1RM.
5. Below: a card with "Workout Date" (date input, default today, can be back-dated) and a stack of `ExerciseRow`s, "+ Add Another Exercise" (dashed), "Save as Template", then Cancel / "Log N Exercises" buttons. Cancel needs two taps when data exists ("Discard workout?", armed 3 s).

**Per-exercise row** (`ExerciseRow.tsx`)
- Header "EXERCISE n", a REPS/TIMED toggle, remove X (when more than one row).
- `ExercisePicker`: search box (substring match, max 12 results), or with empty box a set of muscle-group chips (Arms/Back/Chest/Core/Legs/Shoulders) that list all exercises of that group. Each result shows name, `muscle_group · equipment`, and a "COMPOUND" tag for `primary_compound`. Footer option "+ Use "X" as custom exercise" (shown when query >=2 chars and there are matches). No recents/favorites list, no media.
- Choosing an exercise auto-fills weight/sets/reps from the most recent logged row of that exact lift name (from store rawRows), except bodyweight exercises.
- **Live set mode** (non-timed, non-bodyweight): "Set N" label, two big 72px boxes (weight in lb/kg, reps; 34px mono digits), chip row `-5 / +5` (2.5 steps in kg) `-1 rep / +1 rep` and "Same as last" (last tapped set, else last session's values), a 56px coral "Log set" button. Logged sets list as `Set i   weight x reps` with an X to remove each. Tapping "Log set" does NOT save to the database; it only appends to a local list. Everything is written when the whole workout is submitted.
- Below that a classic grid: Sets, Reps (or Duration for timed, accepts `45` or `1:30`), RPE (1-10, 0.5 steps, optional, tooltip text), Bodyweight field for bodyweight lifts.
- Flags that apply to the WHOLE exercise row, not individual sets: "Warm-up set" checkbox (no XP, never a PR), "Drop set" and "To failure" toggle pills (mutually exclusive with warm-up). Saved as `set_type` ('working' | 'warmup' | 'dropset' | 'failure').
- Special exercise classes (by hard-coded name sets in `workoutSession.ts`): TIMED (Plank, Wall Sit, Dead Hang, Farmer Carry...: 12 names); ASSISTED (Assisted Pull-Up/Chin-Up/Dip: field = assistance, load = bodyweight minus help, floor 10% BW); WEIGHTED (Weighted Pull-Up/Dip/Chin-Up: field = added load, load = BW + added). These look up the user's latest logged bodyweight (fallback 160).

**Save** (`handleSubmit`)
- Live sets are collapsed into one row per distinct weight x reps with `sets = count`. So 3 identical sets = 1 DB row (sets=3). Different weights = separate rows.
- Computes `est_1rm` with Epley (reps capped at 12 in formula). Batch insert to `lifting_log`; then PR check per row sequentially; milestone check for Bench/Squat/Deadlift/PullUps/PushUps families; toast `+N XP · n exercises logged — k PRs!` with **Undo** (deletes the inserted rows and the pr_history rows); level-up / milestone overlay; refreshXP; clears draft; stores "last workout" for Repeat.
- Offline: inserts are queued by the supabase wrapper and replayed later; PR check can compare against local rows offline.

**Notes**: no free-text notes field on a set, exercise, or workout (verified: `lifting_log` columns in `types/index.ts` have no notes; grep of `components/records` finds none). `rest_secs` exists in the TS type but nothing reads or writes it.

**History / viewing** (`LiftCard.tsx`): one collapsible card per exercise (not per workout). Collapsed: icon tile, name, `PR · 225 lb est 1RM` + total volume, right side best est-1RM / best reps / best hold time. Expanded: mini stat tiles (est 1RM of latest set; with RPE a "RPE-adjusted" reference line; rep-bracket bests 1-3 / 4-6 / 7-12 reps), est-1RM trend chart, and "Recent Sets" (last 8 rows: weight, `sets×reps`, RPE badge, PR badge, est 1RM, date, pencil icon). There is no per-workout (session) history view: no "workout on Tuesday = these 6 exercises" screen, no calendar, no workout duration stored, no workout title. Drop-set/failure/warm-up flags are saved but not displayed anywhere in the history.

**Editing / deleting** (`EditLiftModal.tsx`): pencil on a recent set opens a modal to change weight (or assistance), sets, reps only. Cannot change date, exercise, RPE, set type. Save recomputes est_1rm and syncs the pr_history row. Delete uses two-tap confirm and `deleteWithUndo` (also removes its pr_history row; Undo toast re-inserts both). No delete for a whole workout at once other than the 10-30 s Undo on the log toast.

---------------------------------------------------------------
## 2. Exercise library

- Lives in the Supabase `exercises` table (reference data, shared, seeded outside the migrations folder; only phase11/12/13/14 migrations add rows). Live count (queried): **247 exercises**, 25 `muscles`, 743 rows in `exercise_muscle_activations`, every exercise mapped (247/247).
- By group: legs 60, arms 55, back 50, core 30, chest 28, shoulders 24.
- By equipment: barbell 68, bodyweight 57, dumbbell 53, cable 37, machine 28, assisted 3, kettlebell 1.
- By type: isolation 132, compound 76, secondary_compound 21, primary_compound 18.
- Each exercise also has `weight_multiplier` (used in strength scoring) and per-muscle `activation` (0-1) across 25 muscles (3 chest, 3 delts, biceps/triceps/forearms, lats/traps/rhomboids/lower back, upper/lower abs, obliques, glutes, glute med, quads, adductors, hamstrings, 2 calf, tibialis, serratus).
- Custom exercises: the picker permits "Use X as custom exercise", logged under any string. A custom name has no muscle mapping so it counts for XP/volume/PRs but never appears on the body map or rank. There is no custom-exercise creation screen, no equipment/muscle assignment for customs, no edit/hide/archive of library entries, no "merge" of duplicate names.
- Media: none. No images, GIFs, videos, or instructions text on any exercise (grep: no media fields; the picker shows only a generic dumbbell icon).
- Name aliasing: legacy short names (Bench, PullUps, Squat...) and library names (Bench Press, Pull-Up) are merged for PR/milestone/quest logic via `lib/liftNames.ts` (families: Bench, Squat, Deadlift, PullUps, PushUps, OHP).

---------------------------------------------------------------
## 3. PR logic

- Only one PR type exists: **estimated 1RM** (Epley: `weight * (1 + min(reps,12)/30)`, `reps<=1` returns weight). `checkForPR` (xp.ts:862) compares a new row's est_1rm with the best prior est_1rm for the same lift family; strictly greater AND a prior best > 0 = PR. First-ever log of a lift is a baseline, not a PR. Inserts a `pr_history` row (`lift, est_1rm, date`) and sets `lifting_log.is_pr`.
- Warm-ups never PR. Drop sets and to-failure sets can PR (no exclusion).
- Bodyweight (rep-based) and timed lifts: no PR rows; LiftCard shows "Best N reps" / "Best 1m 20s" but these do not create pr_history entries or the 200 XP bonus. (est_1rm is null for timed.)
- Not present: rep-max PRs (best weight at 5 reps etc.) as official records, volume PRs, best-set-volume PR, session-volume PR, PR badges per rep bracket. A **display-only** rep-bracket table (1-3 / 4-6 / 7-12 reps) is shown in the LiftCard (`lib/repBrackets.ts`); it never feeds XP or PRs. RPE-adjusted e1RM is also display-only.
- PR surfaces: toast, "NEW PR" chip during logging, PR badge on set rows, PR Feed (`/pr-feed`, now Progress "PRs" tab; best-lift tiles per lift with delta from previous PR and a Beginner/Intermediate/Elite label for Bench/Squat/Deadlift only; desktop trend chart per lift + feed), weekly/monthly/yearly recaps, Home widgets, push "PR window open: N days since your last PR" (edge function), quests, achievements.
- Strength milestones (`LIFT_MILESTONES`): Bench 95/135/185/225/275/315/365/405, Squat 135-585 (6), Deadlift 225-700 (6), PullUps 1/5/10/15/20/25 reps, PushUps 10/20/50/100 reps -> full-screen `MilestoneOverlay`. Triggered on est 1RM crossing (weight lifts) or reps (bodyweight).

---------------------------------------------------------------
## 4. Stats, charts and visuals

Per-exercise (in the LiftCard): est-1RM area chart with PR reference line and "Compare periods" (last 30d vs prior 30d lines); bodyweight lifts get a best-reps trend; no chart for timed lifts. Rep-bracket tiles. Recent sets list.

Page level (Log tab): **Weekly Volume** bar chart (last 10 weeks, `weight x sets x reps`, average reference line, opacity scaled by height). Note: its tooltip hard-codes "lbs" and does not convert to kg even though the unit setting exists (`VolumeTrendChart.tsx:96`); volume is total only (no per-muscle or per-exercise volume). **Bodyweight** chart (`BodyweightChart.tsx`, from body_measurements).

**Strength Map tab** (`StrengthTab.tsx`, `BodyMap.tsx`, `muscleScore.ts`, `lib/bodyShapes.ts`):
- Flat SVG body, front and back side by side, 25 muscle tiles; two modes: **Rank** (tile colored by tier family: bronze, silver, gold, platinum, diamond, elite, champion, god; unranked = tan) and **Fresh** (recency: accent color fading to tan over 14 days since last trained).
- Tap a tile (or list chip) for a detail panel (bottom sheet on phone, side column on desktop): strength score to 3 decimals, rank badge, progress-to-next-rank bar, "need +x for next rank", contributing exercises with % share, best reps or 1RM, a "stale" tag if every contributing lift is >90 days old, and a "Lift history" link.
- 18 ranked tiers: Bronze I-III, Silver I-III, Gold I-III, Platinum I-III, Diamond I-III, Elite, Champion, God (+ unranked). Score per muscle = sum of `(best_1rm / bodyweight) * weight_multiplier * activation` per exercise, times a session-count confidence (0.55 at 1 session -> 1.0 at 8+), with each additional exercise for that muscle counting half as much as the previous (diminishing returns), and a decay for lifts older than 90 days. Bodyweight exercises are scored on reps (8 reps = 1x BW, cap 3x); timed holds by seconds (60 s = 1x BW, cap 3x). Uses latest logged bodyweight, assumes 160 lb with a nag card if none.
- **Strength Quotient (SQ)** 0-100 medal (size-weighted mean tier / 18); overall physique rank badge; "Strongest 5" and "Needs work 5" lists; "All muscles by group" bars (chest/back/shoulders/arms/core/legs); "gold+ count"; collapsible Rank Tiers legend with score thresholds; **Weak links** card detecting 6 antagonist imbalances (push/pull, quad/hamstring, bi/tri, front/rear delt, lats/chest, posterior/anterior core) when tiers differ by >=3, with dashed outline on the lagging muscle and a tip for glute med, adductors, serratus.
- Strength score is also a Home widget ("Strength Score /100", `useStrengthSnapshot`) and `/strength` standalone route.

Other lifting stats: gym streak (consecutive days with any lifting row; Records banner), unified any-activity streak with freeze tokens, Weekly/Monthly/Yearly recap pages (workout days, sets, new PRs, best lift, lifting XP slice), PR feed, XP history, Wrapped (year in review). Missing: muscle-group set-count-per-week chart, per-muscle volume, workout duration stats, body-part distribution, calendar heatmap of workouts (the Home week dots and streak exist), 1RM calculator tool, exercise-level "history by session" table.

---------------------------------------------------------------
## 5. Data portability, units, offline, notifications, integrations

- **Export**: Settings > Data > "Export all data": CSV per table, one file per table (`youxp_lifting_log.csv`, `youxp_pr_history.csv`, ...), all user tables, via browser downloads (`DataAccountCard.tsx`). Plain JSON.stringify quoting. No JSON export, no Hevy/Strong-format export.
- **Import**: NONE. No CSV or file import anywhere (grep: no importer; the only "csv" hits are the exporter). Cannot bring in Hevy or Strong history.
- **Units**: lb/kg and mi/km, Settings > Units (`UnitsCard`). Everything stored in lb/miles, converted at the screen edge (`lib/units.ts`); changing unit triggers a page reload after a 2 s save. Bodyweight and weight inputs honor it; Weekly Volume tooltip and some stat widgets labels hard-code lbs (volume tooltip confirmed). Measurements are in inches only for body parts (no cm option).
- **Offline**: yes. The supabase client wrapper queues inserts/updates/deletes in localStorage while `navigator.onLine` is false and flushes later; PWA service worker (Workbox, autoUpdate) caches the app. Workout draft also survives reloads (localStorage).
- **Notifications**: web push (needs installed PWA on iOS) with evening nothing-logged reminder, streak-at-risk, quest-expiring, Monday recap, and a "PR window open" nudge keyed to days since last PR. No workout-day reminders by schedule, no rest-timer notification, no "time to train today" per template.
- **Watch / widgets / health platforms**: NONE. No Apple Watch, Wear OS, home-screen widget, Apple Health, Google Fit/Health Connect, Strava, Garmin, Fitbit integration (grep for these strings returns nothing). A PWA manifest has shortcuts (Log Workout, Quick Log, Log Water, Today). A Chrome extension exists but only logs sleep/water/mood and shows the daily ring (no lifting).
- **Other**: Claude connector (read-only MCP server, `get_log` on lifting_log) lets an AI read the data; share card (ShareCard.tsx, image export) and public profile/leaderboard exist; haptics toggle ("Vibrate on log").

---------------------------------------------------------------
## 6. Gamification tied to lifting

XP rates (`XP_RATES`, `xp.ts`; edge function and extension copies guarded by drift tests): **15 XP per logged row** (not per set: a row with sets=3 earns 15; code comment: "XP engine awards per logged entry (row), not per the sets column"; so identical sets logged live collapse into one row = 15 XP while three different weights = 45), **60 XP per distinct workout day**, **200 XP per new PR** (pr_history row). Warm-up rows are excluded from set XP and workout-day XP (client and `get_xp_aggregates` patched in phase24). XP is recomputed from raw data, so rate changes are retroactive.

Levels: lifetime level via capped sqrt curve (30 levels sqrt then flat 8,550 XP/level; titles every 5 levels Newcomer ... Godlike at 100), plus seasonal level resetting Jan 1.

Skill tree: "Lifting" skill = `floor(sqrt(xp/50))` where lifting XP = 15 x rows + 60 x days (note `skills.ts:96` does not exclude warm-ups, so it can disagree slightly with total XP); titles Beginner...Godlike. Shown on Profile.

Achievements (100+ total, lifting-category ones): sets (1/50/250/500/1000/2000), workout days (10/30/50/100/200/365), lifting streaks (7/14/30/60), PR counts (1/10/25/50), total volume (10k to 1M lb), powerlifting total (1000/1500/2000), bench/squat/deadlift/OHP weight ladders, pull-up/push-up rep ladders; some secret.

Quests (`challengeTemplates.ts`): weekly (gym N days, train N days, log N sets, crush N sets, any PR, N different exercises, bench session, squat session) and monthly (N days, N sets, 1 PR, 2 PRs) with targets scaled from the user's own average; Boss quests each Jan 1: bench/squat/deadlift targets = best PR x 1.1. Reroll 3/cycle/tier.

Rank system (section 4) is the lifting-specific "game layer": per-muscle ranks, SQ, weak links.

---------------------------------------------------------------
## 7. How it looks (from the JSX and styles)

- **Brand**: "Ledger" redesign, default theme **Coral** (accent #e5443f, paper background #f3efe6, card #fffdf8, ink #1c1b19), 40+ themes, light default (dark mode exists via `data-mode="dark"` but owner dislikes it). Fonts: Space Grotesk for headings/body, JetBrains Mono for numbers, labels and stats (all numeric stats use `font-mono`). Pills (radius 26-28px) for primary buttons, 18-32px radii on cards/heroes, thick 1.5-2px ink borders on inputs/chips, flat (no gradients, minimal shadows). Icons: lucide via wrappers.
- **Navigation**: bottom nav v2 = Home / Train / Life / Stats / You; Train hub is a grid of colored tiles (Lifting "Sets, PRs & body map" with bench PR value, Cardio, Skate, Strength). Floating coral "+" opens QuickLogSheet. Desktop has a left rail and 3-column boards.
- **Lifting page**: top "hero" black band with rounded bottom corners (gym streak, 42px mono number) when streak > 0; pill tab control; list of expandable lift cards (38px icon tile, bold name, 11px muted subline, 17px coral PR number on the right, chevron; open state adds a 3px coral left stripe).
- **Set row (logging)**: a bordered 72px-tall box pair, each with a 34px bold mono number right-aligned and a small mono unit label; chips below; one 56px coral "Log set" pill; logged sets listed in a rounded card as `Set 1   135 x 8` with a 44px X. **Set row (history)**: zebra rows, `225` bold + `3×5` + purple RPE badge + coral PR badge, right side `{est}1RM  date  pencil`.
- **Workout hero**: black card, mono uppercase "WORKOUT / 23 MIN", exercise name at 30px, coral chip `135 x8, NEW PR`.
- **Body map**: two flat tan/colored silhouettes with 2.2px card-colored gaps between muscle tiles, selected tile gets a 3px ink outline, imbalanced tiles a dashed coral outline, legend of eight tier swatches. Medal for SQ (100px disc with ring and ribbon).
- Not present visually: no exercise thumbnails or animations, no progress photos, no workout timer bar docked while navigating, no per-set checkboxes/completion states, no in-workout rest countdown.
- Known inconsistencies spotted: LiftCard RPE badge uses hard-coded purple (#9B72CF) against the no-hardcoded-color rule; `RANKS` uses text "icons" like "Rk", "Br"; legacy `✕`/`↺` glyphs in the log panel; the FirstWorkoutGuide copy mentions a rest timer that does not exist.

---------------------------------------------------------------
## 8. Things that do NOT exist (each verified by grep over src/, supabase/, extension/, public/)

| Feature | Result |
|---|---|
| Supersets / circuits / exercise grouping | `superset` returns zero hits. Not present. |
| Rest timer (countdown, auto-start, notification) | Not present. Only `rest_secs` in a TS type, unused. FirstWorkoutGuide wrongly promises one. |
| Plate calculator / barbell loading | Not present (only milestone text like "one plate per side"). |
| Per-set notes, workout notes, exercise notes | Not present in UI or schema. |
| Per-set set-type (warm-up/drop/failure per set) | Flags are per exercise row, not per set; not shown in history. |
| Per-set RPE | RPE is one value per exercise row. |
| Per-set checkmark / complete state, ghost "previous" column per set | Not present; there is a "Same as last" chip and auto-fill of the last session's weight/sets/reps. |
| Previous-workout comparison inline (last time: 135x8) per set row | Only a single prefilled value + chip; no per-set previous list. |
| Workout session entity (title, start/end, duration, volume total, notes, photos) | Not present; data is flat per-exercise rows by date. Elapsed minutes shown only while the form is open and not saved. |
| Routines/programs, folders, scheduling, program progression, auto-progression | Not present; only flat saved templates. |
| Custom exercise creation with muscle/equipment | Not present (free-text name only; no mapping). |
| Exercise media (images/GIF/video), instructions | Not present. |
| Exercise detail page (history, records, charts per exercise) | Closest is the expandable LiftCard; no standalone page. |
| Records for rep maxes, volume, session volume | Only est-1RM PRs; rep-bracket bests are display-only. |
| 1RM calculator tool, percentage chart | Not present (e1RM computed internally only). |
| Body-part/muscle volume stats, set-per-muscle-per-week | Not present (the map shows rank and recency, not volume). |
| Calendar view / workout heatmap | Not present for lifting (Home week dots only). |
| Social: follow feed of workouts, likes, comments, share a workout | A public profile + leaderboard + follows + block exist (`user_follows`, `public_profiles`) but no workout feed or sharing of a specific workout; ShareCard exports an image of stats. |
| Import (Hevy/Strong/CSV) | Not present. |
| Export JSON or per-app format | CSV only. |
| Apple Health / Google Fit / Strava / Garmin / Apple Watch / Wear OS / native widgets / Live Activity | Not present. |
| Native iOS/Android apps | PWA only. |
| Progress photos | Not present (grep `photo|progress.?pic` = none). |
| Body measurements | Present (`Measurements.tsx`: weight, body fat, 12 tape measurements in inches, charts), but no photos. |
| Audio/voice, keyboard-free steppers, lock-screen controls | Haptic buzz on log only. |
| Subscription/paywall | Not applicable (free personal app). |
| Cardio inside the workout | Cardio is a separate page/table (`cardio_sessions`), not part of a workout session. |
| Warm-up set calculator | Not present (warm-up is just a checkbox). |
| Equipment filter / favorite exercises / recently used exercises in picker | Not present. |
| Multiple weight units per exercise, bar weight settings | Not present (global lb/kg only). |
| Editing date/RPE/exercise of a logged set | Not present (only weight/assist/sets/reps). |

---------------------------------------------------------------
## 9. Key files

- Pages: `src/pages/Records.tsx`, `Strength.tsx`, `PRFeed.tsx`, `Measurements.tsx`, `Weekly/Monthly/Yearly.tsx`, `GroupHub.tsx`
- Logging: `src/components/records/{LogWorkoutPanel,ExerciseRow,ExercisePicker,LiftCard,EditLiftModal,workoutSession,FirstWorkoutGuide,DesktopLift}.tsx|ts`
- Scoring/visuals: `src/components/{StrengthTab,BodyMap}.tsx`, `src/lib/{muscleScore,strengthData,bodyShapes,repBrackets,liftNames,units}.ts`, `src/components/charts/{LiftTrendChart,VolumeTrendChart,BodyweightChart}.tsx`
- XP/PR: `src/lib/xp.ts` (XP_RATES, epleyEst1RM, LIFT_MILESTONES, checkForPR), `src/lib/skills.ts`, `src/hooks/useAchievements.ts`, `src/lib/challengeTemplates.ts`
- Schema: `migrations/phase11-assisted-pullup.sql` (assist_lbs), `phase23-set-type.sql` (set_type), `phase24-warmup-no-xp.sql`, `phase12/13/14` (exercise seeds and activations); base table definitions are not in the repo (README-baseline.md). `lifting_log` columns per `types/index.ts`: id, created_at, date, bodyweight, lift, weight, assist_lbs, sets, reps, volume, est_1rm, is_pr, rpe, rest_secs (unused), duration_secs, plus set_type; `pr_history`: id, created_at, date, lift, est_1rm, notes (unused).
