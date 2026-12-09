import { unsubscribeFromPush } from '../lib/push'
import { clearUserLocalState } from '../lib/session'
import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Card } from '../components/ui/Card'
import { useXP } from '../hooks/useXP'
import { useUserName } from '../hooks/useUserName'
import { useStore } from '../store/useStore'
import { supabase } from '../lib/supabase'
import { ShieldIcon, ChevronIcon, ChevronLeftIcon } from '../components/ui/Icon'
import { prefersReducedMotion } from '../lib/motion'
import { Toast } from '../components/ui/Toast'
import { notificationsSupported } from '../lib/notifications'
import { toRoman } from '../lib/utils'
import { getPref, setPref } from '../lib/prefs'
import { PushNotificationsSection } from '../components/settings/PushNotificationsSection'
import { Chevron } from '../components/settings/SettingsParts'
import { AppearanceCard } from '../components/settings/AppearanceCard'
import { AdvancedCard } from '../components/settings/AdvancedCard'
import { SectionsCard } from '../components/settings/SectionsCard'
import { SoundCard } from '../components/settings/SoundCard'
import { RemindersCard } from '../components/settings/RemindersCard'
import { PrivacyCard } from '../components/settings/PrivacyCard'
import { ClaudeConnectorCard } from '../components/settings/ClaudeConnectorCard'
import { DataAccountCard } from '../components/settings/DataAccountCard'
import { NutritionCard } from '../components/settings/NutritionCard'
import { XpRatesCard } from '../components/settings/XpRatesCard'
import { VersionHistoryCard } from '../components/settings/VersionHistoryCard'
import { usePageTitle } from '../hooks/usePageTitle'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { PanelContext } from '../components/settings/panelContext'

const JUMPS = [
  { id: 'set-appearance', label: 'Appearance' },
  { id: 'set-sections', label: 'Sections' },
  { id: 'set-sound', label: 'Sound' },
  { id: 'set-notifications', label: 'Notifications' },
  { id: 'set-privacy', label: 'Privacy' },
  { id: 'set-data', label: 'Data' },
  { id: 'set-advanced', label: 'Advanced' },
]

const PANELS = [
  { id: 'appearance', label: 'Appearance' },
  { id: 'sections', label: 'Sections' },
  { id: 'sound', label: 'Sound' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'xp', label: 'XP rates' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'data', label: 'Data and account' },
  { id: 'advanced', label: 'Advanced' },
] as const
type PanelId = typeof PANELS[number]['id']

