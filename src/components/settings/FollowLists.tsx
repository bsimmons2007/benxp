import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { ShieldIcon } from '../ui/Icon'
import { MONO_LABEL } from './ledgerParts'

interface Person { id: string; name: string }

async function names(ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  if (ids.length === 0) return out
  const { data } = await supabase.from('public_profiles').select('user_id, display_name').in('user_id', ids)
  for (const r of (data ?? []) as { user_id: string; display_name: string | null }[]) out.set(r.user_id, r.display_name || 'Player')
  return out
}

function PersonRow({ p, action, onAction, busy }: { p: Person; action: string; onAction: () => void; busy: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, borderBottom: '1px solid var(--border-default)' }}>
      <span className="font-mono" style={{ width: 36, height: 36, borderRadius: 18, background: 'var(--surface-2)', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, flexShrink: 0 }}>
        {p.name[0]?.toUpperCase() ?? '?'}
      </span>
      <span style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
      <button
        type="button"
        disabled={busy}
        onClick={onAction}
        className="font-mono"
        style={{ minHeight: 44, minWidth: 44, padding: '0 14px', borderRadius: 22, background: 'transparent', border: '1.5px solid var(--border-default)', color: 'var(--text-primary)', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', cursor: 'pointer' }}
      >
        {action}
      </button>
    </div>
  )
}

/** Follow + blocked lists. Silent when user_follows / user_blocks are missing. */
export function FollowLists() {
  const [following, setFollowing] = useState<Person[] | null>(null)
  const [blocked, setBlocked] = useState<Person[] | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [uid, setUid] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    setUid(user.id)
    const [f, b] = await Promise.all([
      supabase.from('user_follows').select('following_id').eq('follower_id', user.id),
      supabase.from('user_blocks').select('blocked_id').eq('blocker_id', user.id),
    ])
    const fIds = f.error ? null : (f.data ?? []).map(r => r.following_id as string)
    const bIds = b.error ? null : (b.data ?? []).map(r => r.blocked_id as string)
    const nm = await names([...(fIds ?? []), ...(bIds ?? [])]).catch(() => new Map<string, string>())
    setFollowing(fIds && fIds.map(id => ({ id, name: nm.get(id) ?? 'Private player' })))
    setBlocked(bIds && bIds.map(id => ({ id, name: nm.get(id) ?? 'Private player' })))
  }, [])

  useEffect(() => { void load() }, [load])

  async function unfollow(id: string) {
    if (!uid) return
    setBusyId(id)
    const { error } = await supabase.from('user_follows').delete().eq('follower_id', uid).eq('following_id', id)
    if (!error) setFollowing(l => (l ?? []).filter(p => p.id !== id))
    setBusyId(null)
  }

  async function unblock(id: string) {
    if (!uid) return
    setBusyId(id)
    const { error } = await supabase.from('user_blocks').delete().eq('blocker_id', uid).eq('blocked_id', id)
    if (!error) setBlocked(l => (l ?? []).filter(p => p.id !== id))
    setBusyId(null)
  }

  if (following === null && blocked === null) return null

  return (
    <>
      {following !== null && (
        <div style={{ padding: '14px 0 0' }}>
          <p className="font-mono" style={MONO_LABEL}>Following{following.length ? ` (${following.length})` : ''}</p>
          {following.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', padding: '8px 0 12px', borderBottom: '1px solid var(--border-default)' }}>You are not following anyone yet.</p>
          ) : following.map(p => (
            <PersonRow key={p.id} p={p} action="Unfollow" busy={busyId === p.id} onAction={() => { void unfollow(p.id) }} />
          ))}
        </div>
      )}
      {blocked !== null && (
        <div style={{ padding: '14px 0 0' }}>
          <p className="font-mono" style={MONO_LABEL}>Blocked{blocked.length ? ` (${blocked.length})` : ''}</p>
          {blocked.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '16px 8px 18px', borderBottom: '1px solid var(--border-default)' }}>
              <span style={{ display: 'inline-flex', width: 56, height: 56, borderRadius: 18, background: 'var(--gold)', alignItems: 'center', justifyContent: 'center' }}>
                <ShieldIcon size={26} color="var(--text-primary)" />
              </span>
              <p style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginTop: 8 }}>Nobody here</p>
              <p style={{ fontSize: 13, lineHeight: 1.4, color: 'var(--text-secondary)', marginTop: 2 }}>People you block cannot follow you or see you on the leaderboard.</p>
            </div>
          ) : blocked.map(p => (
            <PersonRow key={p.id} p={p} action="Unblock" busy={busyId === p.id} onAction={() => { void unblock(p.id) }} />
          ))}
        </div>
      )}
    </>
  )
}
