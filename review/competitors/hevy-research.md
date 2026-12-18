# Hevy research (as of 2026-12-17)

Method and limits. hevyapp.com, help.hevyapp.com and the community-update pages returned HTTP 403 to my fetcher, so I could not read the official site directly. Official facts below come from the Apple App Store listing (fetched directly) and from Hevy-sourced details quoted by search results. Third-party review sites are mostly competing apps (Dr. Muscle, GymGod, Soma, Setgraph, etc.) and are biased. I could not reach Reddit or YouTube. No screenshots were viewed, so the visual-design section is mostly [unverified] and partly from general knowledge of the app.

Tags: [official] = Hevy's own App Store listing / help center / site as relayed in a fetch or search result; [report] = third-party review, user report, or store review; [unverified] = recalled from general knowledge or not corroborated.

---

## 1. Feature inventory

### 1.1 Platforms and account
- iPhone, iPad, Apple Watch, Apple Vision, iMessage app on the App Store; Android; Wear OS; plus a web app [official: App Store lists iPhone/iPad/Watch/Vision/iMessage; web + Wear OS per GymGod/Soma reports].
- Requires iOS/iPadOS 16.4+, watchOS 9+; 16 languages (English + 15, incl. Arabic, French, German, Japanese, Simplified Chinese) [official]. October 2026 update reportedly added Arabic, Hindi, Polish, Catalan [report].
- Account required (email, Google or Apple sign-in) [report: GymGod]. Works offline and syncs across devices [official].
- Scale claims: 15M+ lifters, 112M+ workouts logged in 2025 [report: GymGod citing Hevy]. App Store rating 4.9 from ~110K ratings [official].
- No ads in app (privacy policy lists advertising/analytics purposes) [report].
- Free to use; in-app purchases for Hevy Pro [official].

### 1.2 Workout logging flow
- Record weight, reps, duration, and RPE per set [official].
- Set types: normal, warm-up, drop set, failure [official/report]. Supersets, including multi-exercise circuit supersets [official/report].
- RPE: optional, per set, values 6 to 10, turned on in settings [report: aitoolsbakery]. Rep ranges on routines [report: Soma]. Notes on sets/exercises. October 2026 update: notes work at three levels (exercise, routine, workout), with pinned exercise and routine notes (Notes rebuild) [official community update via search snippet; App Store 3.2/3.3].
- Previous-session autofill: shows last session's weights and reps for each exercise, beside the current set [official].
- Automatic rest timers [official]. Dr. Muscle (competitor) complains the timer can be muted/shut off and counts only to 30 seconds in some cases [report, weak].
- Live PR notifications flagged during workout [report: aitoolsbakery].
- Warm-up set calculator (Pro) and plate/weight plate calculator [report: aitoolsbakery, Soma]. Which of these is Pro-gated beyond warm-up is not confirmed.
- Edit a session before saving; mark individual workouts private [report: Soma].
- 150-set limit per workout or routine even on Pro [report: aitoolsbakery].
- Reorder/replace exercise: replacing an exercise from a Trainer plateau tip exists (v3.4.0); reorder screen exists per screenshot gallery [official/report]. Swap an exercise for one session or for all future workouts (Trainer, July 2026) [report via search snippet of Hevy update].
- Sled Push distance and weight tracking added (3.2.x) [official].
- Live Activity on lock screen and home-screen widgets [report: aitoolsbakery].
- Voice logging: not found [unverified, likely absent].
- Gym Profiles (Oct 2026): a gym-level profile with leaderboards and a feed [official/report].

### 1.3 Exercise library
- Roughly 400 to 450 built-in exercises with demo animations, how-to instructions and target muscles [report: aitoolsbakery says 400+, GymGod says ~450]. Exercise videos with step-by-step instructions [official].
- Custom exercises: 7 free, unlimited Pro [official help center per search].
- Muscle group tagging (primary and secondary) [report/unverified in detail].

### 1.4 Routines, programs, folders
- Create custom routines; free library of full splits and individual workouts (26 programs, plus travel and bodyweight routines, said to stay free) [official/report].
- Routine folders [unverified from fetched sources; Hevy API docs list "routine folders" so folders exist -- see 1.10].
- Copy friends' routines/workouts [official: "copy friends' workouts"].
- Free: 4 routines. Pro: unlimited [official help center per search; note App Store listing says "unlimited routines" which conflicts for free tier].
- Calendar to schedule training (described on App Store) [official].
- Hevy Trainer (Pro; launched February 2026): builds a program from experience, goal, equipment, days per week (1 to 6), session length, cardio choice, optional muscle focus, injuries; then tracks progress and guides workouts [official/report]. Hevy says it is an algorithm, not AI. Auto-adjusts weights with double progression (weight rises only after hitting the top of the rep range on all sets); suggests starting weight after one session; prompts on plateaus; "program variety" options: 6-week blocks, same program continuously, or weekly exercise changes [report: GymGod]. Complaint: a Trustpilot reviewer got a 5-day plan with 4 exercises in 40 minutes [user report].

