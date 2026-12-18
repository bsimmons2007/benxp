import { getPref, setPref } from '../../lib/prefs'
import { fromDisplayWeight, toDisplayWeight } from '../../lib/units'

// ── Workout Templates ─────────────────────────────────────────────

export interface WorkoutTemplate {
  id:         string
  name:       string
  exercises:  Omit<SessionEntry, 'uid'>[]
  createdAt:  string
}

const TMPL_KEY = 'youxp-workout-templates'

export function getTemplates(): WorkoutTemplate[] {
  const synced = getPref<WorkoutTemplate[] | null>('workoutTemplates', null)
  if (synced) return synced
  try { return JSON.parse(localStorage.getItem(TMPL_KEY) ?? '[]') } catch { return [] }
}
function saveTemplates(ts: WorkoutTemplate[]) {
  setPref('workoutTemplates', ts)
}
// Entries on screen hold weights in the user's unit; templates and the repeat-last-workout copy are stored in lb
// so a later unit switch does not rescale them.
const convertStr = (s: string, f: (n: number) => number): string => {
  const n = parseFloat(s)
  return s && Number.isFinite(n) ? String(f(n)) : s
}
export function entryToLb<T extends { weight: string; bodyweight: string }>(e: T): T {
  return { ...e, weight: convertStr(e.weight, n => fromDisplayWeight(n)), bodyweight: convertStr(e.bodyweight, n => fromDisplayWeight(n)) }
}
export function entryFromLb<T extends { weight: string; bodyweight: string }>(e: T): T {
  return { ...e, weight: convertStr(e.weight, n => toDisplayWeight(n)), bodyweight: convertStr(e.bodyweight, n => toDisplayWeight(n)) }
}

export function addTemplate(name: string, exercisesOnScreen: Omit<SessionEntry, 'uid'>[]): WorkoutTemplate {
  const exercises = exercisesOnScreen.map(entryToLb)
  const t: WorkoutTemplate = { id: crypto.randomUUID(), name, exercises, createdAt: new Date().toISOString() }
  saveTemplates([t, ...getTemplates()])
  return t
}
const STARTER_FLAG = 'youxp-starter-templates'
const starter = (liftName: string, sets = '3', reps = '10'): Omit<SessionEntry, 'uid'> => ({
  liftName, isBodyweight: false, isTimed: false, weight: '', sets, reps, duration: '', rpe: '', bodyweight: '',
})

/** Gives a brand-new lifter four ready-made sessions to start from. Runs once per device. */
export function seedStarterTemplates(): boolean {
  try {
    if (localStorage.getItem(STARTER_FLAG)) return false
    localStorage.setItem(STARTER_FLAG, '1')
  } catch { return false }
  if (getTemplates().length > 0) return false
  const make = (name: string, lifts: string[]): WorkoutTemplate => ({
    id: crypto.randomUUID(), name, createdAt: new Date().toISOString(),
    exercises: lifts.map(l => starter(l)),
  })
  saveTemplates([
    make('Beginner full body', ['Goblet Squat', 'Machine Chest Press', 'Lat Pulldown', 'DB Shoulder Press', 'Romanian Deadlift']),
    make('Push day', ['Machine Chest Press', 'DB Shoulder Press', 'Lateral Raise', 'Tricep Pushdown']),
    make('Pull day', ['Lat Pulldown', 'Seated Cable Row', 'Face Pull', 'DB Curl']),
    make('Leg day', ['Leg Press', 'Romanian Deadlift', 'Leg Extension', 'Calf Raise']),
  ])
  return true
}

export function deleteTemplate(id: string) { saveTemplates(getTemplates().filter(t => t.id !== id)) }

// ── Session logging ───────────────────────────────────────────────

// Exercises where duration is the primary metric instead of reps
export const TIMED_EXERCISES = new Set([
  'Plank', 'Side Plank', 'Wall Sit', 'L-Sit', 'Dead Hang',
  'Hollow Hold', 'Superman Hold', 'Farmer Carry', 'Farmer Walk',
  'Isometric Hold', 'Bar Hang', 'Ring Support Hold',
])

