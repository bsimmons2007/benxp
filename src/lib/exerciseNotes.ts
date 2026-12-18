import { getPref, setPref } from './prefs'

const KEY = 'exerciseNotes'

function all(): Record<string, string> {
  const raw = getPref<unknown>(KEY, {})
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, string> : {}
}

export function getExerciseNote(lift: string): string { return all()[lift] ?? '' }

/** A note pinned to an exercise: shows every time you log it (cues, seat height, form reminders). Empty text removes it. */
export function setExerciseNote(lift: string, text: string): void {
  const next = { ...all() }
  const t = text.trim().slice(0, 300)
  if (t) next[lift] = t; else delete next[lift]
  setPref(KEY, next)
}
