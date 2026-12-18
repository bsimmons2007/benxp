import { supabase } from './supabase'

export interface WorkoutSession {
  id: string
  date: string
  title: string | null
  notes: string | null
  duration_secs: number | null
  total_volume: number | null
  set_count: number | null
}

export interface SessionDraft {
  date: string
  title: string
  notes: string
  startedAt: number | null
  endedAt: number
  totalVolumeLb: number
  setCount: number
}

interface VolRow { weight: string; sets: string; reps: string; warmup?: boolean; isTimed?: boolean }

/** Working volume in pounds (weights are already converted to lb by the caller). Warm-ups and timed holds add nothing. */
export function sessionVolume(rows: VolRow[]): { volume: number; sets: number } {
  let volume = 0
  let sets = 0
  for (const r of rows) {
    if (r.warmup) continue
    const n = parseInt(r.sets) || 1
    sets += n
    if (r.isTimed) continue
    const w = parseFloat(r.weight) || 0
    const reps = parseInt(r.reps) || 0
    volume += w * reps * n
  }
  return { volume: Math.round(volume), sets }
}

export function defaultTitle(date: string, startedAt: number | null): string {
  const h = startedAt ? new Date(startedAt).getHours() : 12
  const part = h < 11 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening'
  const day = new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' })
  return `${day} ${part.toLowerCase()} workout`
}

/** Returns the new session id, or null if the table is missing, the device is offline, or the insert fails. */
export async function createSession(userId: string, d: SessionDraft): Promise<string | null> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null
  try {
    const { data, error } = await supabase.from('workout_sessions').insert({
      user_id: userId,
      date: d.date,
      title: d.title.trim() || defaultTitle(d.date, d.startedAt),
      notes: d.notes.trim() || null,
      started_at: d.startedAt ? new Date(d.startedAt).toISOString() : null,
      ended_at: new Date(d.endedAt).toISOString(),
      duration_secs: d.startedAt ? Math.max(0, Math.round((d.endedAt - d.startedAt) / 1000)) : null,
      total_volume: d.totalVolumeLb,
      set_count: d.setCount,
    }).select('id').single()
    if (error || !data) return null
    return (data as { id: string }).id
  } catch { return null }
}

export async function deleteSession(id: string): Promise<void> {
  try { await supabase.from('workout_sessions').delete().eq('id', id) } catch { /* ignore */ }
}

/** Newest sessions first. Returns null (not []) when the table is unavailable so the UI can hide itself. */
export async function loadSessions(userId: string, limit = 60): Promise<WorkoutSession[] | null> {
  try {
    const { data, error } = await supabase.from('workout_sessions')
      .select('id,date,title,notes,duration_secs,total_volume,set_count')
      .eq('user_id', userId).order('date', { ascending: false }).order('created_at', { ascending: false }).limit(limit)
    if (error) return null
    return (data ?? []) as WorkoutSession[]
  } catch { return null }
}

export async function updateSession(id: string, patch: { title?: string | null; notes?: string | null }): Promise<boolean> {
  try {
    const { error } = await supabase.from('workout_sessions').update(patch).eq('id', id)
    return !error
  } catch { return false }
}