### 1.5 History, calendar, streaks
- Monthly, yearly and multi-year calendars with streaks [official].
- Monthly report and year-in-review [report].
- Free users see 30 days or 3 months of stats depending on view; Pro 1 year or all-time [report/official].

### 1.6 PRs
- Strength graphs and PRs per exercise [official]. Live PR badges during workouts [report]. Yearly PR badges added in 3.4.0 (Dec 2026); Apple Watch redesign shows yearly PRs (3.5.0) [official].
- Record types reported: best weight, volume, total reps, estimated 1RM, records table [report: Soma, App Store review text "graphs of volume, best weight & total reps"]. Exact PR categories (e.g. best set volume vs best session volume, reps-at-weight records) not confirmed [unverified].

### 1.7 Statistics and charts
- Full-screen graphs of volume, best weight and total reps per exercise [official snippet]. Estimated 1RM, total volume, muscle-group views, workout history [report: Soma].
- Strength Level comparison on 13 lifts vs users of same sex, age group and bodyweight [report: aitoolsbakery].
- Muscle distribution / heatmap: muscle-group views exist; whether a body-diagram heatmap exists is [unverified] (I recall a muscle distribution chart plus set counts per muscle group in the Statistics screen; not confirmed in sources).

### 1.8 Body tracking
- Body weight, measurements, progress photos [official]. Free: body weight and waist only. Pro: more measurement options ("advanced body measurements") [report].

### 1.9 Social
- Follow lifters; feed of followed users' workouts; likes and comments; compare lifts; leaderboards; Discover feed (cannot be removed) [official/report]. Comment notifications that open the specific comment (3.5.0) [official]. Gym Profiles with leaderboards and a feed (feed can be turned off) [report]. Snapchat sharing added (3.2/3.3); workout image sharing to stories [official/unverified details]. Contact-discovery settings [official].
- No challenges feature found [unverified].

### 1.10 Import / export / integrations / API
- Export: CSV of workouts and body measurements [report]. Import: Strong CSV only, English only, and only once [report: aitoolsbakery]; Soma agrees (English Strong CSV). Fitbod/other import: not found.
- Integrations: Strava (sends workouts; July 2026 sync lists full exercises/sets/reps/weight) free; Apple Health export; Garmin not supported (Garmin rejected API application) [report]. Google Fit: not found. Integrations moved into Settings in 3.5.0 [official].
- ChatGPT and Claude connectors (late 2026; Claude in iOS 3.1.12 per a blog, ChatGPT app invoked via @hevy replacing HevyGPT; Gemini pending as of October) [official/report].
- Public REST API at api.hevyapp.com (docs at api.hevyapp.com/docs), Pro accounts only, key created in web app Settings > Developer, sent in `api-key` header, page/pageSize pagination, ~22 operations covering workouts (incl. a since-based change feed of updates/deletes), routines, routine folders, exercise templates, measurements [report: apis.io / community SDKs; I did not read the live docs]. Many community SDKs and MCP servers exist.

### 1.11 Wearables, widgets
- Apple Watch: log sets, run rest timers, heart rate, complications, finish workouts without the phone, start saved routines; workouts save when watch reconnects [official/report]. Redesigned Apple Watch and Wear OS apps with yearly PRs in 3.5.0 (Dec 2026) [official].
- Home-screen widgets and lock-screen Live Activity [report].

### 1.12 Settings and appearance
- Units (kg/lb and distance) [unverified but near-certain]. Dark mode listed as a feature [official snippet]. RPE toggle in settings. July 2026: redesign to each platform's latest design language (Liquid Glass on iOS, Material 3 on Android) [report from Hevy update]. 120Hz ProMotion smoothness (3.5.0) [official]. Accessibility specifics not found [unverified]. A third-party accessibility site (AppleVis) lists the app, suggesting VoiceOver coverage but quality unknown.

---

## 2. Free vs Hevy Pro

| | Free | Pro |
|---|---|---|
| Workout logging | unlimited | unlimited |
| Routines | 4 | unlimited |
| Custom exercises | 7 | unlimited |
| Stats/graph history | ~3 months (30 days to 3 months by view) | all-time (1 year or all-time by view) |
| Body measurements | body weight and waist | full set |
| Hevy Trainer | no | yes |
| Warm-up calculator | no (reported Pro) | yes |
| Public API | no | yes |
| Social, Strava, Watch, library of 26 programs | free | free |

Prices (US App Store, Oct 2026 per Hevy comparison page): $2.99 monthly (some storefronts show $3.99), $23.99 yearly, $74.99 lifetime [official/report]. Occasional 50% first-year sales on yearly; lifetime never discounted; student discount via web (not lifetime); no Family Sharing [report]. Hevy Coach (separate B2B product for trainers) has its own billing and complaints of double billing [report].

