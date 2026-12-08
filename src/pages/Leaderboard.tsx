import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Card } from '../components/ui/Card'
import { Toast } from '../components/ui/Toast'
import { TrophyIcon, ZapIcon, PersonIcon } from '../components/ui/Icon'
import { ErrorState } from '../components/ui/ErrorState'
import { EmptyState } from '../components/ui/EmptyState'
import { supabase } from '../lib/supabase'
import { getLevelTitle } from '../lib/xp'
import { useStore } from '../store/useStore'
import { usePageTitle } from '../hooks/usePageTitle'
import { validateDisplayName } from '../lib/validation'

/*
  Required Supabase migration (run once in SQL editor):

  CREATE TABLE public_profiles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES auth.users NOT NULL UNIQUE,
    display_name text NOT NULL DEFAULT '',
    total_xp integer DEFAULT 0,
    level integer DEFAULT 1,
    is_public boolean DEFAULT false,
    updated_at timestamptz DEFAULT now()
  );
  ALTER TABLE public_profiles ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "Public profiles readable by authenticated users"
    ON public_profiles FOR SELECT TO authenticated
    USING (is_public = true OR auth.uid() = user_id);
  CREATE POLICY "Users manage own profile"
    ON public_profiles FOR ALL TO authenticated
    USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
*/

interface PublicProfile {
  id: string
  user_id: string
  display_name: string
  total_xp: number
  level: number
  is_public: boolean
}

const MEDAL_COLORS = ['var(--gold)', 'var(--silver)', 'var(--bronze)']

