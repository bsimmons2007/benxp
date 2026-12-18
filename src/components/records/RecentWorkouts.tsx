import { useEffect, useState } from 'react'
import { Card } from '../ui/Card'
import { supabase } from '../../lib/supabase'
import { fmtWeight } from '../../lib/units'
import { loadSessions, updateSession, type WorkoutSession } from '../../lib/workoutSessions'

function fmtDur(secs: number | null): string {
  if (!secs || secs < 60) return ''
  const m = Math.round(secs / 60)
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`
}

export function RecentWorkouts({ reloadKey }: { reloadKey?: unknown }) {
  const [sessions, setSessions] = useState<WorkoutSession[] | null | undefined>(undefined)
  const [shown, setShown] = useState(5)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')

  useEffect(() => {
    let live = true
    void (async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const s = await loadSessions(user.id)
      if (live) setSessions(s)
    })()
    return () => { live = false }
  }, [reloadKey])

  if (!sessions || sessions.length === 0) return null

  async function saveNote(s: WorkoutSession) {
    const notes = draft.trim() || null
    if (await updateSession(s.id, { notes })) setSessions(list => (list ?? []).map(x => x.id === s.id ? { ...x, notes } : x))
    setEditing(null)
  }

  return (
    <Card style={{ marginBottom: 12 }}>
      <p className="font-mono" style={{ fontSize: 11, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>Recent workouts</p>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 0 }}>
        {sessions.slice(0, shown).map((s, i) => (
          <li key={s.id} style={{ padding: '10px 0', borderTop: i === 0 ? 0 : '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.title || 'Workout'}</span>
              <span className="font-mono" style={{ fontSize: 11, color: 'var(--text-tertiary)', flexShrink: 0 }}>{s.date.slice(5)}</span>
            </div>
            <p className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              {[s.set_count != null ? `${s.set_count} sets` : '', s.total_volume ? fmtWeight(s.total_volume, undefined, 0) : '', fmtDur(s.duration_secs)].filter(Boolean).join('  /  ')}
            </p>
            {editing === s.id ? (
              <div style={{ marginTop: 6, display: 'grid', gap: 6 }}>
                <textarea value={draft} maxLength={500} rows={2} onChange={e => setDraft(e.target.value)} aria-label="Workout notes"
                  style={{ width: '100%', fontSize: 14, padding: 8, borderRadius: 10, border: '1px solid var(--border-default)', background: 'var(--input-bg)', color: 'var(--text-primary)' }} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => void saveNote(s)} style={{ minHeight: 44, padding: '0 16px', borderRadius: 22, fontWeight: 700, fontSize: 13, background: 'var(--accent)', color: 'var(--color-ink)', border: 0, cursor: 'pointer' }}>Save</button>
                  <button type="button" onClick={() => setEditing(null)} style={{ minHeight: 44, padding: '0 16px', borderRadius: 22, fontWeight: 600, fontSize: 13, background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border-default)', cursor: 'pointer' }}>Cancel</button>
                </div>
              </div>
            ) : (
              <>
                {s.notes && <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.4, whiteSpace: 'pre-wrap' }}>{s.notes}</p>}
                <button type="button" onClick={() => { setEditing(s.id); setDraft(s.notes ?? '') }}
                  style={{ minHeight: 44, padding: 0, background: 'none', border: 0, color: 'var(--accent)', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                  {s.notes ? 'Edit note' : 'Add note'}
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      {sessions.length > shown && (
        <button type="button" onClick={() => setShown(n => n + 20)}
          style={{ width: '100%', minHeight: 44, background: 'none', border: 0, color: 'var(--text-secondary)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Show more</button>
      )}
    </Card>
  )
}