---

## 3. How it looks

I could not view screenshots. Treat everything here as [unverified] unless marked.

- Overall: described as minimal and user-friendly [report]; one reviewer wants a more eye-friendly interface [report]. Many bottom sheets and bottom action buttons [report: screensdesign gallery description]. Redesigned mid-2026 with Liquid Glass (iOS) and Material 3 (Android) [report].
- Navigation (from my general knowledge of the app, not confirmed in this research): a bottom tab bar with Home (feed), Workout (start empty workout, routines list in folders), Exercises, Profile (stats, calendar, body measurements), likely 4 to 5 tabs. Also a Discover feed on Home. Verify against real screenshots.
- Workout screen (general knowledge): header with timer, set-by-set cards per exercise; each set row has columns for set number (or W/D/F letter for set type), Previous, weight, reps (and RPE if enabled), and a checkmark that fills when completed; completing a set triggers the rest timer. Add-set button under each exercise; overflow menu for superset, replace, reorder, notes. Rest timer shows as a banner/bar with +/- 15s controls. [unverified]
- Colors: dark mode default look is dark gray/black with a blue accent (I recall blue as brand colour) [unverified]; light mode exists [unverified]. Typography: system fonts (SF on iOS, Roboto on Android) [unverified]. PR badges: small trophy/medal style icons next to set rows during and after workouts [unverified].
- Density: compact lists, large touch targets on set rows [unverified].

Recommendation: take 6 screenshots (Home, active workout, exercise detail, Statistics, Profile, calendar) from the App Store gallery or a real install for a real design brief.

---

## 4. Weaknesses and what users love

Complaints:
- Free tier limits (4 routines, 7 custom exercises, ~3 months history) are the most common complaint; App Store text says "unlimited routines", which confuses [report].
- No programming help or weight suggestions on free; Trainer is Pro and plans criticised as thin [report].
- No nutrition tracking or habit tracker; Capterra reviewers wish for it [report].
- Discover feed cannot be removed; social-first design not for everyone [report].
- Import is Strong CSV only, once; no Garmin; 150-set cap [report].
- Account required [report].
- Some bug reports (lag, black screens after an update) [report, from a competitor's blog; weak].
- Several release-note duplicates make the changelog hard to follow [official observation].

Loved:
- Ease of use, clean logging, free tier generosity, social feed, Apple Watch app, web app, price (cheap Pro, lifetime) [report]. 4.9 rating [official]. Hevy vs Strong: Hevy wins on social, web, free tier; Strong on minimal UI, mature Watch app, one-time purchase; some say serious lifters end at Strong [report].

---

## 5. Recent changelog (last ~12 months)

- Feb 2026: Hevy Trainer launched (Pro) [report].
- Jul 2026: Liquid Glass / Material 3 redesign; Strava sync with full exercise/set detail; Trainer swap one session vs all future [report].
- Sep 2026: Hevy for ChatGPT replaces HevyGPT; Claude support in iOS 3.1.12 [report].
- Oct 2026: notes at exercise/routine/workout level; Gym profile with leaderboards and feed; new languages; Gemini/Claude connectors pending approval [report].
- Oct-Nov 2026 (3.2.x/3.3.0): ChatGPT and Claude connections, Notes rebuild with pins, Snapchat sharing, Gym Profiles, Sled Push tracking, contact-discovery settings [official].
- Dec 5 (3.4.0): yearly PR badges; replace exercise from Trainer plateau tip [official].
- Dec 2026 (3.5.0): 120Hz scrolling, redesigned Apple Watch and Wear OS apps with yearly PRs, integrations in Settings, Trainer option to keep new exercise order, comment notifications deep link [official].

Direction: monetising via Trainer (programming), AI-assistant integrations, deeper social (gym profiles, leaderboards), wearable parity.

---

## 6. Gaps to compare against YouXP (developer notes)
Hevy has and a personal gym log may lack: set types (warm-up/drop/failure) with RPE, previous-set autofill, rest timer + live activity, routines/folders with a program library, plate and warm-up calculators, exercise demo media, estimated 1RM and per-exercise graphs with multiple metrics, calendar/streaks, progress photos, Strava/Apple Health, CSV import/export, public API, watch app. Hevy lacks nutrition, game-style XP/levels, multi-domain life tracking (sleep, mood, sports).

Sources: App Store listing apps.apple.com/app/id1458862350; dr-muscle.com/hevy-workout-app-review; trysoma.app/blog/hevy-app-review; gymgod.app/blog/hevy-review; aitoolsbakery.com/blog/hevy-review; apis.io/providers/hevy; Hevy help center and community updates (via search snippets only, 403 on direct fetch).