export function Leaderboard() {
  usePageTitle('Leaderboard')
  const totalXP   = useStore(s => s.totalXP)
  const level     = useStore(s => s.level)
  const userName  = useStore(s => s.userName)

  const [leaderboard, setLeaderboard] = useState<PublicProfile[]>([])
  const [ownProfile,  setOwnProfile]  = useState<PublicProfile | null>(null)
  const [loading,     setLoading]     = useState(true)
  const [unavailable, setUnavailable] = useState(false)
  const [loadError,   setLoadError]   = useState(false)
  const [editName,    setEditName]    = useState('')
  const [saving,      setSaving]      = useState(false)
  const [syncing,     setSyncing]     = useState(false)
  const [toast,       setToast]       = useState<string | null>(null)
  const [nameError,   setNameError]   = useState<string | null>(null)

  const [tab,            setTab]           = useState<'global' | 'following'>('global')
  const [followingIds,   setFollowingIds]  = useState<string[] | null>(null)   // null = unavailable
  const [followsChecked, setFollowsChecked] = useState(false)

  async function toggleFollow(targetId: string) {
    if (followingIds === null || !ownProfile) return
    const following = followingIds.includes(targetId)
    setFollowingIds(following ? followingIds.filter(id => id !== targetId) : [...followingIds, targetId])
    const q = following
      ? supabase.from('user_follows').delete().eq('follower_id', ownProfile.user_id).eq('following_id', targetId)
      : supabase.from('user_follows').insert({ follower_id: ownProfile.user_id, following_id: targetId })
    const { error } = await q
    if (error) {
      setFollowingIds(followingIds)
      setToast('Could not update follow. Try again.')
    }
  }

  async function load() {
    setLoadError(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const [ownRes, boardRes, followsRes] = await Promise.all([
      supabase.from('public_profiles').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('public_profiles').select('*').eq('is_public', true).order('total_xp', { ascending: false }).limit(50),
      supabase.from('user_follows').select('following_id').eq('follower_id', user.id),
    ])

    if (ownRes.error?.code === '42P01' || boardRes.error?.code === '42P01') {
      setUnavailable(true)
      setLoading(false)
      return
    }

    if (ownRes.error || boardRes.error) {
      setLoadError(true)
      setLoading(false)
      return
    }

    if (!followsRes.error) {
      setFollowingIds((followsRes.data ?? []).map(r => r.following_id))
    } else {
      setFollowingIds(null)
    }
    setFollowsChecked(true)

    setOwnProfile(ownRes.data ?? null)
    setEditName(ownRes.data?.display_name ?? userName ?? '')
    setLeaderboard(boardRes.data ?? [])
    setLoading(false)

    if (ownRes.data && (ownRes.data.total_xp !== totalXP || ownRes.data.level !== level)) {
      const { error } = await supabase.from('public_profiles').update({ total_xp: totalXP, level }).eq('user_id', user.id)
      if (!error) setOwnProfile({ ...ownRes.data, total_xp: totalXP, level })
    }
  }

  useEffect(() => { load() }, [])   // eslint-disable-line react-hooks/exhaustive-deps

  async function saveProfile(patch: Partial<PublicProfile>) {
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setSaving(false); return }

    if (ownProfile) {
      const { error } = await supabase.from('public_profiles').update(patch).eq('user_id', user.id)
      if (!error) { setOwnProfile({ ...ownProfile, ...patch }); load() }
    } else {
      const { data, error } = await supabase.from('public_profiles').insert({
        user_id:      user.id,
        display_name: editName || userName || 'Anonymous',
        total_xp:     totalXP,
        level,
        ...patch,
      }).select().single()
      if (!error && data) { setOwnProfile(data); load() }
    }
    setSaving(false)
  }

  async function syncXP() {
    setSyncing(true)
    await saveProfile({ total_xp: totalXP, level })
    setToast('XP synced to leaderboard')
    setSyncing(false)
  }

  async function togglePublic() {
    const next = !ownProfile?.is_public
    if (!ownProfile && !next) return
    const name = editName.trim() || userName || 'Anonymous'
    await saveProfile({ is_public: next, display_name: name, total_xp: totalXP, level })
    setToast(next ? 'You\'re now on the leaderboard!' : 'Hidden from leaderboard')
  }

  const ownRank = ownProfile?.is_public
    ? leaderboard.findIndex(p => p.user_id === ownProfile?.user_id) + 1
    : null

  const followsAvailable = followsChecked && followingIds !== null
  const visibleBoard = tab === 'following' && followingIds
    ? leaderboard.filter(p => followingIds.includes(p.user_id))
    : leaderboard

  return (
    <>
      <TopBar title="Leaderboard" back />
      <PageWrapper>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 60 }}>
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Loading…</p>
          </div>
        ) : loadError ? (
          <ErrorState
            icon={<TrophyIcon size={48} color="var(--text-muted)" />}
            title="Could not load leaderboard"
            sub="Check your connection and try again."
            onRetry={load}
          />
        ) : unavailable ? (
          <Card className="text-center" style={{ padding: 32 }}>
            <TrophyIcon size={48} color="var(--text-muted)" />
            <p className="font-bold mt-3" style={{ color: 'var(--text-primary)', fontSize: 16 }}>Leaderboard Coming Soon</p>
            <p className="mt-1" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              The leaderboard requires a database migration. Ask the admin to run the SQL setup.
            </p>
          </Card>
        ) : (
          <>
            {/* Your profile card */}
            <Card className="mb-4">
              <div className="flex items-center gap-2 mb-3">
                <PersonIcon size={16} color="var(--accent)" />
                <p className="font-bold" style={{ fontSize: 15, color: 'var(--text-primary)' }}>Your Profile</p>
                {ownRank && (
                  <span
                    className="ml-auto text-xs font-bold px-2 py-0.5 rounded-full"
                    style={{ background: 'var(--accent)', color: 'var(--base-bg)' }}
                  >
                    Rank #{ownRank}
                  </span>
                )}
              </div>

              {/* Display name input */}
              <div className="mb-3">
                <label className="section-label mb-1 block">Display name</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editName}
                    onChange={e => { setEditName(e.target.value); setNameError(null) }}
                    placeholder={userName || 'Your name'}
                    maxLength={32}
                    className="flex-1 px-3 py-2 rounded-lg text-sm outline-none"
                    style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
                  />
                  {ownProfile && editName !== ownProfile.display_name && (
                    <button
                      onClick={() => {
                        const err = validateDisplayName(editName)
                        if (err) { setNameError(err); return }
                        setNameError(null)
                        saveProfile({ display_name: editName.trim() || userName || 'Anonymous' })
                      }}
                      disabled={saving}
                      style={{ padding: '8px 14px', borderRadius: 8, fontSize: 12, fontWeight: 700, background: 'var(--accent)', color: 'var(--base-bg)', border: 'none', cursor: 'pointer' }}
                    >
                      Save
                    </button>
                  )}
                </div>
                {nameError && <p style={{ color: 'var(--red)', fontSize: 11, marginTop: 4 }}>{nameError}</p>}
              </div>

              {/* XP row */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="section-label">Your XP</p>
                  <p className="font-bold text-lg" style={{ color: 'var(--accent)' }}>
                    <ZapIcon size={14} color="var(--accent)" /> {totalXP.toLocaleString()}
                  </p>
                </div>
                {ownProfile && (
                  <div style={{ textAlign: 'right' }}>
                    <p className="section-label">On board</p>
                    <p className="font-bold text-sm" style={{ color: ownProfile.total_xp === totalXP ? 'var(--text-muted)' : 'var(--warning)' }}>
                      {ownProfile.total_xp.toLocaleString()}
                      {ownProfile.total_xp !== totalXP && ' (stale)'}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                {/* Public toggle */}
                <button
                  onClick={togglePublic}
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl font-bold text-sm transition-all"
                  style={{
                    background: ownProfile?.is_public ? 'var(--accent)' : 'var(--input-bg)',
                    color: ownProfile?.is_public ? 'var(--base-bg)' : 'var(--text-muted)',
                    border: `1px solid ${ownProfile?.is_public ? 'var(--accent)' : 'var(--border)'}`,
                    cursor: 'pointer',
                  }}
                >
                  {ownProfile?.is_public ? 'Listed — tap to hide' : 'Join leaderboard'}
                </button>

                {/* Sync XP */}
                {ownProfile && ownProfile.total_xp !== totalXP && (
                  <button
                    onClick={syncXP}
                    disabled={syncing}
                    style={{ padding: '10px 16px', borderRadius: 10, fontSize: 12, fontWeight: 700, background: 'color-mix(in srgb, var(--warning) 15%, transparent)', color: 'var(--warning)', border: '1px solid color-mix(in srgb, var(--warning) 30%, transparent)', cursor: 'pointer' }}
                  >
                    {syncing ? '…' : 'Sync XP'}
                  </button>
                )}
              </div>
            </Card>

            {/* Global / Following tabs */}
            {followsAvailable && (
              <div className="flex gap-1.5 mb-3" role="tablist">
                {([['global', 'Global', 'Show global leaderboard'], ['following', 'Following', 'Show leaderboard for people you follow']] as const).map(([id, label, aria]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    aria-label={aria}
                    onClick={() => setTab(id)}
                    style={{
                      height: 44, padding: '0 16px', borderRadius: 22, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                      background: tab === id ? 'var(--text-primary)' : 'transparent',
                      color: tab === id ? 'var(--surface-0)' : 'var(--text-primary)',
                      border: `1.5px solid ${tab === id ? 'var(--text-primary)' : 'var(--border-default)'}`,
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {/* Leaderboard list */}
            {tab === 'following' && visibleBoard.length === 0 ? (
              <EmptyState
                icon={<PersonIcon size={40} color="var(--text-muted)" />}
                title="No one to show"
                sub="Follow people from their profile to see them here."
              />
            ) : visibleBoard.length === 0 ? (
              <Card className="text-center" style={{ padding: 32 }}>
                <TrophyIcon size={40} color="var(--text-muted)" />
                <p className="font-bold mt-3" style={{ color: 'var(--text-primary)', fontSize: 15 }}>No one here yet</p>
                <p className="mt-1" style={{ color: 'var(--text-muted)', fontSize: 13 }}>Be the first to join!</p>
              </Card>
            ) : (
              <>
                <p className="section-label mb-2">{visibleBoard.length} players ranked</p>
                <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: '0 16px', overflow: 'hidden' }}>
                {visibleBoard.map((p, i) => {
                  const rank    = i + 1
                  const isMe    = p.user_id === ownProfile?.user_id
                  const isTop3  = rank <= 3
                  return (
                    <div
                      key={p.id}
                      className="flex items-center gap-3"
                      style={{
                        minHeight: 52,
                        borderTop: i === 0 ? 'none' : '1px solid var(--border-default)',
                        background: isMe ? 'color-mix(in srgb, var(--accent) 14%, var(--surface-1))' : undefined,
                        margin: isMe ? '0 -16px' : undefined,
                        padding: isMe ? '0 16px' : undefined,
                      }}
                    >
                      <span className="font-mono" style={{ width: 24, fontSize: 15, fontWeight: 700, color: isTop3 ? MEDAL_COLORS[rank - 1] : 'var(--text-secondary)', }}>
                        {rank}
                      </span>
                      <span style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--color-ink)', color: 'var(--color-paper)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                        {(p.display_name || '?').charAt(0).toUpperCase()}
                      </span>
                      <Link to={`/u/${p.user_id}`} className="flex-1 min-w-0" style={{ display: 'block', minHeight: 44, paddingTop: 6 }}>
                        <p className="truncate" style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                          {p.display_name}
                          <span className="font-mono" style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-secondary)', marginLeft: 6 }}>Lv {p.level}</span>
                          {isMe && <span className="font-mono" style={{ marginLeft: 6, fontSize: 10, background: 'var(--accent)', color: 'var(--color-ink)', padding: '1px 5px', borderRadius: 6 }}>YOU</span>}
                        </p>
                        <p className="font-mono truncate" style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{getLevelTitle(p.level)}</p>
                      </Link>
                      <p className="font-mono shrink-0" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {p.total_xp.toLocaleString()}
                      </p>
                      {!isMe && followsAvailable && ownProfile && (
                        <button
                          type="button"
                          onClick={() => void toggleFollow(p.user_id)}
                          aria-pressed={followingIds?.includes(p.user_id) ?? false}
                          aria-label={`${followingIds?.includes(p.user_id) ? 'Unfollow' : 'Follow'} ${p.display_name}`}
                          className="shrink-0"
                          style={{
                            padding: '0 12px', borderRadius: 22, fontSize: 11, fontWeight: 700, minHeight: 44,
                            background: followingIds?.includes(p.user_id) ? 'var(--text-primary)' : 'transparent',
                            color: followingIds?.includes(p.user_id) ? 'var(--surface-0)' : 'var(--text-primary)',
                            border: '1.5px solid var(--border-default)',
                          }}
                        >
                          {followingIds?.includes(p.user_id) ? 'Following' : 'Follow'}
                        </button>
                      )}
                    </div>
                  )
                })}
                </div>
              </>
            )}
          </>
        )}

      </PageWrapper>
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </>
  )
}
