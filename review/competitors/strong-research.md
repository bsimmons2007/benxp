# Strong (strong.app) - Competitor Research

Researched 2026-12-17 using public sources only. Tags: **[official]** = confirmed from strong.app, Strong help center (help.strongapp.io), or App Store listing; **[user report]** = reviews/third-party reports; **[3rd-party]** = independent or competitor-published article (competitor-authored pages are flagged as biased); **[unverified]** = not confirmed by a source I could read (includes things from general memory).

## Method and gaps

- Fetched strong.app, strong.app/love, the US App Store listing, ~25 help center articles, and several comparison/review pages (SensAI, Jefit, Setgraph, Dr. Muscle, screensdesign teardown, lifting-apps review).
- Could NOT fetch: Reddit (blocked), Hevy's comparison page (403), Google Play (truncated), hotelgyms (403), strong.app blog/changelog (none found). So real Reddit sentiment is thin; complaints below come mostly from review aggregators.
- I could not view screenshots. Section 3 (visual design) is mostly **[unverified]** and should be checked against the live App Store screenshots before being treated as fact.
- Many help articles are dated Feb 2021 (the article text says features were "planned for future versions"). Details could be stale.

---

## 1. Feature inventory

### 1.1 Workout logging flow

| Feature | Detail | Source |
|---|---|---|
| Start workout | Start an empty workout, or from a saved template (formerly called "Routine"). Tab is called "Start Workout" and has a "+ Template" button. | [official] |
| Log Workout screen | Add Exercises (library or custom), drag exercise by name to reorder, "Add Set" button, swipe a set to delete, enter weight + reps, tap checkbox to complete, tap "Finish" top right. Can finish without completing every set. | [official] |
| Set row columns | Help article names only weight, reps, completion checkbox. A "Set" column holds the set number (tap it to open the Set Tag menu). Previous-performance display: reviewers say previous performance shows for the exercise and the "Previous" column exists. | [official] for weight/reps/checkbox/Set column; [3rd-party] for previous |
| Quick logging | "Tapping a set logs it with the same weight and reps" (prefill from previous); two taps to start a workout and two to log a set. | [3rd-party] (lifting-apps review) |
| Set tags | Warm-up, Drop Set, Failure. Tap the set number in the "Set" column to open the menu; tapping again removes it (number reappears). Warm-up sets are excluded from charts and metrics. "Failure" means an extra rep attempted but not completed (5 reps tagged Failure = tried a 6th; failed 1RM attempt = log 0 reps). | [official] |
| Supersets / Circuits | Group 2 exercises = superset, 3+ = circuit. Grouped exercises show a vertical line on their left. "Next" jumps to the next set of the right exercise in the group. iPhone: select several exercises then "Superset" button top right. Android: [...] menu > Create Superset, pick exercises, chain icon. Article says the flow differs by platform and will be unified. | [official] |
| Rest timer | Auto-starts when a set is completed; default 2:00 per exercise. Can be started manually. Shows top-left of workout screen while running; tap for Full Screen mode (adjust duration, skip); Full Screen can be made the default. Per-exercise default via the exercise's "..." menu, with separate durations for warm-up sets vs working sets. Settings > Rest Timer for sound/behavior. Not available while editing a template. | [official] |
| Live Activity / Dynamic Island | Rest timer in Live Activity and Dynamic Island, shipped v6.5.0 (12 Aug 2026). | [official] (App Store notes) |
| RPE | Optional, per set. 6-10 scale with half steps (6.5 to 9.5), mapped to Reps in Reserve (10 = 0 RIR, 6 = ~4 RIR). Below 6 deliberately excluded. Entered by selecting the Reps cell and tapping an RPE button on the keyboard; tap again to remove. | [official] |
| Notes | Three types, no length limit: Workout Notes (field at top of Log Workout), Exercise Notes (exercise "..." > Add a Note), Pinned Notes (pin button; appear in yellow on the workout screen every time you do that exercise, not shown in History). Template notes are copied into each workout from it. Formatted notes (bold, italic, strikethrough, code, tappable links) added in v6.6.1 (8 Dec 2026). | [official] |
| Plate calculator (PRO) | Opened by tapping the kg/lb field on a barbell or machine exercise, then the calculator button on the keyboard. Shows plates per side. Subtracts bar weight; default Olympic bar 20 kg / 45 lb; bar type changeable per exercise via "...". Not on Apple Watch. An App Store review requests custom bar weights (so type choices may be limited). | [official]; complaint [user report] |
| Warm-up calculator (PRO) | Exercise "..." menu > "Add Warm-up Sets" (becomes "Update Warm-up Sets"). Barbell, dumbbell, machine only. Formulas editable in Settings (iPhone) or in-workout (Android). Not on Watch. Manual alternative via set tags. | [official] |
| Focus Metric | Pick one metric per exercise to compare against your last session. Options: Volume (Total Volume, Volume Increase %, Weight/Rep), Reps (Total Reps, Reps/Set), Time (Total/Average Time), Distance (Total Distance). iPhone and Android 6.0; not on Watch. | [official] |
| Past workouts | Adjust a workout's date / log a past workout; edit past workout; reset workout history; workouts record their timezone (v6.6.1). | [official] |
| Templates | "Workout Template", folders supported (create template inside a folder via the folder's "..."). Create from scratch, from a past workout ("+ Save as Template"), or accept the prompt after finishing a workout; can update a template from a completed workout. Template search added v6.3.x (Mar-Apr 2026). Strong ships a few default templates. Templates cannot have completed sets. | [official] |
| Sharing | Share a workout or template via the OS share sheet (link; recipient needs Strong installed). Share via text message includes workout contents. | [official] |
| Apple Watch logging | Standalone-capable (works without iPhone). Overview screen lists exercises and sets; Set Screen edited with Digital Crown pickers; long-press to add/delete a set; scroll down for set type, RPE, exercise info/history, notes; heart rate in header; rest timer adjustable with the Crown or disabled in Settings; superset/replace/delete from an exercise's "..." button; "Live Sync" with iPhone (improved v6.6.1; watch workout summary now shown on phone). Limits: cannot change kg/lb on watch; cannot change all rest timers for an exercise on watch; no plate/warm-up calculators or Focus Metric on watch. Requires watchOS 10+. | [official] |
| 1RM | Estimated with the **Brzycki** formula; estimates unreliable above 12 reps, and Records only considers sets of 12 reps or fewer. | [official] |

Not found / absent: RPE-based autoregulation, programming/auto-progression, percentage-based programs, AI generation (no programming features added in 2026 per SensAI; **[3rd-party]**). No built-in program library other than a few default templates [3rd-party].

### 1.2 Exercise library

- "Over 200 built in exercises" with instructions and video/image demos [official, help article, last updated years ago]. App Store text mentions "animated videos" [official]. Jefit calls this the smallest library of the big four [3rd-party, competitor].
- Custom exercises: iPhone Exercises tab > "New" (upper left); Android: three dots > "Create Exercise"; also creatable during a live workout. Custom exercises can be renamed; built-in cannot. [official]
- Delete/hide existing exercises, and merge data between two exercises (transfer history) [official: article titles + Exercise Detail Edit button].
- Exercise types mentioned: barbell, dumbbell, machine, bodyweight, assisted bodyweight, duration, cardio (distance/time). Focus Metric categories imply Volume/Reps/Time/Distance. [official]
- "How are dumbbell exercises counted?" article exists (likely single vs pair weight convention) [official title only; content not read].
- Exercise Detail screen tabs: About (instructions, video/image), History (every workout with it), Charts (PRO; chart set depends on exercise type), Records. "Edit" top right. Reachable by tapping the exercise name in a workout, the (?) icon in Add Exercise, or the Exercises tab. [official]
- Muscle-group metadata: a review says exercises are grouped by muscle group and searchable [3rd-party]. Strong.app once listed a "muscle heat map" on one page version [official, unclear/inconsistent; treat as unverified].
- Search ranking improved in v6.3.2 (Apr 2026) [3rd-party changelog].

### 1.3 History and calendar

- History tab lists finished workouts with workout notes and exercise notes; open to edit [official].
- Calendar and Activity **home-screen widgets** added v6.4.0/6.4.1 (May-Jun 2026) [official/3rd-party]. A later note says highlighted date may be hard to read under the "Liquid Glass" theme [user/changelog fragment, unverified].
- Profile widgets include "Workouts Per Week" with weekly goal (target) [official]. A month calendar view in-app: [unverified] (widget exists; in-app calendar not confirmed).

### 1.4 PR tracking

- "Records" screen per exercise (Exercise Detail > Records): **Actual records** (best at each rep count) and **Predicted records** (projected best for each rep count from your best performance; if actual beats predicted it replaces it). Limited to sets of 12 reps or fewer. Also "all-time best records." [official]
- PRs shown after each workout (per SensAI: "personal records and volume are shown after each workout"). Missing PRs in history was a bug fixed in 6.6.1. [3rd-party / official note]
- PR types therefore: per-rep-count weight records, estimated 1RM, volume. Whether trophies/badges appear in the set row: [unverified].

### 1.5 Statistics and charts

- Per-exercise charts (PRO): depend on exercise type; typical ones are estimated 1RM, volume, heaviest weight, reps, etc. [official that they exist; exact list unverified]. App Store: "volume and 1RM progression graphs," "total weight lifted," "advanced statistics."
- Profile widgets/dashboard: add via "+ Widget"; reorder by long-press drag; remove via "..."; any exercise chart or measurement can be pinned ("+ Add to Profile"); widgets include Workouts Per Week, Calories This Week / Daily Macros, plus exercise and measurement charts. [official]
- Whole-body weekly volume / body-part distribution charts: not documented in anything I read; Hevy comparison (not readable) likely claims this. [unverified]
- A review calls analytics "basic compared with competitors" [3rd-party].

### 1.6 Body measurements

- Free: Weight, Body Fat %, Caloric Intake (sync with Apple Health) [official].
- PRO: Neck, Shoulders, Chest, Left/Right Bicep, Left/Right Forearm, Upper Abs, Waist, Lower Abs, Hips, Left/Right Thigh, Left/Right Calf (15 sites) [official].
- Add via "+" on a measurement; swipe left on an entry to delete. Progress pictures supported per App Store text ("workout notes and progress pictures") [official].
- Nutrition: view calories and macros in profile widgets; calories from Apple Health/Google Fit or manual entry; macros imported from Apple Health apps (FoodNoms, Lifesum, MyFitnessPal, Lose It); no native meal logging. MyFitnessPal direct integration discontinued. [official/3rd-party]
- v6.2.9 (Mar 2026): measurement shortcut from Profile widgets [3rd-party].

### 1.7 Import / export / integrations

- Export: CSV only. iOS: Settings > "Export Strong Data"; Android: Settings > "Export Data". Export with or without timers and workout notes (v6.2.0, Sep 2025). CSV cannot be re-imported into Strong. Hevy and other apps import Strong CSVs. [official]
- Apple Health: nutrition in/out, bodyweight, body fat, workouts out; Activity Rings with Watch. Settings > App Integrations > Apple Health. [official]
- Google Fit (older docs) and Android Health Connect (public beta per help center; may be outdated) [official/3rd-party].
- Siri Shortcuts, "third-party integrations" claimed on strong.app homepage [official, unspecified].
- No Strava sync documented [3rd-party]. No Fitbod import documented [unverified]. No web app; "Strong Cloud" is sync/backup only [3rd-party/Jefit; strong.app says "access from any device through Strong Cloud" - ambiguous].
- Wear OS: not available per SensAI and the lifting-apps review; the task brief lists it but I found no confirmation [unverified].

### 1.8 Settings, units, themes, other

- kg/lb units, imperial/metric measurements [official].
- Dark mode [official]. Custom app icons (iPhone only) and themes are PRO [official]. A teardown claims Light/Dark/Black/seasonal themes with auto-switch [3rd-party, secondary].
- Accounts: free forever, guest sign-up exists (6.6.1 fixed a "crash after guest sign-up"), email/password management [official].
- Offline mode listed by a reviewer [3rd-party].
- No ads [3rd-party].
- Social: none beyond sharing a workout/template link; no feed, followers, or leaderboards (design choice) [official-ish/3rd-party].

---

## 2. Free vs Strong PRO

| Item | Free | PRO |
|---|---|---|
| Logging workouts | Unlimited | Unlimited |
| Workout templates | **3** | Unlimited |
| Charts | Some (raw Records visible free; per-exercise Charts tab is PRO) | All |
| Body part measurements (15 sites) | No (weight, body fat, calories free) | Yes |
| Plate calculator | No | Yes |
| Warm-up calculator | No | Yes |
| Custom app icons (iPhone), themes | No | Yes |
| Data export CSV | Yes | Yes |
| Ads | None | None |

Data remains accessible after PRO lapses; users are never "locked out" [official, help center].

US App Store prices [official]: PRO 1 Month $4.99; 6 Months $19.99; 1 Year $29.99; PRO Forever $99.99. Listing also shows $3.99, $23.99 and $79.99 SKUs (older/promo or regional tiers; the Adapty paywall snapshot also showed $3.99/$23.99/$79.99). One third-party review lists lifetime at $199.99, which conflicts with everything else and is probably wrong [unverified]. Paywall shows monthly/yearly/lifetime with yearly preselected, no free trial [3rd-party teardown]. Not Family Sharing eligible [official]. Legacy "Unlock Strong" and "Strong Combo Pack" buyers can Restore Purchases [official].

Competitor prices for context [3rd-party]: Hevy $2.99 mo / $23.99 yr / $74.99 lifetime, free 4 routines; Fitbod $15.99 / $95.99.

---

## 3. How it looks

**Caveat: I could not retrieve screenshots. Items marked [official]/[3rd-party] are sourced; the rest is [unverified] and from general knowledge of the app.**

Navigation:
- Per the brief and my recollection, a bottom tab bar with five tabs: Profile, History, Workout (the "Start Workout" screen), Exercises, and Measure. The only tab names I could confirm from sources are Start Workout, History, Exercises, and Profile (help center) plus a "Measurements screen". "Measure" as the label is [unverified]. One review lists "Routines, History, Exercises, Settings" sections (older naming) [3rd-party]. Settings are reached from the Profile tab (gear, top right) [official: "Profile > Settings > App Integrations"].

Screens:
- **Start Workout**: prominent "Start an Empty Workout" button and a "Templates" list below, organized into folders, with "+ Template" button; template cards list the exercises [official/3rd-party]. Onboarding is two contextual modals ("Let's do this!") rather than a tour [3rd-party].
- **Active workout**: header with workout name/timer, "Finish" button top right; rest timer shows top left, expandable to full screen; a bottom panel/action buttons for the active session (rest timer panel, add exercise etc.) [official/3rd-party]. Exercises are stacked cards: exercise name (tap opens Exercise Detail), "..." menu, then a table of set rows. Set rows: set number (tap for tag menu; warm-up shown as "W", drop as "D", failure as "F" - [unverified from memory]), Previous (last time's weight x reps), weight input, reps input, completion checkbox; after completion row turns a tinted highlight [unverified]. An "Add Set" button below. Pinned notes show in yellow [official]. Superset exercises get a vertical line at left [official].
- **Profile**: dashboard of reorderable widgets with "+ Widget" at top right; weekly workout count with goal, charts, calories/macros, "Enable Apple Health" prompt [official].
- **History**: reverse-chronological workout cards showing name, date, duration, volume, per-exercise best set, and PR indicator; tap to open/edit [partially official; card contents and trophy icon unverified].
- **Exercises**: alphabetical list with search and muscle/category filters; "New" top left on iPhone [official]; detail has About/History/Charts/Records tabs, edit button top right [official].
- **Measure**: list of measurement types, "+" for quick entry, swipe-left delete [official]. Charts per measurement.

Look and feel:
- Reviews: "clean lines, clear typography, minimal distractions" [3rd-party, lifting-apps]; "dated but clean," "old-fashioned though orderly" [3rd-party, Dr. Muscle - competitor]; "UI is one step ahead of my brain" [user report in App Store]. A newer "Liquid Glass" theme reference suggests iOS 26 styling adoption [unverified].
- Colour palette: my recollection is a mostly neutral/white (light) or near-black (dark) interface with a single blue accent for actions and checked sets [unverified]. Typography: system font (San Francisco on iOS) [unverified]. Iconography: standard SF-style line icons [unverified]. Density: compact, list-heavy, data table rows; intended to be used one-handed between sets [unverified/inferred].
- Dark mode exists [official]; separate pure "Black" theme and seasonal themes reported by one teardown [3rd-party, secondary].
- PR indicator: Strong shows a PR/trophy marker in finished-workout summaries and history [unverified on exact form]. Rest timer UI: compact countdown top-left, expands to full-screen with +/- adjusters and Skip [official]; Live Activity version on Lock Screen / Dynamic Island [official].

---

## 4. Weaknesses and what users love

Loved [user report / strong.app/love, curated by Strong so biased]:
- Simplicity, speed, "stays out of the way" between sets.
- Previous-workout reference, automatic rest timer, strong Apple Watch app.
- Customisation of routines, custom exercises, PR and 1RM tracking, volume.
- Generous free tier (unlimited logging, no ads), lifetime purchase option, long-term loyalty (reviews from years of use), responsive support.
- 4.9 stars on iOS (~109K ratings), 4.3 on Google Play (~42.7K) [3rd-party/official].

Weaknesses / complaints:
- **Paywall**: 3 templates is tight for splits; charts and body-part measurements gated; one reviewer would rather use a notes app. Price seen as high [user report/3rd-party].
- **No programming**: no auto-progression, no percentage-based/periodised programs, no 5/3/1 scripting; beginners must design routines [3rd-party].
- **Basic analytics**, no muscle heat map/distribution evidence, only 12-rep-limited 1RM (Brzycki) [3rd-party, official].
- **Small exercise library** (~200 claimed in docs) [3rd-party/official].
- **No web/desktop app**; CSV export cannot be re-imported; no Strava; no Wear OS; Android rating well below iOS and Android feature parity gaps (superset flow differs, calculators differ) [3rd-party/official].
- **Apple Watch sync** unreliable per some reviews; lost/missing workouts reported; a 2026 AI-generated audit claims sync failures are the top complaint (low reliability) [user report].
- **Stale feel**: "development seems slow/abandoned" reviews; dated visuals; many help articles from 2021 say "planned for a future version" [user report/3rd-party/official].
- Plate calculator lacks custom bars; no custom exercise categories/types in some views (App Store reviews) [user report].
- Bugs: template exercise swap bug on Android, freezes on large histories (fixed in 6.3.3), PRs missing from history (fixed 6.6.1) [3rd-party/official notes].

I could not read Reddit directly, so common r/fitness / r/weightroom opinions (e.g. "Hevy has more free features and social, Strong is cleaner/faster") come only from secondary summaries [3rd-party, low confidence].

---

## 5. Recent changelog and direction

From the US App Store version history and a third-party tracker [official / 3rd-party]:

| Version | Date | Highlights |
|---|---|---|
| 6.1.2 | 16 Jul 2025 | Fixes: freezes, plate calculator, Live Activity |
| 6.2.0 | 8 Sep 2025 | Export with or without timers and workout notes |
| 6.2.9 | 9 Mar 2026 | Measurement shortcut from Profile widgets |
| 6.3.0 / 6.3.1 | 19 Mar / 7 Apr 2026 | Template search |
| 6.3.2 | 16 Apr 2026 | Better exercise search ranking |
| 6.3.3 | 30 Apr 2026 | Watch button repeat toggle; freeze fix for large histories |
| 6.4.0-6.4.1 | 28 May-9 Jun 2026 | Calendar and Activity home-screen widgets |
| 6.4.2 | 25 Jun 2026 | iOS 27 fixes incl. RPE keyboard |
| 6.5.0 | 12 Aug 2026 | Live Activity + Dynamic Island rest timers; faster Apple Health import |
| 6.6.0 | 19 Nov 2026 | Sign-in/sync session fixes, template and widget fixes |
| 6.6.1 | 8 Dec 2026 | Improved Live Sync iPhone/Watch, watch summary on phone, formatted notes, workout timezone, sign-in fixes, missing-PR fix |

Direction: incremental polish (search, widgets, Live Activity, watch sync, notes). No AI, programming, social, or web features added [3rd-party]. Strong is positioning as the minimal, reliable logger; the lifetime option and data-stays-accessible policy are part of the pitch.

---

## 6. Implications for a personal competing gym log (for the developer)

Worth copying (low effort, high value): per-exercise rest timer defaults with separate warm-up vs working durations; set tags (W/D/F) excluded from stats; pinned exercise notes; Previous column and one-tap set completion; RPE 6-10 w/ half steps; plate calculator with per-exercise bar type; warm-up calculator with editable formulas; Records screen showing actual vs predicted per rep count (cap 12 reps, Brzycki); Focus Metric (one comparison metric per exercise vs last session); superset vertical line grouping; save-workout-as-template and update-template-on-finish; template folders and search; widgets (calendar/weekly goal); Live Activity rest timer (n/a for PWA).

Where a PWA can beat Strong: web/desktop access, CSV round-trip import, no template cap, muscle heat map/body-part distribution, percentage/auto-progression programs, and combined gamified XP (Strong has none).

## Sources

- https://www.strong.app/ and https://strong.app/love
- https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577
- https://help.strongapp.io/ (articles 97, 98, 105, 109, 132, 133, 134, 147, 166, 169, 171, 216, 224, 226, 229, 230, 231, 235, 237, 238, 239, 240)
- https://www.sensai.fit/blog/strong-app-review-2026 (competitor)
- https://www.jefit.com/blog/fitbod-vs-strong-vs-jefit-vs-hevy (competitor)
- https://setgraph.app/articles/hevy-vs-strong-app-comparison-2026 (competitor)
- https://dr-muscle.com/strong-workout-app-review/ (competitor)
- https://lifting-apps.pages.dev/reviews/strong
- https://screensdesign.com/showcase/strong-workout-tracker-gym-log
- https://justuseapp.com/en/app/464254577/strong-workout-tracker-gym-log/reviews, https://unitq.com/unitq-scorecards/strongworkouttracker
