import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Toast } from '../components/ui/Toast'
import { ErrorState } from '../components/ui/ErrorState'
import { EmptyState } from '../components/ui/EmptyState'
import { PersonIcon } from '../components/ui/Icon'
import { LedgerCard, MONO_LABEL } from '../components/stats-pages/ledger'
import { supabase } from '../lib/supabase'
import { getLevelTitle } from '../lib/xp'
import { usePageTitle } from '../hooks/usePageTitle'

interface Profile {
  user_id: string
  display_name: string
  total_xp: number
  level: number
  is_public: boolean
  streak?: number | null
  created_at?: string | null
}

function compactXP(n: number) {
  return n >= 10000 ? `${Math.round(n / 1000)}k` : n.toLocaleString()
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div style={{ textAlign: 'center', flex: 1 }}>
      <p className="font-mono" style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.1, color: 'var(--text-primary)' }}>{value}</p>
      <p style={{ ...MONO_LABEL, fontSize: 10, color: 'var(--text-secondary)', marginTop: 4 }}>{label}</p>
    </div>
  )
}

export function PublicProfile() {
  const { userId } = useParams<{ userId: string }>()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [rank, setRank] = useState<number | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [me, setMe] = useState<string | null>(null)
  const [following, setFollowing] = useState<boolean | null>(null)
  const [blocked, setBlocked] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  usePageTitle(profile?.display_name || 'Profile')

  const load = useCallback(async () => {
    if (!userId) { setState('missing'); return }
    setState('loading')
    const { data: { user } } = await supabase.auth.getUser()
    setMe(user?.id ?? null)
    const { data, error } = await supabase.from('public_profiles').select('*').eq('user_id', userId).maybeSingle()
    if (error) { setState('error'); return }
    if (!data || (!data.is_public && data.user_id !== user?.id)) { setState('missing'); return }
    setProfile(data as Profile)
    setState('ready')

    const [ahead, f, b] = await Promise.all([
      supabase.from('public_profiles').select('user_id', { count: 'exact', head: true }).eq('is_public', true).gt('total_xp', data.total_xp),
      user ? supabase.from('user_follows').select('following_id').eq('follower_id', user.id).eq('following_id', userId).maybeSingle() : Promise.resolve(null),
      user ? supabase.from('user_blocks').select('blocked_id').eq('blocker_id', user.id).eq('blocked_id', userId).maybeSingle() : Promise.resolve(null),
    ])
    if (data.is_public && !ahead.error && ahead.count != null) setRank(ahead.count + 1)
    setFollowing(f && !f.error ? !!f.data : null)
    setBlocked(b && !b.error ? !!b.data : null)
  }, [userId])

  useEffect(() => { void load() }, [load])

  async function toggleFollow() {
    if (!me || !userId || following === null || busy) return
    setBusy(true)
    const { error } = following
      ? await supabase.from('user_follows').delete().eq('follower_id', me).eq('following_id', userId)
      : await supabase.from('user_follows').insert({ follower_id: me, following_id: userId })
    setBusy(false)
    if (error) { setToast('Could not update follow. Try again.'); return }
    setFollowing(!following)
  }

  async function toggleBlock() {
    if (!me || !userId || blocked === null || busy) return
    setBusy(true)
    const { error } = blocked
      ? await supabase.from('user_blocks').delete().eq('blocker_id', me).eq('blocked_id', userId)
      : await supabase.from('user_blocks').insert({ blocker_id: me, blocked_id: userId })
    setBusy(false)
    if (error) { setToast('Could not update block. Try again.'); return }
    setBlocked(!blocked)
    if (!blocked && following) {
      await supabase.from('user_follows').delete().eq('follower_id', me).eq('following_id', userId)
      setFollowing(false)
    }
  }

  const own = !!profile && profile.user_id === me
  const name = profile?.display_name || 'Player'
  const joined = profile?.created_at ? new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : null
  const pill = { minHeight: 48, borderRadius: 24, fontSize: 15, fontWeight: 700, cursor: 'pointer', flex: 1 } as const

  return (
    <>
      <TopBar title={profile ? name : 'Profile'} back backTo="/leaderboard" />
      <PageWrapper>
        {state === 'loading' && <p style={{ color: 'var(--text-muted)', textAlign: 'center', paddingTop: 40 }}>Loading…</p>}
        {state === 'error' && <ErrorState onRetry={() => void load()} />}
        {state === 'missing' && (
          <EmptyState icon={<PersonIcon size={40} color="var(--text-muted)" />} title="Profile not available" sub="This player is private or does not exist." />
        )}
        {state === 'ready' && profile && (
          <div style={{ maxWidth: 520, margin: '0 auto' }}>
            <div style={{ textAlign: 'center', padding: '12px 0 20px' }}>
              <span style={{ width: 96, height: 96, borderRadius: 48, background: 'var(--color-ink)', color: 'var(--color-paper)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 700 }}>
                {name.charAt(0).toUpperCase()}
              </span>
              <h2 style={{ fontSize: 26, fontWeight: 700, color: 'var(--text-primary)', marginTop: 8 }}>{name}</h2>
              <p className="font-mono" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.1em', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                Level {profile.level} / {getLevelTitle(profile.level)}
              </p>
              {joined && <p className="font-mono" style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>Joined {joined}</p>}
            </div>

            <LedgerCard style={{ display: 'flex', padding: '18px 8px' }}>
              <Stat value={compactXP(profile.total_xp)} label="XP" />
              {typeof profile.streak === 'number' && <Stat value={String(profile.streak)} label="Streak" />}
              <Stat value={rank ? `#${rank}` : '-'} label="Rank" />
            </LedgerCard>

            {!own && me && (following !== null || blocked !== null) && (
              <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                {following !== null && !blocked && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void toggleFollow()}
                    aria-pressed={following}
                    style={{ ...pill, border: 'none', background: following ? 'var(--text-primary)' : 'var(--accent)', color: following ? 'var(--surface-0)' : 'var(--text-primary)' }}
                  >
                    {following ? 'Following' : 'Follow'}
                  </button>
                )}
                {blocked !== null && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void toggleBlock()}
                    style={{ ...pill, border: '1.5px solid var(--text-primary)', background: 'transparent', color: 'var(--text-primary)' }}
                  >
                    {blocked ? 'Unblock' : 'Block'}
                  </button>
                )}
              </div>
            )}

            <p style={{ fontSize: 12, color: 'var(--text-secondary)', textAlign: 'center', marginTop: 18 }}>
              Only name, level, XP and rank are shared. Logs stay private.
            </p>
          </div>
        )}
      </PageWrapper>
      {toast && <Toast message={toast} kind="silent" onDone={() => setToast(null)} />}
    </>
  )
}