// Bodyweight lifts where the logged number is help (band/machine), not added load
export const ASSISTED_EXERCISES = new Set(['Assisted Pull-Up', 'Assisted Chin-Up', 'Assisted Dip'])

// Bodyweight lifts where the logged number is added load (belt/vest/dumbbell)
export const WEIGHTED_EXERCISES = new Set(['Weighted Pull-Up', 'Weighted Dip', 'Weighted Chin-Up'])

/** Load actually lifted: bodyweight plus the added weight. */
export function weightedLoad(bodyweight: number, added: number): number {
  return bodyweight + Math.max(0, added)
}

/** Load actually lifted: bodyweight minus assistance, floored at 10% of bodyweight. */
export function assistedLoad(bodyweight: number, assist: number): number {
  return Math.max(bodyweight * 0.1, bodyweight - Math.max(0, assist))
}

// Parse "1:30" → 90, "45" → 45, "1:50" → 110
export function parseDuration(val: string): number {
  if (!val) return 0
  if (val.includes(':')) {
    const [m, s] = val.split(':').map(Number)
    return (m || 0) * 60 + (s || 0)
  }
  return parseInt(val) || 0
}

// Format seconds → "1:30" display string
export function fmtDuration(secs: number): string {
  if (secs < 60) return `${secs}s`
  return `${Math.floor(secs / 60)}m ${secs % 60}s`
}

export type SetKind = 'warmup' | 'dropset' | 'failure'
export const SET_KIND_LABEL: Record<SetKind, string> = { warmup: 'Warm-up', dropset: 'Drop', failure: 'Failure' }

export interface SessionEntry {
  uid:          string
  liftName:     string
  isBodyweight: boolean
  isTimed:      boolean
  weight:       string
  sets:         string
  reps:         string
  duration:     string   // raw input: "45" or "1:30"
  rpe:          string
  bodyweight:   string
  warmup?:      boolean   // warm-up work: saved as set_type 'warmup', earns no XP, never a PR
  setType?:     'dropset' | 'failure'   // optional working-set flavour, saved as set_type
  setLog?:      { weight: string; reps: string; kind?: SetKind }[]   // UI-only live sets; grouped into rows on save
  superset?:    boolean   // grouped with the exercise above: no rest timer between them
  nextKind?:    SetKind   // type applied to the next live set that gets logged
  lastLogged?:  string   // 'weight|reps' of the last set tapped in; anything different in the boxes is a pending set
}

export function newEntry(): SessionEntry {
  return {
    uid: crypto.randomUUID(),
    liftName: '', isBodyweight: false, isTimed: false,
    weight: '', sets: '', reps: '', duration: '', rpe: '', bodyweight: '',
  }
}

// ── Individual exercise row ───────────────────────────────────────

export const FIELD_STYLE: React.CSSProperties = {
  width: '100%', padding: '8px 10px', borderRadius: 8,
  background: 'var(--input-bg)', border: '1px solid var(--border)',
  color: 'var(--text-primary)', fontSize: 13, outline: 'none',
}

/** Collapse live-logged sets into one row per distinct weight x reps (same columns as before). */
export function expandSetLog(entries: SessionEntry[]): SessionEntry[] {
  return entries.flatMap(e => {
    if (!e.setLog?.length) return [e]
    const setLog = [...e.setLog]
    const pw = parseFloat(e.weight) || 0, pr = parseInt(e.reps) || 0
    if (pw && pr && `${e.weight}|${e.reps}` !== e.lastLogged) setLog.push({ weight: e.weight, reps: e.reps })
    // One row per set: XP is paid per row, so identical sets must not be merged into one.
    return setLog.map((s, i) => ({
      ...e, uid: i === 0 ? e.uid : crypto.randomUUID(),
      weight: s.weight, reps: s.reps, sets: '1', setLog: undefined,
      ...(s.kind === 'warmup' ? { warmup: true } : s.kind ? { setType: s.kind } : {}),
    }))
  })
}
