import { useEffect, useState } from 'react'
import { usePanelForced } from './panelContext'
import { ShieldIcon, ChevronRightIcon } from '../ui/Icon'
import { supabase } from '../../lib/supabase'
import { useStore } from '../../store/useStore'
import { getPref, setPref } from '../../lib/prefs'
import { Toggle } from './SettingsParts'
import { FollowLists } from './FollowLists'
import { LedgerCard, CardHead, Row, MONO_LABEL } from './ledgerParts'

const FORCED_CARD = { background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 20, boxSizing: 'border-box' } as const

export function PrivacyCard() {
  const forced = usePanelForced()
  const [privacyLocal, setPrivacyOpen]  = useState(false)
  const privacyOpen = forced || privacyLocal
  const [isOnLeaderboard, setIsOnLeaderboard] = useState<boolean | null>(null)
  const [allowFollows, setAllowFollows] = useState<boolean>(() => getPref<boolean>('allowFollows', true))
  const [manage, setManage] = useState(false)
  const [blockedCount, setBlockedCount] = useState<number | null>(null)
  const [rank, setRank] = useState<number | null>(null)
  const userName = useStore(s => s.userName)
  const avatarUrl = useStore(s => s.avatarUrl)
  const level = useStore(s => s.level)
  const totalXP = useStore(s => s.totalXP)

  async function toggleLeaderboard() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const next = !isOnLeaderboard
    await supabase
      .from('public_profiles')
      .update({ is_public: next })
      .eq('user_id', user.id)
    setIsOnLeaderboard(next)
  }

  async function toggleFollows() {
    const next = !allowFollows
    setAllowFollows(next)
    setPref('allowFollows', next)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    // Best effort: silently ignored until the allow_follows column migration has run.
    await supabase.from('public_profiles').update({ allow_follows: next }).eq('user_id', user.id)
  }

  async function loadPublic() {
    if (isOnLeaderboard === null) {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data } = await supabase
          .from('public_profiles')
          .select('is_public')
          .eq('user_id', user.id)
          .maybeSingle()
        setIsOnLeaderboard(data?.is_public ?? false)
        const { count, error } = await supabase.from('user_blocks').select('blocked_id', { count: 'exact', head: true }).eq('blocker_id', user.id)
        setBlockedCount(error ? null : count ?? 0)
        const ahead = await supabase.from('public_profiles').select('user_id', { count: 'exact', head: true }).eq('is_public', true).gt('total_xp', totalXP)
        setRank(ahead.error || !data?.is_public ? null : (ahead.count ?? 0) + 1)
      }
    }
  }

  async function handleOpen() {
    if (!privacyOpen) await loadPublic()
    setPrivacyOpen(o => !o)
  }

  useEffect(() => { if (forced) void loadPublic() }, [forced]) // eslint-disable-line react-hooks/exhaustive-deps

  const rows = (
    <>
      <Row
        label={forced ? 'Show me on the leaderboard' : 'Global leaderboard'}
        sub={forced ? 'Name, level and XP only' : isOnLeaderboard ? 'Your display name and XP are visible to other users.' : 'You are not listed publicly.'}
        right={<Toggle value={!!isOnLeaderboard} onToggle={() => { void toggleLeaderboard() }} />}
      />
      <Row label="Allow follows" sub="Friends can follow you" right={<Toggle value={allowFollows} onToggle={() => { void toggleFollows() }} />} />
      <Row
        last={!manage}
        label="Blocked people"
        sub={blockedCount === null ? 'People you block cannot follow you' : blockedCount === 0 ? 'None' : `${blockedCount} blocked`}
        onClick={() => setManage(m => !m)}
        right={<span className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{manage ? 'Done' : 'Manage'}</span>}
      />
      {manage && <div className="pop-in" style={{ paddingBottom: 8 }}><FollowLists /></div>}
    </>
  )

  if (forced) {
    const initial = (userName || '?')[0]?.toUpperCase()
    return (
      <div id="set-privacy" style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
        <div style={{ flex: 1.2, minWidth: 0 }}>
          <div style={{ ...FORCED_CARD, padding: '4px 20px' }}>{rows}</div>
          <div style={{ ...FORCED_CARD, marginTop: 14 }}>
            <p className="font-mono" style={{ ...MONO_LABEL, marginBottom: 8 }}>Always private</p>
            {['Workout logs & personal records', 'Sleep, mood & water data', 'Goals & challenges', 'Game stats & scores'].map(item => (
              <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 28 }}>
                <ShieldIcon size={14} color="var(--text-secondary)" />
                <p style={{ fontSize: 13, color: 'var(--text-primary)' }}>{item}</p>
              </div>
            ))}
          </div>
          <Row last label="Manage leaderboard profile" sub="Display name and visibility" onClick={() => { window.location.href = '/leaderboard' }} right={<ChevronRightIcon size={18} color="var(--text-secondary)" />} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={FORCED_CARD}>
            <p className="font-mono" style={MONO_LABEL}>What others see</p>
            <div style={{ textAlign: 'center', marginTop: 10 }}>
              <span style={{ width: 64, height: 64, borderRadius: 32, background: 'var(--text-primary)', color: 'var(--surface-0)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, fontWeight: 700, overflow: 'hidden' }}>
                {avatarUrl ? <img src={avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initial}
              </span>
              <p style={{ fontSize: 20, fontWeight: 700, marginTop: 6, color: 'var(--text-primary)' }}>{userName || 'You'}</p>
              <p className="font-mono" style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>
                LEVEL {level} / {totalXP.toLocaleString()} XP{rank ? ` / RANK ${rank}` : ''}
              </p>
            </div>
            <p style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', marginTop: 12, textAlign: 'center' }}>
              {isOnLeaderboard === false ? 'You are hidden. Nobody sees this card. ' : ''}Your logs are never shown.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <LedgerCard id="set-privacy">
      <CardHead title="Privacy" sub="Who sees you" open={privacyOpen} onClick={() => { void handleOpen() }} last={false} />

      {privacyOpen && (
        <div className="pop-in" style={{ paddingBottom: 8 }}>
          {rows}

          <div style={{ padding: '14px 0', borderBottom: '1px solid var(--border-default)' }}>
            <p className="font-mono" style={{ ...MONO_LABEL, marginBottom: 8 }}>Always private</p>
            {[
              'Workout logs & personal records',
              'Sleep, mood & water data',
              'Goals & challenges',
              'Game stats & scores',
            ].map(item => (
              <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 28 }}>
                <ShieldIcon size={14} color="var(--text-secondary)" />
                <p style={{ fontSize: 13, color: 'var(--text-primary)' }}>{item}</p>
              </div>
            ))}
          </div>

          <Row
            last
            label="Manage leaderboard profile"
            sub="Display name and visibility"
            onClick={() => { window.location.href = '/leaderboard' }}
            right={<ChevronRightIcon size={18} color="var(--text-secondary)" />}
          />
        </div>
      )}
    </LedgerCard>
  )
}
