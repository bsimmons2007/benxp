# Hevy and Strong vs YouXP: what they have, what we lack, what it is worth

Prepared 2026-12-17 for Ben. Scope: the strength-training / gym-logging side of the three apps (nutrition and the rest of YouXP are compared at the end).

## How this was built, and how far to trust it
- **Hevy:** read directly from hevyapp.com (the 50-page feature list and 14 detail pages), its marketing screenshots, the App Store listing, and the newest 500 App Store reviews. Facts about logging, set types, rest timer, warm-up and plate calculators, RPE, live PRs, stats, exercise detail and settings are first-party. Pricing and the free-tier limits come from the research agent's secondary sources and are marked "reported".
- **Strong:** strong.app, the App Store listing and screenshots, help-center articles (about 25, many dated 2021) and the newest 500 App Store reviews. Visual design is judged from the App Store screenshots (older iPhone-era shots) plus review text; the current 2026 UI was not seen directly.
- **YouXP:** read from the actual code and the live reference tables; each "missing" item was grep-verified.
- Raw material: `hevy-site-notes.md`, `hevy-research.md`, `strong-research.md`, `youxp-lifting-inventory.md`, `app-store-reviews.md` in this folder. Claims in the two `*-research.md` files carry [official]/[user report]/[unverified] tags; where my first-party reading contradicts them, this report follows the first-party reading.
- Not done: no Reddit/YouTube/Google Play (blocked for the agents), no hands-on use of either app.

## 1. The three apps in one paragraph each

**Hevy** (Hevy Studios, Spain): "workout logging, progress tracking, socializing". 18M+ users claimed, 4.92 over 109,682 App Store ratings. Free tier is unlimited workout logging with caps on routines (4), custom exercises (7) and stats history (3 months); Pro (reported $2.99/mo, $23.99/yr, $74.99 lifetime) lifts them and adds the warm-up calculator and the Hevy Trainer program generator. Its identity is a very fast logger wrapped in a social feed, deep stats (sets per muscle, monthly report, year in review) and 400+ animated exercises. Bottom tabs today: Home (feed) / Workout / Coach / Profile.

**Strong** (Strong Fitness, Singapore): "Think less. Lift more." 3M+ users, 4.86 over 108,579 ratings. Free tier is unlimited workouts with 3 templates and no ads; PRO (reported $4.99/mo, $29.99/yr, $99.99 lifetime) unlocks unlimited templates, all charts, 15 body-part measurements, plate and warm-up calculators, custom icons and themes. Its identity is the notebook replacement: no social, no programming, no AI, very fast on phone and Apple Watch. Recent reviews are far more mixed than Hevy's (see section 5).

**YouXP**: a personal life-tracking PWA where everything real earns XP. Lifting is one screen (/lifting): a single "Log Workout" form with 247 exercises mapped to 25 muscles, templates, RPE, timed and bodyweight modes, an estimated-1RM PR system, a body-map Strength Map with 18 rank tiers per muscle and weak-link checks, and a lifting skill tree, quests and about 40 achievements. No paywall, offline-first, installable PWA, plus nutrition, sleep, mood, cardio, 15+ sports and more.

## 2. How each one looks and feels

### Hevy (first-party screenshots)
- **Palette and type:** white surfaces, very light grey section bands, hairline dividers, a single blue accent (links, Finish button, active tab, selected chips, graph lines and muscle highlights). Green only for completed sets and positive deltas, yellow for the W warm-up badge and record bells. Small, dense, rounded geometric sans; numbers are not monospaced. Light mode shown; dark mode exists.
- **Navigation:** bottom bar Home / Workout / Coach / Profile with line icons. Profile is the hub: Dashboard, Statistics, Exercises, Measurements, Calendar.
- **Active workout screen** (the heart of the app): back chevron, "Log Workout", timer icon, blue Finish pill. A stats strip shows Duration (blue), Volume and Sets next to a tiny muscle figure. Each exercise is a card: blue exercise name with a small illustration, a three-dot menu, two chips ("Rest: 1min 30s" and "Note"), the pinned note text, then a table with columns SET / PREVIOUS / KG / REPS / RPE / check. Every set is a row of rounded input boxes; tapping the set number changes its type (W, D, F); the "previous" column shows last time's weight x reps greyed; ticking a set turns the whole row light green with a green check and starts the rest timer; "+ Add Set" is a ghost button. Exercise-level actions (superset, warm-up sets, replace, reorder) live in the three-dot menu.
- **Apple Watch:** exercise name, big KG and REPS steppers with the previous value, a blue check.
- **Feed card:** avatar, name, time ago, title, a stat row (Time, Volume, Records with a yellow bell, Avg bpm), the first three exercises with thumbnails and set counts, "See N more exercises", like / comment / share row; comments sheet has a row of quick emoji reactions.
- **Statistics:** "Last 7 days body graph" (seven day dots, trained muscles lit blue on a front/back figure), then "Advanced statistics" rows: set count per muscle group, muscle distribution (chart and body). Monthly Report: big month title, key number with a green delta, 12-month bar chart with the current month in blue, pill filters (Workouts / Duration / Volume / Sets), 2x2 summary tiles with deltas, full-width blue Share button.
- **Exercise detail:** tabs Summary / History / How to / Leaderboard; metric chips (heaviest weight, 1RM, set volume, session volume, reps); a Records block and Set Records (best weight for each rep count); Strength Level comparison on squat, bench, deadlift.
- **Exercise library:** search box, two filter pills ("All Equipment", "All Muscles"), recents first, each row a line-art thumbnail + name + primary muscle.
- **Feel:** clinical, clean, standard iOS-like. Zero personality; the personality is the social feed.

