import { getPref, setPref } from './prefs'

// ── Nutrition profile (synced via prefs) ──────────────────────
export type GoalMode = 'bulk' | 'cut' | 'maintain'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active'

export interface NutritionProfile {
  height_in: number | null
  age: number | null
  sex: 'male' | 'female' | null
  activity: ActivityLevel
  goal: GoalMode
  bulkSurplus: number
  cutDeficit: number
  proteinPerLb: number
  fatPct: number        // share of calories from fat (0.2-0.4)
  fiberGoal: number     // grams per day
  sodiumLimit: number   // mg per day
}

export const DEFAULT_NUTRITION_PROFILE: NutritionProfile = {
  height_in: null,
  age: null,
  sex: null,
  activity: 'moderate',
  goal: 'maintain',
  bulkSurplus: 300,
  cutDeficit: 500,
  proteinPerLb: 0.8,
  fatPct: 0.3,
  fiberGoal: 30,
  sodiumLimit: 2300,
}

const PREF_KEY = 'nutritionProfile'

export function getNutritionProfile(): NutritionProfile {
  const saved = getPref<Partial<NutritionProfile>>(PREF_KEY, {})
  const d = DEFAULT_NUTRITION_PROFILE
  const merged = { ...d, ...saved }
  // A cleared or nonsense field must never turn a goal into 0 (a 0 protein target passes every day).
  const inRange = (v: unknown, lo: number, hi: number, fallback: number) =>
    typeof v === 'number' && isFinite(v) && v >= lo && v <= hi ? v : fallback
  return {
    ...merged,
    proteinPerLb: inRange(merged.proteinPerLb, 0.3, 2, d.proteinPerLb),
    fiberGoal: inRange(merged.fiberGoal, 5, 100, d.fiberGoal),
    sodiumLimit: inRange(merged.sodiumLimit, 500, 10000, d.sodiumLimit),
    bulkSurplus: inRange(merged.bulkSurplus, 0, 1500, d.bulkSurplus),
    cutDeficit: inRange(merged.cutDeficit, 0, 1500, d.cutDeficit),
  }
}

export function setNutritionProfile(patch: Partial<NutritionProfile>): NutritionProfile {
  const next = { ...getNutritionProfile(), ...patch }
  setPref(PREF_KEY, next)
  return next
}

// ── BMR / TDEE / targets ──────────────────────────────────────
export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary:   1.2,
  light:       1.375,
  moderate:    1.55,
  active:      1.725,
  very_active: 1.9,
}

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary:   'Sedentary',
  light:       'Lightly active',
  moderate:    'Moderately active',
  active:      'Very active',
  very_active: 'Extremely active',
}

export type BmrFormula = 'katch' | 'mifflin'

export interface CalorieTargets {
  bmr: number
  tdee: number
  target: number
  proteinTarget: number
  fatTarget: number
  carbTarget: number
  formula: BmrFormula
  adjustment: number   // signed surplus(+)/deficit(-) applied to TDEE
}

/** Newest non-null weight and body-fat from measurement rows (newest first). A waist-only row must not erase targets. */
export function latestBody(rows: ReadonlyArray<{ weight_lbs: number | null; body_fat_pct: number | null }> | null | undefined) {
  let weight: number | null = null
  let bodyFat: number | null = null
  for (const r of rows ?? []) {
    if (weight == null && r.weight_lbs != null && r.weight_lbs > 0) weight = r.weight_lbs
    if (bodyFat == null && r.body_fat_pct != null && r.body_fat_pct > 0) bodyFat = r.body_fat_pct
    if (weight != null && bodyFat != null) break
  }
  return { weight, bodyFat }
}

/**
 * Compute BMR → TDEE → daily calorie target.
 * With a body-fat % logged in Measurements, uses Katch-McArdle (lean mass only,
 * no height/age/sex needed). Otherwise falls back to Mifflin-St Jeor, which
 * requires the height/age/sex profile — returns null until that's filled in.
 */
export function computeTargets(
  weightLbs: number | null,
  bodyFatPct: number | null,
  profile: NutritionProfile,
): CalorieTargets | null {
  if (!weightLbs || weightLbs <= 0) return null
  const weightKg = weightLbs * 0.45359237

  let bmr: number
  let formula: BmrFormula
  if (bodyFatPct != null && bodyFatPct > 0 && bodyFatPct < 70) {
    const leanKg = weightKg * (1 - bodyFatPct / 100)
    bmr = 370 + 21.6 * leanKg
    formula = 'katch'
  } else {
    if (!profile.height_in || !profile.age || !profile.sex) return null
    const heightCm = profile.height_in * 2.54
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * profile.age + (profile.sex === 'male' ? 5 : -161)
    formula = 'mifflin'
  }

  const tdee = bmr * ACTIVITY_MULTIPLIERS[profile.activity]
  const adjustment =
    profile.goal === 'bulk' ? profile.bulkSurplus :
    profile.goal === 'cut'  ? -profile.cutDeficit : 0

  const target = Math.round(tdee + adjustment)
  const proteinTarget = Math.round(weightLbs * profile.proteinPerLb)
  const fatPct = profile.fatPct > 0 && profile.fatPct < 0.6 ? profile.fatPct : DEFAULT_NUTRITION_PROFILE.fatPct
  const fatTarget = Math.round((target * fatPct) / 9)
  const carbTarget = Math.max(0, Math.round((target - proteinTarget * 4 - fatTarget * 9) / 4))
  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    target,
    proteinTarget,
    fatTarget,
    carbTarget,
    formula,
    adjustment,
  }
}

