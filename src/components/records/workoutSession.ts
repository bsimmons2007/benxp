import { getPref, setPref } from '../../lib/prefs'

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
export function addTemplate(name: string, exercises: Omit<SessionEntry, 'uid'>[]): WorkoutTemplate {
  const t: WorkoutTemplate = { id: crypto.randomUUID(), name, exercises, createdAt: new Date().toISOString() }
  saveTemplates([t, ...getTemplates()])
  return t
}
export function deleteTemplate(id: string) { saveTemplates(getTemplates().filter(t => t.id !== id)) }

// ── Session logging ───────────────────────────────────────────────

// Exercises where duration is the primary metric instead of reps
export const TIMED_EXERCISES = new Set([
  'Plank', 'Side Plank', 'Wall Sit', 'L-Sit', 'Dead Hang',
  'Hollow Hold', 'Superman Hold', 'Farmer Carry', 'Farmer Walk',
  'Isometric Hold', 'Bar Hang', 'Ring Support Hold',
])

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
