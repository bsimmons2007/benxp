import { useEffect, useState } from 'react'
import { usePanelForced } from './panelContext'
import { ShieldIcon, ChevronRightIcon } from '../ui/Icon'
import { supabase } from '../../lib/supabase'
import { Toggle } from './SettingsParts'
import { FollowLists } from './FollowLists'
import { LedgerCard, CardHead, Row, MONO_LABEL } from './ledgerParts'

export function PrivacyCard() {
  const forced = usePanelForced()
  const [privacyLocal, setPrivacyOpen]  = useState(false)
  const privacyOpen = forced || privacyLocal
  const [isOnLeaderboard, setIsOnLeaderboard] = useState<boolean | null>(null)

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
      }
    }
  }

  async function handleOpen() {
    if (!privacyOpen) await loadPublic()
    setPrivacyOpen(o => !o)
  }

  useEffect(() => { if (forced) void loadPublic() }, [forced]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <LedgerCard id="set-privacy">
      <CardHead title="Privacy" sub="Who sees you" open={privacyOpen} onClick={() => { void handleOpen() }} last={false} />

      {privacyOpen && (
        <div className="pop-in" style={{ paddingBottom: 8 }}>
          <Row
            label="Global leaderboard"
            sub={isOnLeaderboard ? 'Your display name and XP are visible to other users.' : 'You are not listed publicly.'}
            right={<Toggle value={!!isOnLeaderboard} onToggle={() => { void toggleLeaderboard() }} />}
          />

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

          <FollowLists />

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