### Strong (App Store screenshots, 2020-2021 era plus the current site)
- **Palette and type:** light UI, blue for interactive elements, and a distinctive purple/violet used for charts (bars and line points). System iOS typography. The marketing is headline-first with bold sans copy on a dark slate backdrop.
- **Navigation:** reported tabs Profile, History, Workout (Start Workout), Exercises, Measure; the Profile screen is a reorderable dashboard of widgets (Activity bar chart "Workouts per week", per-lift best-set charts, etc.).
- **Workout screen:** a session title ("Monday's Session"), a running timer, free-text workout notes, a green Finish pill, exercise blocks with a table SET / PREVIOUS / weight / reps / check, bottom sheets for tools: Plate Calculator (bar + plates per side as tappable circles), Rest Timer (a large circular dial, 1:44 over the 2:00 target, buttons -10s / +10s / Skip), warm-up calculator.
- **Exercise detail:** a bottom sheet with tabs About / History / Charts / Records (Charts is Pro, shown with a lock) and an animated demonstration plus written instructions.
- **Home-screen widget:** "Workouts per week" purple bar chart with a weekly target.
- **Feel:** a notebook with calculators. Simple, native, utilitarian; reviewers praise "superclean UI". Currently perceived as slow-moving.

### YouXP (from the code)
- Warm "Ledger" paper theme with a coral accent (#e5443f), no dark mode by design, pill buttons, a black hero band, Space Grotesk for headings and JetBrains Mono for every number. 40+ themes. Mobile-first PWA with a bottom nav Home / Train / Life / Stats / You and a floating + that opens a universal quick-log sheet.
- Lifting screen: one Log Workout panel. Exercise search picker, two big numeric boxes for weight and reps with +/-5 and +/-1 chips, a "Same as last" shortcut and a "Log set" button that adds to a local list; nothing saves until the whole workout is submitted, then an XP toast with Undo appears. A localStorage draft allows "Resume", plus "Repeat last workout". History rows (LiftCard) show weight, sets and reps with RPE and rep-bracket tiles.
- The signature visual is the Strength Map: a front/back body diagram of 25 flat colored tiles colored by rank tier (18 tiers) or by recency ("Fresh"), a 0-100 Strength Quotient medal, and six antagonist weak-link checks. Nothing in Hevy or Strong ranks each muscle.
- Feel: more personality than either competitor, gamified, but the logging flow is clumsier in the gym (see gaps).

## 3. Feature-by-feature comparison and score

Scoring: **Benefit** = how much adding it would help YouXP for Ben's own use (1 low, 5 high), weighing how much users of the competitor praise or demand it. **Effort** S < 1 hr, M = 1 session, L = multi-session. **Priority** = my recommended order (higher first), combining benefit, effort and how well it fits the PWA.

### 3a. In-workout logging
| Feature | Hevy | Strong | YouXP today | Benefit | Effort | Notes |
|---|---|---|---|---|---|---|
| Automatic rest timer, per exercise, starts when a set is ticked, notification at zero | Yes (5 s to 5 min, +/-15 s, off per exercise, no start before drop sets) | Yes (default 2:00, full-screen dial, separate warm-up and working times, Live Activity) | **No.** The first-workout guide even says a timer counts rest; none exists (`rest_secs` field is unused) | **5** | M | The single most-used gym tool; both apps' reviewers name it. PWA caveat: timers die when the phone sleeps, so use a Notification + Wake Lock + end timestamp, not setInterval. |
| Per-set set types (Warm-up, Drop, Failure) saved and shown in history; excluded from stats/PRs | Yes (W, D, F badges) | Yes (tags excluded from stats) | Partial: a whole-exercise warm-up/failure flag; not per set, not shown in history | **4** | M | Gets correct volume/PR math and tells the truth in history. |
| Workout session record (title, start/end, duration, total volume, notes) | Yes | Yes (title, timer, notes) | **No.** Only set rows by date, no session entity; XP per row not per workout | **5** | M | Foundation for calendar, monthly report, sharing, and stats. Highest structural gap. |
| Notes: exercise note, workout note, pinned note, link in note | Yes (routine note reused each time, session note, pinned) | Yes (workout, exercise, pinned, formatted) | None for lifting | **4** | S-M | Strong users explicitly request workout-level notes. |
| Previous-session values autofilled/visible while logging | Yes ("anywhere" or "this routine" setting) | Yes (+ Focus Metric per exercise) | Partial: "Same as last" button | 3 | S | We are close; show last session inline per set row. |
| Supersets / circuits (color-coded, smart scrolling) | Yes | Yes | **No** | 3 | M | Rarely mentioned in reviews (2 and 5 of 500). Do after the session model. |
| Plate calculator | Yes (free) | Yes (PRO) | **No** | 3 | S | Cheap, well liked in Strong reviews (55 mentions with warm-up calc). |
| Warm-up set calculator | Yes (Pro) | Yes (PRO) | **No** (we have templates and a warm-up flag) | 3 | S | Pairs with set types. |
| RPE per set (6-10) | Yes (off by default) | Yes (half steps, RIR mapping) | Yes per row (not per set) | 2 | S | Parity once per-set rows exist. |
| Live PR banner while logging | Yes (5 PR types: 1RM, heaviest at reps, set volume, reps, duration) | PR indicators on records | We detect PRs at save (e1RM only) and show milestone overlays | **4** | S-M | We already have the PR engine and a strong XP reward; surfacing it live is the most on-brand upgrade. |
| Multiple PR types (weight at each rep count, set/session volume, reps, time) | Yes | Records per rep count (actual vs predicted) | One: e1RM (Epley). Rep-bracket bests display-only | 3 | M | Fixes "PR" only meaning heavier 1RM. |
| Keep screen awake during workout | Yes (setting) | Yes | **No** | 4 | S | Screen Wake Lock API works in PWAs; 10 lines. |
| Sounds / haptics on set complete and timer end | Yes (configurable) | Yes | Some app sounds | 2 | S | Falls out of the rest timer. |
| Edit exercise order, replace exercise, remove, reorder mid-workout | Yes | Yes | Limited | 3 | S-M | |
| Create a routine from a workout on the fly | Not allowed (user complaint) | Yes (save as template) | Templates exist; no "save this workout as a template" confirmed | 3 | S | Opportunity to beat Hevy here. |
| Heart rate over Bluetooth, Apple Watch / Wear OS app, Live Activity, lock-screen widgets | Yes | Yes (watch, Live Activity since Aug 2026) | **No**; a PWA cannot do these | 1 (not feasible) | n/a | Don't chase. Reviews show watch sync is the #1 source of bugs in both apps. |
| Offline logging | Works offline | Works offline | **Yes** (queue with undo) | have | - | Parity. |

### 3b. Exercise library
| Feature | Hevy | Strong | YouXP | Benefit | Effort |
|---|---|---|---|---|---|
| Size | 400+ | ~200 | 247 | have | - |
| Muscle mapping | primary/secondary muscles, filters by equipment and muscle | categories + muscle groups | all 247 mapped to 25 muscles with activation weights (better granularity) | have | - |
| Demo media | animated line art / video in app | video + written instructions | **none** | 2 | L | Licensing/storage cost is big; link out per exercise as a cheap substitute (S). |
| Custom exercises (equipment, muscle, type) | Yes (7 free, unlimited Pro) | Yes (merge/hide) | **Free-text name only; no muscle mapping so custom lifts don't light the map** | **4** | S-M | Both apps' reviewers say the library gaps are annoying. |
| Search + filter by equipment/muscle | Yes | Yes | Search only | 3 | S | |

### 3c. History, stats and reports
| Feature | Hevy | Strong | YouXP | Benefit | Effort |
|---|---|---|---|---|---|
| Sets (or volume) per muscle group per week/month/year, filterable, with muscle distribution and "last 7 days body graph" | **Yes, a flagship** (274 of 500 reviews mention stats/progress) | Body-part distribution (PRO charts) | **No muscle-volume stats**; we have rank/recency tiles only | **5** | M | Our 25-muscle data model makes this nearly free. Pair with the Strength Map. Directly answers "am I training enough chest?". |
| Calendar / workout-consistency view and streaks | Yes (month/year/multi-year) | Calendar widget + history | Gym streak and recaps; no calendar | **4** | S-M | We have a streak system already; add a heat-calendar of training days. |
| Monthly report and Year in Review, shareable | Yes | Weekly activity widget | Weekly/monthly/yearly recap tabs in Stats; a share card exists | 3 | S-M | Make the lifting report show sets/volume/PRs with deltas vs last month. |
| Per-exercise charts: best weight, 1RM, volume, reps (3 mo / year / all) | Yes | Yes (PRO) | Per-exercise 1RM trend with 30-day compare, weekly volume bar chart, bodyweight chart | 3 | S | Add volume and best-set metrics to the exercise chart. |
| Records per rep count (set records) | Yes | Yes | Display-only brackets | 3 | S | See PR types above. |
| Strength standards ("Strength Level") | squat/bench/deadlift compare | no | **Better: 18 ranks per muscle + Strength Quotient + weak links** | have | - | A genuine edge. |
| Body measurements and progress photos | Weight, waist, more with Pro; photos | 15 body-part measurements (PRO), body fat free | Measurements page (weight, body fat, etc.); no photos | 3 | M | Photos need private storage; M. |
| Volume chart honoring the unit setting | n/a | n/a | Bug: tooltip hard-codes "lbs" | 2 | S | Fix. |

### 3d. Planning
| Feature | Hevy | Strong | YouXP | Benefit | Effort |
|---|---|---|---|---|---|
| Routines in folders, shareable links | Yes (4 free; library of 26 programs) | Templates (3 free), folders | Templates (4 starters, synced prefs); no folders or sharing | 3 | M |
| Program / plan generator | Hevy Trainer (Pro; algorithmic, double progression) | none | none | 3 | L | Ben is a solo lifter; useful later, not first. |
| Progression hints (last time you did X, try Y) | via Trainer | Focus Metric compare | none | 3 | M | A "beat last session" suggestion is cheap and very on-brand with XP/PR. |
| Rep ranges in templates | partial | requested by users | no | 2 | S |

### 3e. Social, data, integrations
| Feature | Hevy | Strong | YouXP | Benefit | Effort |
|---|---|---|---|---|---|
| Social feed, follows, likes, comments, leaderboards, gyms | Yes (forced Discover feed is a top complaint) | None | Public leaderboard only | 2 | L | The app is for one person; Hevy's own reviewers ask to turn it off. Skip. |
| Shareable workout/monthly image cards | Yes | Yes | ShareCard exists | 3 | S | Extend to workouts. |
| Import Strong/Hevy CSV | Strong CSV only, once | no import | **none** | 3 | M | Only valuable if Ben has history there. Ask. |
| CSV export | Yes | Yes | Per-table CSV | have | - | |
| Apple Health, Strava, Garmin, Google Fit | Apple Health, Strava (free); no Garmin | Apple Health, Google Fit, Health Connect | none (PWA limit) | 1 | L / not feasible | |
| Public API / AI connectors | API (Pro), ChatGPT plugin, Claude connector | none | Read-only Claude MCP connector (done) | have | - | Parity with Hevy; ahead of Strong. |
| Siri Shortcuts, widgets | Hevy widgets | Strong widgets, Siri | PWA manifest shortcuts | 1 | n/a |

## 4. What YouXP has that they do not (do not give these up)
- **XP, levels, seasons, quests, boss challenges, achievements and a lifting skill tree.** Neither app has any of it. Hevy reviewers who say "I work best when my workouts are games" show the appetite, though the word "gamification" appears in only about 3% of reviews.
- **Per-muscle ranking and weak-link analysis (Strength Map).** More actionable than Hevy's Strength Level (three lifts) or Strong's charts.
- **Everything else in one app:** nutrition with targets, macros and AI meal estimates (Hevy has none; Strong only tracks calories/weight), sleep, mood, water, cardio, 15+ sports, a daily ring, streak freeze tokens. Reviews mention nutrition in under 2% of reviews for both, so lifters are not asking for it inside a gym log, but nothing else bundles it.
- **No paywall, no ads, no forced permissions, data-loss-safe offline queue with undo, CSV export, installable PWA with push.** Paywall complaints appear in 17-21% of reviews; data loss and sync in up to 22% for Strong.
- **Claude/MCP connector and a rates/XP debugger** (for a developer owner).

## 5. What the reviews say, in short (full numbers in `app-store-reviews.md`)
- Hevy's newest 500 reviews are 92% five-star; Strong's are 48% five-star and 35% one-to-three star, despite near-identical store averages (4.92 vs 4.86). Strong's recent drop is about reliability (Watch sync, lost sets, freezes after updates), the paywall (3 templates, PRO-only calculators), and a dated feel.
- Both are loved for the same reason: **the logging flow is fast and obvious**. Simple/easy/clean appears in 34% (Hevy) and 25% (Strong) of reviews.
- Hevy's only real 1-star wave is its forced health-data permission. Hevy's mid-star notes are caps on routines/custom exercises, a social feed you cannot hide, Watch disconnects, and weak cardio.
- **Takeaway for us:** copy the speed and the stats depth, not the social feed or the permissions. The most defensible niche is "the lifting log that makes you want to open it", which neither competitor owns.

## 6. Recommended build order (highest value first)
| # | Item | Benefit | Effort | Why |
|---|---|---|---|---|
| 1 | **Rest timer** (per exercise, auto-start on set log, Notification + Wake Lock, +/-15 s, sound/haptic) | 5 | M | Most expected gym tool; we currently advertise one that doesn't exist. |
| 2 | **Workout session record** (title, started/ended, duration, total volume, notes, links to its set rows) | 5 | M | Unlocks calendar, monthly report, sharing, per-workout XP and notes. |
| 3 | **Muscle volume stats** (sets per muscle per week/month, distribution, "last 7 days" body view) using the 25-muscle map | 5 | M | Hevy's flagship; cheapest big win given our data model. |
| 4 | **Per-set types** (W/D/F) saved and shown, excluded from PR/volume/skill XP | 4 | M | Fixes data truth (and the skills.ts warm-up bug). |
| 5 | **Live PR banner** + more PR types (best weight per rep count, set volume) | 4 | S-M | Fits XP: PR = 200 XP moment, shown instantly. |
| 6 | **Custom exercises with muscle mapping** | 4 | S-M | Custom lifts should light the map. |
| 7 | **Screen Wake Lock** while a workout is open | 4 | S | 10 lines, big real-world value. |
| 8 | **Notes** (exercise, workout, pinned) | 4 | S-M | |
| 9 | **Training calendar** (heat-calendar + day view) | 4 | S-M | |
| 10 | **Plate calculator + warm-up calculator** | 3 | S | Both PRO-gated in Strong; free here is a selling point. |
| 11 | Supersets, replace/reorder, "save workout as template", progression suggestion | 3 | M each | Later. |
| 12 | Import from Strong/Hevy CSV (only if Ben has history there) | 3 | M | |
| Skip | Native watch/widgets/HR/Health/Strava, social feed, exercise video library | 1-2 | L | Not feasible for a PWA or not wanted by a solo user. |

## 7. Bugs and oddities found in our own lifting code during this audit
These are real and independent of the comparison; they are added to BACKLOG.md.
- The first-workout guide tells users a rest timer counts; none exists.
- XP is per row, not per set: three identical sets logged live collapse into one row and earn 15 XP, three different weights earn 45.
- The volume chart tooltip hard-codes "lbs" and ignores the kg setting.
- Lifting skill XP in `skills.ts` doesn't exclude warm-ups, unlike the main XP.
- The RPE badge in LiftCard uses a hard-coded purple, against the no-hardcoded-colors rule.
- `rest_secs` and `pr_history.notes` exist in the types but nothing uses them.
- The Lifts list only reads the last 200 rows.
- The standard flow ("Log set" collects locally, save-all at the end) means a closed tab before submitting loses work unless the draft resume catches it. Hevy/Strong log each set live on tick.

## 8. Open questions for Ben (affect the order above)
- Do you use Strong or Hevy history that you'd want to import?
- Do you do supersets or circuits often?
- Is the gym log mostly used live in the gym, or entered after the fact? (Decides how much the rest timer and live PR banner are worth.)
- Would you ever want sharing workouts with friends, or is YouXP strictly for you?