export function Settings() {
  usePageTitle('Settings')
  const desktop = useIsDesktop()
  const [panel, setPanel] = useState<PanelId>('appearance')
  const navigate = useNavigate()
  const { totalXP, level } = useXP()
  const userName      = useUserName()
  const resetStore    = useStore(s => s.reset)
  const storeAvatar   = useStore(s => s.avatarUrl)

  const [levelStyle, setLevelStyle] = useState<'number' | 'roman'>(
    () => getPref<'number' | 'roman'>('levelStyle', 'number')
  )
  const [soundOpen, setSoundOpen]       = useState(false)
  const [sectionsOpen, setSectionsOpen] = useState(false)
  const [dataOpen, setDataOpen]         = useState(false)
  const [notifOpen, setNotifOpen]       = useState(false)
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  function handleLevelStyle(style: 'number' | 'roman') {
    setLevelStyle(style)
    setPref('levelStyle', style)
  }

  function jumpTo(id: string) {
    const open: Record<string, (() => void) | undefined> = {
      'set-sections': () => setSectionsOpen(true),
      'set-sound': () => setSoundOpen(true),
      'set-notifications': () => setNotifOpen(true),
      'set-data': () => setDataOpen(true),
      'set-advanced': () => setAdvancedOpen(true),
    }
    open[id]?.()
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
    }, 50)
  }

  async function logout() {
    // drop this device's push subscription so the next person to sign in here does not inherit reminders
    await unsubscribeFromPush()
    await supabase.auth.signOut()
    await clearUserLocalState()
    resetStore()
    navigate('/login')
  }

  const noop = () => {}
  const legal = (
    <div className="flex justify-center gap-6 mt-4 mb-2">
      <button onClick={() => navigate('/terms')} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--text-muted)', fontSize: 12 }}>Terms</button>
      <button onClick={() => navigate('/privacy')} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--text-muted)', fontSize: 12 }}>Privacy Policy</button>
    </div>
  )

  if (desktop) {
    return (
      <PageWrapper>
        <h1 style={{ fontSize: 34, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>Settings</h1>
        <div style={{ display: 'flex', gap: 24, marginTop: 20, alignItems: 'flex-start' }}>
          <nav aria-label="Settings sections" style={{ width: 210, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 4, position: 'sticky', top: 24 }}>
            {PANELS.map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPanel(p.id)}
                aria-current={panel === p.id ? 'page' : undefined}
                style={{
                  textAlign: 'left', padding: '10px 14px', borderRadius: 12, border: 'none', cursor: 'pointer',
                  fontSize: 14, fontWeight: 700, color: 'var(--text-primary)',
                  background: panel === p.id ? 'var(--surface-1)' : 'transparent',
                }}
              >
                {p.label}
              </button>
            ))}
            <button onClick={logout} style={{ marginTop: 14, textAlign: 'left', padding: '10px 14px', borderRadius: 12, border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 14, fontWeight: 700, color: 'var(--red)' }}>Sign out</button>
            {legal}
          </nav>
          <PanelContext.Provider value>
            <div style={{ flex: 1, minWidth: 0, maxWidth: panel === 'xp' || panel === 'privacy' ? undefined : 760 }}>
              {panel === 'appearance' && <AppearanceCard level={level} levelStyle={levelStyle} onLevelStyle={handleLevelStyle} />}
              {panel === 'sections' && <SectionsCard open onToggleOpen={noop} />}
              {panel === 'sound' && <SoundCard open onToggleOpen={noop} />}
              {panel === 'notifications' && (
                <>
                  {notificationsSupported() && <RemindersCard open onToggleOpen={noop} />}
                  <PushNotificationsSection />
                </>
              )}
              {panel === 'xp' && <XpRatesCard />}
              {panel === 'privacy' && <PrivacyCard />}
              {panel === 'data' && (
                <>
                  <DataAccountCard open onToggleOpen={noop} onNotice={setNotice} />
                  <ClaudeConnectorCard />
                </>
              )}
              {panel === 'advanced' && (
                <>
                  <AdvancedCard onNotice={setNotice} />
                  <NutritionCard />
                  <VersionHistoryCard />
                </>
              )}
            </div>
          </PanelContext.Provider>
        </div>
        {notice && <Toast message={notice} kind="silent" onDone={() => setNotice(null)} />}
      </PageWrapper>
    )
  }

  const displayLevel = levelStyle === 'roman' ? toRoman(level) : String(level)

  return (
    <>
      <header
        className="fixed top-0 left-0 right-0 flex items-center px-4 py-3 z-40"
        style={{ background: 'var(--surface-0)', borderBottom: '1px solid var(--border-default)' }}
      >
        <button onClick={() => navigate(-1)} aria-label="Back" className="mr-2" style={{ color: 'var(--accent)', minWidth: 44, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer' }}><ChevronLeftIcon size={22} /></button>
        <span className="font-bold" style={{ color: 'var(--text-primary)', fontSize: 26, lineHeight: 1.1, letterSpacing: '-0.02em' }}>Settings</span>
      </header>

      <PageWrapper>

        {/* ── Profile summary — identity edits (name, avatar) live on Profile ── */}
        <Card className="mb-3" style={{ borderRadius: 18, boxShadow: 'none' }}>
          <button
            onClick={() => navigate('/profile')}
            className="w-full flex items-center gap-4 text-left"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
          >
            <div
              className="w-16 h-16 rounded-full overflow-hidden flex items-center justify-center text-2xl font-bold flex-shrink-0"
              style={{ background: storeAvatar ? 'transparent' : 'var(--accent)', color: 'var(--base-bg)' }}
            >
              {storeAvatar
                ? <img src={storeAvatar} alt="avatar" className="w-full h-full object-cover" />
                : (userName ? userName[0].toUpperCase() : '?')
              }
            </div>
            <div className="flex-1 min-w-0">
              <p style={{ color: "var(--text-primary)", fontWeight: 700, fontSize: "1.25rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{userName || '—'}</p>
              <p className="mt-0.5 font-mono" style={{ color: 'var(--accent)', fontSize: 12, letterSpacing: '0.04em' }}>
                Level {displayLevel} · {totalXP.toLocaleString()} XP
              </p>
              <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>Edit name & avatar on your Profile</p>
            </div>
            <span style={{ transform: 'rotate(-90deg)', display: 'flex', flexShrink: 0 }}>
              <ChevronIcon size={14} color="var(--text-muted)" />
            </span>
          </button>
        </Card>

        <nav aria-label="Jump to setting" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '4px 0 10px' }}>
          {JUMPS.map(j => (
            <button
              key={j.id}
              type="button"
              onClick={() => jumpTo(j.id)}
              style={{ minHeight: 36, padding: '0 14px', borderRadius: 18, background: 'transparent', border: '1.5px solid var(--border-default)', color: 'var(--text-primary)', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
            >
              {j.label}
            </button>
          ))}
        </nav>


        <AppearanceCard level={level} levelStyle={levelStyle} onLevelStyle={handleLevelStyle} />

        <SectionsCard open={sectionsOpen} onToggleOpen={() => setSectionsOpen(o => !o)} />

        <SoundCard open={soundOpen} onToggleOpen={() => setSoundOpen(o => !o)} />

        {/* ── Notifications (in-app + push, kept together) ─────────── */}
        <p className="section-label font-mono" style={{ margin: '14px 0 6px', letterSpacing: '0.12em', textTransform: 'uppercase' }}>Notifications</p>
        {notificationsSupported() && (
          <RemindersCard open={notifOpen} onToggleOpen={() => setNotifOpen(o => !o)} />
        )}

        {/* ── Push Notifications (Phase 5) ──────────────────────────── */}
        <PushNotificationsSection />

        <PrivacyCard />

        <ClaudeConnectorCard />

        <DataAccountCard open={dataOpen} onToggleOpen={() => setDataOpen(o => !o)} onNotice={setNotice} />

        {/* ── Advanced (rarely used) ───────────────────────────────── */}
        <Card id="set-advanced" className="mb-2" style={{ borderRadius: 18, boxShadow: 'none' }}>
          <button onClick={() => setAdvancedOpen(o => !o)} aria-expanded={advancedOpen} className="w-full flex items-center justify-between py-2" style={{ minHeight: 44 }}>
            <div className="text-left">
              <p className="font-mono" style={{ color: 'var(--text-secondary)', fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase' }}>Advanced</p>
              <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Layout, ring, install, nutrition, XP rates, version history</p>
            </div>
            <Chevron open={advancedOpen} />
          </button>
        </Card>
        {advancedOpen && (
          <>
          <AdvancedCard onNotice={setNotice} />

          <NutritionCard />

          <XpRatesCard />

          <VersionHistoryCard />

          </>
        )}

        {/* ── Legal ─────────────────────────────────────────────────── */}
        <div className="flex justify-center gap-6 mt-4 mb-2">
          <button
            onClick={() => navigate('/terms')}
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0,
              color: 'var(--text-muted)', fontSize: 12, display: 'flex', alignItems: 'center', gap: 5 }}
          >
            <ShieldIcon size={13} color="var(--text-muted)" />
            Terms of Service
          </button>
          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>·</span>
          <button
            onClick={() => navigate('/privacy')}
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0,
              color: 'var(--text-muted)', fontSize: 12, display: 'flex', alignItems: 'center', gap: 5 }}
          >
            <ShieldIcon size={13} color="var(--text-muted)" />
            Privacy Policy
          </button>
        </div>

        {/* ── Sign out ──────────────────────────────────────────────── */}
        <button onClick={logout} className="w-full py-3.5 rounded-xl font-semibold mt-2" style={{ background: 'color-mix(in srgb, var(--red) 10%, transparent)', color: 'var(--red)', border: '1px solid color-mix(in srgb, var(--red) 25%, transparent)' }}>
          Sign Out
        </button>

      {notice && <Toast message={notice} kind="silent" onDone={() => setNotice(null)} />}
      </PageWrapper>
    </>
  )
}