// ── Weekly grouping (correlation charts) ──────────────────────
/** Monday-of-week key for a YYYY-MM-DD date string — matches VolumeTrendChart's grouping. */
export function mondayKey(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  const dow = (d.getDay() + 6) % 7   // 0 = Monday
  d.setDate(d.getDate() - dow)
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

// ── On-target days (XP for hitting the plan, not just logging) ──
// Derived client-side from meal rows like the ring bonus; the edge function and extension do not include it.
// Counts only from NUTRITION_TARGET_START so shipping it never rewrites past levels.
export const NUTRITION_TARGET_START = '2026-12-13'
export const NUTRITION_TARGET_DAY_XP = 30

function localToday(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

interface DayMeal { date: string; calories: number; protein_g: number | null }

export interface TargetSnapshot { t: number; p: number }
const SNAP_KEY = 'nutritionTargetSnapshots'

export function getTargetSnapshots(): Record<string, TargetSnapshot> {
  const raw = getPref<unknown>(SNAP_KEY, {})
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, TargetSnapshot> : {}
}

/** Remember what the day's targets were, so changing settings later does not re-score that day. The last value of a day wins. */
export function recordTargetSnapshot(date: string, t: Pick<CalorieTargets, 'target' | 'proteinTarget'> | null): void {
  if (!t || t.target <= 0 || t.proteinTarget <= 0) return
  const cur = getTargetSnapshots()
  const prev = cur[date]
  if (prev && prev.t === t.target && prev.p === t.proteinTarget) return
  const next = { ...cur, [date]: { t: t.target, p: t.proteinTarget } }
  const keys = Object.keys(next).sort()
  for (const k of keys.slice(0, Math.max(0, keys.length - 500))) delete next[k]
  setPref(SNAP_KEY, next)
}

/** Days with protein at 90%+ of target and calories within 85-115% of target. Days with a saved snapshot are judged by it. */
export function nutritionTargetDays(
  meals: DayMeal[],
  t: Pick<CalorieTargets, 'target' | 'proteinTarget'> | null,
  targetForDate?: (date: string) => number,
  upTo: string = localToday(),
  snapshots?: Record<string, TargetSnapshot>,
): string[] {
  if (!t || t.target <= 0 || t.proteinTarget <= 0) return []
  const cal = new Map<string, number>()
  const pro = new Map<string, number>()
  for (const m of meals) {
    if (m.date < NUTRITION_TARGET_START || m.date > upTo || !(m.calories > 0)) continue
    cal.set(m.date, (cal.get(m.date) ?? 0) + (m.calories || 0))
    pro.set(m.date, (pro.get(m.date) ?? 0) + (m.protein_g ?? 0))
  }
  const out: string[] = []
  for (const [d, c] of cal) {
    const snap = snapshots?.[d]
    const tgt = snap ? snap.t : targetForDate ? targetForDate(d) : t.target
    const pt = snap ? snap.p : t.proteinTarget
    if (tgt > 0 && c >= tgt * 0.85 && c <= tgt * 1.15 && (pro.get(d) ?? 0) >= pt * 0.9) out.push(d)
  }
  return out.sort()
}

// ── Training-aware targets (opt-in via pref) ───────────────────
export const TRAIN_BONUS = 150
export const REST_CUT = 100
const TRAINING_AWARE_KEY = 'trainingAwareTargets'

export function getTrainingAware(): boolean {
  return getPref<boolean>(TRAINING_AWARE_KEY, false) === true
}
export function setTrainingAware(on: boolean): void {
  setPref(TRAINING_AWARE_KEY, on)
}

/** Dates with any lifting, cardio, skate or hiking entry. */
export function workoutDates(r: {
  liftingRows?: { date: string }[]; cardioRows?: { date: string }[]
  skateRows?: { date: string }[]; hikeRows?: { date: string }[]
}): Set<string> {
  const out = new Set<string>()
  for (const rows of [r.liftingRows, r.cardioRows, r.skateRows, r.hikeRows]) for (const x of rows ?? []) out.add(x.date)
  return out
}

/** Day-type calorie target: training day +TRAIN_BONUS, rest day -REST_CUT but never below BMR (nor raised to it). */
export function adjustTargetForDay(t: Pick<CalorieTargets, 'target' | 'bmr'>, isTrainingDay: boolean): number {
  if (isTrainingDay) return t.target + TRAIN_BONUS
  return Math.max(t.target - REST_CUT, Math.min(t.target, t.bmr))
}

/** Per-date target resolver; with the feature off (or no targets) every day resolves to the base target. */
export function makeTargetResolver(
  t: Pick<CalorieTargets, 'target' | 'bmr'>,
  workouts: Set<string>,
  enabled: boolean,
): (date: string) => number {
  if (!enabled) return () => t.target
  return d => adjustTargetForDay(t, workouts.has(d))
}

/** Same targets with a different calorie target (training-aware days): protein stays, fat and carbs re-split. */
export function retarget(t: CalorieTargets, target: number, fatPct = DEFAULT_NUTRITION_PROFILE.fatPct): CalorieTargets {
  const fatTarget = Math.round((target * fatPct) / 9)
  const carbTarget = Math.max(0, Math.round((target - t.proteinTarget * 4 - fatTarget * 9) / 4))
  return { ...t, target, fatTarget, carbTarget }
}
