import { useNavigate } from 'react-router-dom'
import { useState, type ReactNode } from 'react'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Card } from '../components/ui/Card'
import { useXP } from '../hooks/useXP'
import { useUserName } from '../hooks/useUserName'
import { useStore } from '../store/useStore'
import { XP_RATES } from '../lib/xp'
import { THEMES, saveTheme, loadTheme, isLightMode, setLightMode, applyTheme } from '../lib/theme'
import { supabase } from '../lib/supabase'
import { logAuditEvent } from '../lib/audit'
import { TrashIcon, DumbbellIcon, TrophyIcon, BookIcon, SkateIcon, RunIcon, GamepadIcon, MoonIcon, SunIcon, RulerIcon, TargetIcon, SwordIcon, CalendarIcon, ActivityIcon, StarIcon, DotsIcon, ShareIcon, SectionIcon, AmbientSceneIcon, ShieldIcon, BellIcon, ChevronIcon, UtensilsIcon, ChevronLeftIcon, ArrowUpIcon, ArrowDownIcon } from '../components/ui/Icon'
import { prefersReducedMotion } from '../lib/motion'
import { Toast } from '../components/ui/Toast'
import { getNotifPrefs, saveNotifPrefs, requestPermission, permissionGranted, notificationsSupported } from '../lib/notifications'
import { toRoman } from '../lib/utils'
import { getPref, setPref } from '../lib/prefs'
import { getNutritionProfile, setNutritionProfile, ACTIVITY_LABELS, type ActivityLevel } from '../lib/nutrition'
import { PushNotificationsSection } from '../components/settings/PushNotificationsSection'
import {
  SECTION_DEFS, DEFAULT_ORDER,
  loadSectionOrder, saveSectionOrder,
  loadHiddenSections, saveHiddenSections,
} from '../lib/sections'
import {
  sfxEnabled, setSFX, setAmbient, ambientPlaying,
  AMBIENT_SCENES, ambientScene, setAmbientSceneId,
  getAmbientForTheme, getAmbientVolume, setAmbientVolume,
} from '../lib/sounds'
import type { Theme } from '../lib/theme'
import { loadRingSegments, RING_SEGMENTS, type RingSegment } from '../lib/dailyRing'
import { loadNavLayout, saveNavLayout, type NavLayout } from '../lib/navGroups'
import type { SectionKey } from '../lib/sections'
import { usePageTitle } from '../hooks/usePageTitle'
import { resetTutorial } from '../lib/tutorial'
import { CHANGELOG, CURRENT_VERSION } from '../lib/changelog'

const C = 'var(--text-muted)'
const XP_BREAKDOWN: { label: string; icon: ReactNode; xp: string }[] = [
  { label: 'Per set logged',        icon: <DumbbellIcon  size={14} color={C} />, xp: `${XP_RATES.per_set} XP` },
  { label: 'Per workout day',       icon: <CalendarIcon  size={14} color={C} />, xp: `${XP_RATES.workout_day} XP` },
  { label: 'New personal record',   icon: <TrophyIcon    size={14} color={C} />, xp: `${XP_RATES.new_pr} XP` },
  { label: 'Book finished',         icon: <BookIcon      size={14} color={C} />, xp: `${XP_RATES.book_finished} XP` },
  { label: 'Per mile skated',       icon: <SkateIcon     size={14} color={C} />, xp: `${XP_RATES.skate_per_mile} XP` },
  { label: 'Per mile cardio',       icon: <RunIcon       size={14} color={C} />, xp: `${XP_RATES.cardio_per_mile} XP` },
  { label: 'Fortnite win',          icon: <GamepadIcon   size={14} color={C} />, xp: `${XP_RATES.fortnite_win} XP` },
  { label: 'Sleep logged',          icon: <MoonIcon      size={14} color={C} />, xp: `${XP_RATES.sleep_log} XP` },
  { label: 'Good sleep (7+ hrs)',   icon: <ActivityIcon  size={14} color={C} />, xp: `+${XP_RATES.sleep_quality_bonus} XP bonus` },
  { label: 'Mood check-in',         icon: <ActivityIcon  size={14} color={C} />, xp: `${XP_RATES.mood_log} XP` },
  { label: 'Body measurement',      icon: <RulerIcon     size={14} color={C} />, xp: `${XP_RATES.measurement_log} XP` },
  { label: 'Challenge completed',   icon: <SwordIcon     size={14} color={C} />, xp: 'Variable' },
  { label: 'Goal completed',        icon: <TargetIcon    size={14} color={C} />, xp: 'Variable' },
]

// All tables that hold user data. body_measurements is the correct table
// for weight/measurements — bodyweight_log does not exist (P0-5 fix).
const ALL_TABLES = [
  'lifting_log', 'skate_sessions', 'pr_history', 'books',
  'fortnite_games', 'challenges', 'sleep_log', 'to_read',
  'mood_log', 'body_measurements', 'cardio_sessions', 'goals',
  'basketball_sessions', 'pickleball_games', 'golf_rounds', 'disc_golf_rounds',
  'hiking_sessions', 'table_tennis_games', 'chess_games', 'pool_games',
  'volleyball_sessions', 'spikeball_games', 'water_log', 'meals',
]

function toCSV(rows: Record<string, unknown>[]): string {
  if (!rows.length) return ''
  const headers = Object.keys(rows[0])
  return [
    headers.join(','),
    ...rows.map(r => headers.map(h => JSON.stringify(r[h] ?? '')).join(',')),
  ].join('\n')
}

function triggerDownload(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  // Revoke after a tick so the browser has time to start the download (P2-9)
  setTimeout(() => URL.revokeObjectURL(url), 100)
}

const JUMPS = [
  { id: 'set-appearance', label: 'Appearance' },
  { id: 'set-sections', label: 'Sections' },
  { id: 'set-sound', label: 'Sound' },
  { id: 'set-notifications', label: 'Notifications' },
  { id: 'set-privacy', label: 'Privacy' },
  { id: 'set-data', label: 'Data' },
  { id: 'set-advanced', label: 'Advanced' },
]

function ThemeSwatch({ theme, active, onSelect }: { theme: Theme; active: boolean; onSelect: () => void }) {
  return (
    <button
      onClick={onSelect}
      title={theme.name}
      style={{
        display: 'flex', alignItems: 'center', gap: 7,
        padding: '5px 10px 5px 7px',
        borderRadius: 999,
        border: active ? `1.5px solid ${theme.accent}` : '1.5px solid var(--border-subtle)',
        background: active
          ? `color-mix(in srgb, ${theme.accent} 10%, var(--surface-1))`
          : 'var(--surface-1)',
        cursor: 'pointer',
        transition: 'border-color 0.15s, background 0.15s',
        boxShadow: active ? `0 0 0 2px ${theme.accent}28` : 'none',
        flexShrink: 0,
      }}
    >
      <span style={{
        width: 11, height: 11, borderRadius: '50%',
        background: theme.accent, flexShrink: 0,
        outline: `2px solid ${theme.accent}44`, outlineOffset: 1,
      }} />
      <span style={{
        fontSize: 11.5, fontWeight: active ? 600 : 500,
        color: active ? theme.accent : 'var(--text-secondary)',
        whiteSpace: 'nowrap',
      }}>{theme.name}</span>
    </button>
  )
}

export function Settings() {
  usePageTitle('Settings')
  const navigate = useNavigate()
  const { totalXP, level } = useXP()
  const userName      = useUserName()
  const resetStore    = useStore(s => s.reset)
  const storeAvatar   = useStore(s => s.avatarUrl)

  const [activeTheme, setActiveTheme]   = useState<Theme>(loadTheme)
  const [lightMode, setLightModeState]  = useState(isLightMode)
  const [levelStyle, setLevelStyle] = useState<'number' | 'roman'>(
    () => getPref<'number' | 'roman'>('levelStyle', 'number')
  )
  const [sectionOrder, setSectionOrder] = useState<SectionKey[]>(loadSectionOrder)
  const [hiddenSections, setHiddenSections] = useState<SectionKey[]>(loadHiddenSections)
  const [sfx, setSfxState]             = useState(sfxEnabled)
  const [ambient, setAmbientState]     = useState(ambientPlaying)
  const [activeScene, setActiveScene]  = useState(ambientScene)
  const [volume, setVolumeState]       = useState(getAmbientVolume)
  const [soundOpen, setSoundOpen]      = useState(false)
  const [levelOpen, setLevelOpen]      = useState(false)
  const [sectionsOpen, setSectionsOpen] = useState(false)
  const [ringSegs, setRingSegs] = useState<RingSegment[]>(loadRingSegments)
  const [navLayout, setNavLayout] = useState<NavLayout>(loadNavLayout)
  const [xpOpen, setXpOpen]           = useState(false)
  const [dataOpen, setDataOpen]        = useState(false)
  const [privacyOpen, setPrivacyOpen]  = useState(false)
  const [isOnLeaderboard, setIsOnLeaderboard] = useState<boolean | null>(null)
  const [deleteStep, setDeleteStep] = useState<'idle' | 'confirm' | 'type-email'>('idle')
  const [deleteEmailInput, setDeleteEmailInput] = useState('')
  const [accountEmail, setAccountEmail] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [notifOpen, setNotifOpen]       = useState(false)
  const [notifEnabled, setNotifEnabled] = useState(() => getNotifPrefs().enabled)
  const [notifTime, setNotifTime]       = useState(() => getNotifPrefs().time)
  const [notifPerm, setNotifPerm]       = useState(() => permissionGranted())
  const [changelogOpen, setChangelogOpen] = useState(false)
  const [nutritionOpen, setNutritionOpen] = useState(false)
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [themesOpen, setThemesOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [nutrition, setNutritionState] = useState(getNutritionProfile)

  function patchNutrition(patch: Partial<ReturnType<typeof getNutritionProfile>>) {
    setNutritionState(prev => ({ ...prev, ...patch }))
    setNutritionProfile(patch)
  }

  async function handleExportCSV() {
    setExporting(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setExporting(false); return }
    for (const table of ALL_TABLES) {
      const { data } = await supabase.from(table).select('*').eq('user_id', user.id)
      if (data?.length) {
        triggerDownload(`youxp_${table}.csv`, toCSV(data as Record<string, unknown>[]))
        await new Promise(r => setTimeout(r, 250))
      }
    }
    setExporting(false)
  }

  async function handleDeleteAccount() {
    setDeleting(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setDeleting(false); return }

    // Delete all user data first — only sign out if every delete succeeds (P0-4)
    const results = await Promise.all(
      ALL_TABLES.map(t => supabase.from(t).delete().eq('user_id', user.id))
    )
    // 42P01 = table missing (phase7 migration not run yet) — nothing to delete there
    const failed = results.filter(r => r.error && r.error.code !== '42P01')
    if (failed.length > 0) {
      console.error('[deleteAccount] Some deletions failed:', failed.map(r => r.error))
      setDeleting(false)
      setDeleteStep('idle')
      setNotice('Failed to delete some data. Please try again or contact support.')
      return
    }

    await logAuditEvent('account_delete')
    await supabase.auth.signOut()
    resetStore()
    navigate('/login')
  }

  function handleTheme(theme: Theme) {
    setActiveTheme(theme)
    saveTheme(theme)
    applyTheme(theme, lightMode)
    // Sync the highlighted scene to whatever the theme maps to
    const mapped = getAmbientForTheme(theme.id)
    if (ambientScene() !== mapped) setActiveScene(mapped)
  }

  function handleLevelStyle(style: 'number' | 'roman') {
    setLevelStyle(style)
    setPref('levelStyle', style)
  }

  function toggleHidden(key: SectionKey) {
    const next = hiddenSections.includes(key)
      ? hiddenSections.filter(k => k !== key)
      : [...hiddenSections, key]
    setHiddenSections(next)
    saveHiddenSections(next)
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

  function moveSection(key: SectionKey, dir: -1 | 1) {
    const idx = sectionOrder.indexOf(key)
    const next = [...sectionOrder]
    const swapIdx = idx + dir
    if (swapIdx < 0 || swapIdx >= next.length) return
    ;[next[idx], next[swapIdx]] = [next[swapIdx], next[idx]]
    setSectionOrder(next)
    saveSectionOrder(next)
  }

  function resetSections() {
    setSectionOrder(DEFAULT_ORDER)
    setHiddenSections([])
    saveSectionOrder(DEFAULT_ORDER)
    saveHiddenSections([])
  }

  async function logout() {
    await supabase.auth.signOut()
    resetStore()
    navigate('/login')
  }

  const displayLevel = levelStyle === 'roman' ? toRoman(level) : String(level)

  // Reusable chevron
  function Chevron({ open }: { open: boolean }) {
    return <span style={{ transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'rotate(0deg)', display: 'block', flexShrink: 0 }}><ChevronIcon size={14} color="var(--text-muted)" /></span>
  }

  // Reusable toggle pill
  function Toggle({ value, onToggle }: { value: boolean; onToggle: () => void }) {
    return (
      <button
        onClick={onToggle}
        className="relative rounded-full shrink-0"
        style={{
          width: 44, height: 26,
          background: value ? 'var(--accent)' : 'var(--border)',
          transition: 'background 0.2s ease',
        }}
      >
        <div style={{
          position: 'absolute', top: 3, left: value ? 21 : 3,
          width: 20, height: 20, borderRadius: '50%', background: '#fff',
          transition: 'left 0.2s cubic-bezier(0.34,1.56,0.64,1)',
          boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
        }} />
      </button>
    )
  }

  return (
    <>
      <header
        className="fixed top-0 left-0 right-0 flex items-center px-4 py-3 z-40"
        style={{ background: 'var(--nav-bg)', borderBottom: '1px solid var(--border-faint)' }}
      >
        <button onClick={() => navigate(-1)} aria-label="Back" className="mr-2" style={{ color: 'var(--accent)', minWidth: 44, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer' }}><ChevronLeftIcon size={22} /></button>
        <span className="text-2xl font-bold" style={{ color: 'var(--accent)' }}>Settings</span>
      </header>

      <PageWrapper>

        {/* ── Profile summary — identity edits (name, avatar) live on Profile ── */}
        <Card className="mb-2">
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
              <p className="mt-0.5" style={{ color: 'var(--accent)', fontSize: 13 }}>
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
              style={{ minHeight: 36, padding: '0 12px', borderRadius: 999, background: 'var(--input-bg)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
            >
              {j.label}
            </button>
          ))}
        </nav>

        {/* ── Appearance card ───────────────────────────────────────── */}
        <Card id="set-appearance" className="mb-2">

          {/* Theme picker — always visible grid */}
          <div className="py-2">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Color Theme</p>
                <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{activeTheme.name}</p>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {(themesOpen ? THEMES : THEMES.filter((t, i) => i < 11 || t.id === activeTheme.id)).map(t => (
                <ThemeSwatch key={t.id} theme={t} active={activeTheme.id === t.id} onSelect={() => handleTheme(t)} />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setThemesOpen(o => !o)}
              aria-expanded={themesOpen}
              style={{ marginTop: 8, minHeight: 44, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', fontSize: 12, fontWeight: 600 }}
            >
              {themesOpen ? 'Show fewer themes' : `Show all ${THEMES.length} themes`}
            </button>
          </div>

          {/* Light / Dark mode toggle */}
          <div className="flex items-center justify-between py-2 mt-1">
            <div className="flex items-center gap-3">
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}>
                {lightMode ? <SunIcon size={18} /> : <MoonIcon size={18} />}
              </span>
              <div>
                <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>
                  {lightMode ? 'Light Mode' : 'Dark Mode'}
                </p>
                <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                  {lightMode ? 'Light background, dark accent' : 'Dark background, vivid accent'}
                </p>
              </div>
            </div>
            <Toggle
              value={lightMode}
              onToggle={() => {
                const next = !lightMode
                setLightModeState(next)
                setLightMode(next)
                applyTheme(activeTheme, next)
              }}
            />
          </div>

          <div style={{ borderTop: '1px solid var(--border-faint)', margin: '2px 0' }} />

          {/* Level style row */}
          <button onClick={() => setLevelOpen(o => !o)} className="w-full flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><TrophyIcon size={18} color="var(--text-secondary)" /></span>
              <div className="text-left">
                <p className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Level Display</p>
                <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{levelStyle === 'roman' ? `Roman — ${toRoman(level)}` : `Numeric — ${level}`}</p>
              </div>
            </div>
            <Chevron open={levelOpen} />
          </button>
          {levelOpen && (
            <div className="pb-2 pop-in">
              <div className="flex gap-3">
                {(['number', 'roman'] as const).map(style => (
                  <button
                    key={style}
                    onClick={() => handleLevelStyle(style)}
                    className="flex-1 py-3 rounded-xl font-bold transition-all"
                    style={{
                      background: levelStyle === style ? 'var(--accent)' : 'var(--input-bg)',
                      color: levelStyle === style ? 'var(--base-bg)' : 'var(--text-muted)',
                      border: `1px solid ${levelStyle === style ? 'var(--accent)' : 'var(--border)'}`, fontSize: 20,
                    }}
                  >
                    {style === 'number' ? level : toRoman(level)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* ── Navigation layout ───────────────────────────────── */}
        <Card className="mb-2">
          <div className="flex items-center justify-between py-2 gap-3">
            <div>
              <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Navigation</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {navLayout === 'v2' ? 'Home, Train, Life, Stats, You' : 'Classic: your own section tabs'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => { const next = navLayout === 'v2' ? 'classic' : 'v2'; setNavLayout(next); saveNavLayout(next) }}
              className="text-xs font-semibold"
              style={{ padding: '10px 14px', borderRadius: 8, cursor: 'pointer', background: 'var(--accent-subtle)', border: '1px solid var(--accent-dim)', color: 'var(--accent)' }}
            >
              Switch to {navLayout === 'v2' ? 'classic' : 'new'}
            </button>
          </div>
        </Card>

        {/* ── Daily ring goals ───────────────────────────────── */}
        <Card className="mb-2">
          <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Daily ring goals</p>
          <p className="text-xs" style={{ color: 'var(--text-muted)', marginBottom: 8 }}>The ring closes when every selected goal is done.</p>
          <div className="flex gap-2">
            {RING_SEGMENTS.map(seg => {
              const on = ringSegs.includes(seg)
              return (
                <button
                  key={seg}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    const next = on ? ringSegs.filter(x => x !== seg) : [...ringSegs, seg]
                    if (next.length === 0) return
                    setRingSegs(next)
                    setPref('ringSegments', next)
                  }}
                  className="flex-1 text-xs font-semibold"
                  style={{
                    padding: '11px 0', borderRadius: 8, cursor: 'pointer', textTransform: 'capitalize',
                    background: on ? 'var(--accent-subtle)' : 'var(--input-bg)',
                    border: `1px solid ${on ? 'var(--accent)' : 'var(--border-default)'}`,
                    color: on ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  {seg}
                </button>
              )
            })}
          </div>
        </Card>

        {/* ── Dashboard sections card ───────────────────────────────── */}
        <Card id="set-sections" className="mb-2">
          <button onClick={() => setSectionsOpen(o => !o)} className="w-full flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><DumbbellIcon size={18} color="var(--text-secondary)" /></span>
              <div className="text-left">
                <p className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Dashboard Sections</p>
                <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                  {hiddenSections.length === 0 ? 'All visible' : `${hiddenSections.length} hidden`} · {sectionOrder.length} sections
                </p>
              </div>
            </div>
            <Chevron open={sectionsOpen} />
          </button>
          {sectionsOpen && (
            <div className="pb-1 pop-in">
              <p style={{ color: 'var(--text-muted)', fontSize: 11, lineHeight: 1.5, marginBottom: 10 }}>
                The top 4 visible sections appear in the bottom tab bar. Every section stays available in the side menu.
              </p>
              <div className="flex flex-col gap-2 mb-2">
                {sectionOrder.map((key, idx) => {
                  const def = SECTION_DEFS[key]
                  const isHidden = hiddenSections.includes(key)
                  return (
                    <div
                      key={key}
                      className="flex items-center gap-3 py-2 px-3 rounded-xl"
                      style={{ background: isHidden ? 'var(--border-faint)' : 'var(--input-bg)', opacity: isHidden ? 0.5 : 1 }}
                    >
                      <SectionIcon sectionKey={key} size={18} color="var(--text-secondary)" />
                      <span className="flex-1 font-medium text-sm" style={{ color: isHidden ? 'var(--text-tertiary)' : 'var(--text-primary)' }}>{def.label}</span>
                      <button type="button" aria-label={`Move ${def.label} up`} onClick={() => moveSection(key, -1)} disabled={idx === 0} style={{ width: 36, height: 36, borderRadius: 8, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: (idx === 0) ? 'var(--text-disabled)' : 'var(--text-secondary)', background: 'var(--border-faint)' }}><ArrowUpIcon size={16} /></button>
                      <button type="button" aria-label={`Move ${def.label} down`} onClick={() => moveSection(key, 1)} disabled={idx === sectionOrder.length - 1} style={{ width: 36, height: 36, borderRadius: 8, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: (idx === sectionOrder.length - 1) ? 'var(--text-disabled)' : 'var(--text-secondary)', background: 'var(--border-faint)' }}><ArrowDownIcon size={16} /></button>
                      <button type="button" onClick={() => toggleHidden(key)} className="rounded-lg flex items-center justify-center text-sm" style={{ minHeight: 36, padding: '0 10px', background: isHidden ? 'var(--border-faint)' : 'var(--border)' }}>
                        {isHidden ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  )
                })}
              </div>
              <button onClick={resetSections} className="w-full py-2 rounded-lg text-xs" style={{ color: 'var(--text-muted)', background: 'var(--input-bg)', border: '1px solid var(--border-faint)' }}>
                Reset to default order
              </button>
            </div>
          )}
        </Card>

        {/* ── Sound card ────────────────────────────────────────────── */}
        <Card id="set-sound" className="mb-2">
          <button onClick={() => setSoundOpen(o => !o)} className="w-full flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><ActivityIcon size={18} color="var(--text-secondary)" /></span>
              <div className="text-left">
                <p className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Sound</p>
                <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                  {[sfx && 'SFX', ambient && `Ambient · ${AMBIENT_SCENES.find(s => s.id === activeScene)?.name ?? ''}`].filter(Boolean).join(' · ') || 'All off'}
                </p>
              </div>
            </div>
            <Chevron open={soundOpen} />
          </button>

          {soundOpen && (
            <div className="pb-1 pop-in">
              {[
                { label: 'Sound Effects', sub: 'XP chimes, level-up, PR burst', icon: <ActivityIcon size={16} color="var(--accent)" /> as ReactNode, value: sfx, toggle: () => { const n = !sfx; setSfxState(n); setSFX(n) } },
                { label: 'Ambient', sub: 'Background soundscape', icon: <StarIcon size={16} color="var(--accent)" /> as ReactNode, value: ambient, toggle: () => { const n = !ambient; setAmbientState(n); setAmbient(n) } },
              ].map(row => (
                <div key={row.label} className="flex items-center justify-between py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
                  <div className="flex items-center gap-3">
                    <span style={{ width: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{row.icon}</span>
                    <div>
                      <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500 }}>{row.label}</p>
                      <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{row.sub}</p>
                    </div>
                  </div>
                  <Toggle value={row.value} onToggle={row.toggle} />
                </div>
              ))}

              {/* Volume */}
              <div className="flex items-center gap-3 py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
                <span style={{ width: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><ActivityIcon size={16} color="var(--text-tertiary)" /></span>
                <div className="flex-1">
                  <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500, marginBottom: 4 }}>Volume</p>
                  <input
                    type="range" min={0} max={1} step={0.01} value={volume}
                    onChange={e => { const v = parseFloat(e.target.value); setVolumeState(v); setAmbientVolume(v) }}
                    style={{
                      width: '100%',
                      background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${volume * 100}%, var(--surface-2) ${volume * 100}%, var(--surface-2) 100%)`,
                    }}
                  />
                </div>
                <span style={{ color: 'var(--text-muted)', fontSize: 11, minWidth: 28, textAlign: 'right' }}>{Math.round(volume * 100)}%</span>
              </div>

              {/* Scene picker */}
              <div style={{ borderTop: '1px solid var(--border-faint)', paddingTop: 12 }}>
                <p className="text-xs uppercase tracking-widest font-mono mb-2" style={{ color: 'var(--text-muted)' }}>Atmosphere</p>
                <div className="flex flex-col gap-1.5">
                  {AMBIENT_SCENES.map(scene => {
                    const isActive = activeScene === scene.id
                    return (
                      <button
                        key={scene.id}
                        onClick={() => { setActiveScene(scene.id); setAmbientSceneId(scene.id, ambient) }}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl transition-all text-left"
                        style={{
                          background: isActive ? 'var(--border)' : 'var(--input-bg)',
                          border: isActive ? '1px solid var(--accent)' : '1px solid var(--border-faint)',
                        }}
                      >
                        <span style={{ flexShrink: 0, minWidth: 36, display: 'flex', justifyContent: 'center' }}>
                          <AmbientSceneIcon id={scene.id} size={16} color="var(--accent)" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 600 }}>{scene.name}</p>
                          <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{scene.description}</p>
                        </div>
                        {isActive && <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--accent)', flexShrink: 0, animation: ambient ? 'glowPulse 2s ease-in-out infinite' : 'none' }} />}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* ── Notifications (in-app + push, kept together) ─────────── */}
        <p className="section-label" style={{ margin: '14px 0 6px' }}>Notifications</p>
        {notificationsSupported() && (
          <Card id="set-notifications" className="mb-2">
            <button onClick={() => setNotifOpen(o => !o)} className="w-full flex items-center justify-between py-2">
              <div className="flex items-center gap-3">
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><BellIcon size={18} color="var(--text-secondary)" /></span>
                <div className="text-left">
                  <p className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Reminders</p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                    {notifEnabled && notifPerm
                      ? `Daily reminder at ${notifTime}`
                      : notifEnabled && !notifPerm
                      ? 'Permission needed — tap to fix'
                      : 'Off'}
                  </p>
                </div>
              </div>
              <Chevron open={notifOpen} />
            </button>

            {notifOpen && (
              <div className="pb-1 pop-in">
                {/* Enable toggle */}
                <div className="flex items-center justify-between py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
                  <div className="flex items-center gap-3">
                    <span style={{ width: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><BellIcon size={16} color="var(--accent)" /></span>
                    <div>
                      <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500 }}>Daily log reminder</p>
                      <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Reminds you when you open the app near your chosen time</p>
                    </div>
                  </div>
                  <Toggle
                    value={notifEnabled}
                    onToggle={async () => {
                      if (!notifEnabled) {
                        const perm = await requestPermission()
                        const granted = perm === 'granted'
                        setNotifPerm(granted)
                        if (!granted) {
                          // Show friendly message but still save intent
                          setNotifEnabled(true)
                          saveNotifPrefs({ enabled: true, time: notifTime })
                          return
                        }
                      }
                      const next = !notifEnabled
                      setNotifEnabled(next)
                      saveNotifPrefs({ enabled: next, time: notifTime })
                    }}
                  />
                </div>

                {/* Permission warning */}
                {notifEnabled && !notifPerm && (
                  <div className="pop-in" style={{
                    margin: '0 0 8px', padding: '10px 12px', borderRadius: 10,
                    background: 'color-mix(in srgb, var(--accent) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--accent) 25%, transparent)',
                  }}>
                    <p style={{ color: 'var(--accent)', fontSize: 12, lineHeight: 1.5 }}>
                      Notification permission was denied. To enable reminders, allow notifications for this site in your browser settings, then toggle back on.
                    </p>
                  </div>
                )}

                {/* Time picker */}
                {notifEnabled && (
                  <div className="flex items-center justify-between py-2.5 pop-in" style={{ borderTop: '1px solid var(--border-faint)' }}>
                    <div className="flex items-center gap-3">
                      <span style={{ width: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CalendarIcon size={16} color="var(--text-muted)" /></span>
                      <div>
                        <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500 }}>Reminder time</p>
                        <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Open the app within 5 min to trigger it</p>
                      </div>
                    </div>
                    <input
                      type="time"
                      value={notifTime}
                      onChange={e => {
                        setNotifTime(e.target.value)
                        saveNotifPrefs({ enabled: notifEnabled, time: e.target.value })
                      }}
                      style={{
                        padding: '6px 10px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                        background: 'var(--input-bg)', border: '1px solid var(--border)',
                        color: 'var(--text-primary)', outline: 'none', flexShrink: 0,
                        colorScheme: 'dark',
                      }}
                    />
                  </div>
                )}
              </div>
            )}
          </Card>
        )}

        {/* ── Push Notifications (Phase 5) ──────────────────────────── */}
        <PushNotificationsSection />

        {/* ── Privacy card ─────────────────────────────────────────── */}
        <Card id="set-privacy" className="mb-2">
          <button
            onClick={async () => {
              if (!privacyOpen && isOnLeaderboard === null) {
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
              setPrivacyOpen(o => !o)
            }}
            className="w-full flex items-center justify-between py-2"
          >
            <div className="flex items-center gap-3">
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}>
                <ShieldIcon size={18} color="var(--text-secondary)" />
              </span>
              <div className="text-left">
                <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Privacy</p>
                <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Leaderboard · data visibility</p>
              </div>
            </div>
            <Chevron open={privacyOpen} />
          </button>

          {privacyOpen && (
            <div className="pb-1 pop-in">
              {/* Leaderboard visibility */}
              <div className="flex items-center justify-between py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Global leaderboard</p>
                  <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    {isOnLeaderboard
                      ? 'Your display name and XP are visible to other users.'
                      : 'You are not listed publicly.'}
                  </p>
                </div>
                <button
                  onClick={async () => {
                    const { data: { user } } = await supabase.auth.getUser()
                    if (!user) return
                    const next = !isOnLeaderboard
                    await supabase
                      .from('public_profiles')
                      .update({ is_public: next })
                      .eq('user_id', user.id)
                    setIsOnLeaderboard(next)
                  }}
                  style={{
                    width: 44, height: 26, borderRadius: 13, border: 'none', cursor: 'pointer', flexShrink: 0,
                    background: isOnLeaderboard ? 'var(--accent)' : 'var(--input-bg)',
                    position: 'relative', transition: 'background 0.2s ease',
                  }}
                >
                  <span style={{
                    position: 'absolute', top: 3, left: isOnLeaderboard ? 21 : 3,
                    width: 20, height: 20, borderRadius: '50%', background: '#fff',
                    transition: 'left 0.2s ease', boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                  }} />
                </button>
              </div>

              {/* What's always private */}
              <div className="py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
                <p className="text-xs font-bold mb-2" style={{ color: 'var(--text-muted)', letterSpacing: '0.08em', textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}>Always private</p>
                {[
                  'Workout logs & personal records',
                  'Sleep, mood & water data',
                  'Goals & challenges',
                  'Game stats & scores',
                ].map(item => (
                  <div key={item} className="flex items-center gap-2 mb-1.5">
                    <ShieldIcon size={12} color="var(--text-muted)" />
                    <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{item}</p>
                  </div>
                ))}
              </div>

              {/* Link to full leaderboard settings */}
              <div className="py-2" style={{ borderTop: '1px solid var(--border-faint)' }}>
                <button
                  onClick={() => { window.location.href = '/leaderboard' }}
                  style={{ fontSize: 12, color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  Manage display name & leaderboard profile →
                </button>
              </div>
            </div>
          )}
        </Card>

        {/* ── Data & account card ───────────────────────────────────── */}
        <Card id="set-data" className="mb-2">
          <button onClick={() => setDataOpen(o => !o)} className="w-full flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><DotsIcon size={18} color="var(--text-secondary)" /></span>
              <div className="text-left">
                <p className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Data & Account</p>
                <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Export, delete · YouXP</p>
              </div>
            </div>
            <Chevron open={dataOpen} />
          </button>
          {dataOpen && (
            <div className="pb-1 pop-in">
              <div
                className="flex items-center justify-between py-2.5 cursor-pointer"
                style={{ borderTop: '1px solid var(--border-faint)' }}
                onClick={!exporting ? handleExportCSV : undefined}
              >
                <div className="flex items-center gap-3">
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><ShareIcon size={16} color="var(--text-muted)" /></span>
                  <span style={{ color: "var(--text-primary)", fontSize: "0.875rem" }}>{exporting ? 'Exporting...' : 'Export data as CSV'}</span>
                </div>
                <span style={{ color: 'var(--text-muted)' }}>›</span>
              </div>

              <div
                className="flex items-center justify-between py-2.5 cursor-pointer"
                style={{ borderTop: '1px solid var(--border-faint)' }}
                onClick={() => { resetTutorial(); window.dispatchEvent(new Event('tutorial-reset')) }}
              >
                <div className="flex items-center gap-3">
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><GamepadIcon size={16} color="var(--text-muted)" /></span>
                  <span style={{ color: "var(--text-primary)", fontSize: "0.875rem" }}>Restart app tutorial</span>
                </div>
                <span style={{ color: 'var(--text-muted)' }}>›</span>
              </div>

              {deleteStep === 'idle' ? (
                <div
                  className="flex items-center justify-between py-2.5 cursor-pointer"
                  style={{ borderTop: '1px solid var(--border-faint)' }}
                  onClick={async () => {
                    const { data: { user } } = await supabase.auth.getUser()
                    setAccountEmail(user?.email ?? '')
                    setDeleteEmailInput('')
                    setDeleteStep('confirm')
                  }}
                >
                  <div className="flex items-center gap-3">
                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><TrashIcon size={16} color="#E94560" /></span>
                    <span style={{ color: 'var(--red)', fontSize: 14 }}>Delete account &amp; all data</span>
                  </div>
                  <span style={{ color: 'var(--text-muted)' }}>›</span>
                </div>
              ) : deleteStep === 'confirm' ? (
                <div className="py-3" style={{ borderTop: '1px solid var(--border-faint)' }}>
                  <p className="text-sm mb-1 font-bold" style={{ color: 'var(--red)' }}>Permanently delete your account?</p>
                  <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>All workouts, logs, XP, and settings will be erased forever. This cannot be undone.</p>
                  <div className="flex gap-2">
                    <button onClick={() => setDeleteStep('idle')} className="flex-1 py-2.5 rounded-xl text-sm font-semibold" style={{ background: 'var(--input-bg)', color: 'var(--text-muted)', border: 'none', cursor: 'pointer' }}>Cancel</button>
                    <button onClick={() => setDeleteStep('type-email')} className="flex-1 py-2.5 rounded-xl text-sm font-bold" style={{ background: 'color-mix(in srgb, var(--red) 15%, transparent)', color: 'var(--red)', border: '1px solid color-mix(in srgb, var(--red) 35%, transparent)', cursor: 'pointer' }}>
                      Continue
                    </button>
                  </div>
                </div>
              ) : (
                <div className="py-3" style={{ borderTop: '1px solid var(--border-faint)' }}>
                  <p className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>
                    Type your account email to confirm:
                  </p>
                  <input
                    type="email"
                    value={deleteEmailInput}
                    onChange={e => setDeleteEmailInput(e.target.value)}
                    placeholder={accountEmail || 'your@email.com'}
                    style={{
                      width: '100%', padding: '9px 12px', borderRadius: 8, marginBottom: 10,
                      background: 'var(--input-bg)', border: '1px solid var(--border)',
                      color: 'var(--text-primary)', fontSize: 13, outline: 'none', boxSizing: 'border-box',
                    }}
                  />
                  <div className="flex gap-2">
                    <button onClick={() => setDeleteStep('idle')} className="flex-1 py-2.5 rounded-xl text-sm font-semibold" style={{ background: 'var(--input-bg)', color: 'var(--text-muted)', border: 'none', cursor: 'pointer' }}>Cancel</button>
                    <button
                      onClick={handleDeleteAccount}
                      disabled={deleting || deleteEmailInput.toLowerCase() !== accountEmail.toLowerCase()}
                      className="flex-1 py-2.5 rounded-xl text-sm font-bold"
                      style={{
                        background: 'color-mix(in srgb, var(--red) 15%, transparent)',
                        color: 'var(--red)',
                        border: '1px solid color-mix(in srgb, var(--red) 35%, transparent)',
                        cursor: deleting || deleteEmailInput.toLowerCase() !== accountEmail.toLowerCase() ? 'not-allowed' : 'pointer',
                        opacity: deleteEmailInput.toLowerCase() !== accountEmail.toLowerCase() ? 0.5 : 1,
                      }}
                    >
                      {deleting ? 'Deleting…' : 'Delete forever'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* ── Advanced (rarely used) ───────────────────────────────── */}
        <Card id="set-advanced" className="mb-2">
          <button onClick={() => setAdvancedOpen(o => !o)} aria-expanded={advancedOpen} className="w-full flex items-center justify-between py-2" style={{ minHeight: 44 }}>
            <div className="text-left">
              <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Advanced</p>
              <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Nutrition profile, XP rates, version history</p>
            </div>
            <Chevron open={advancedOpen} />
          </button>
        </Card>
        {advancedOpen && (
          <>
        {/* ── Nutrition profile card ───────────────────────────────── */}
        <Card className="mb-2">
          <button onClick={() => setNutritionOpen(o => !o)} className="w-full flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><UtensilsIcon size={18} color="var(--text-secondary)" /></span>
              <div className="text-left">
                <p className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Nutrition Profile</p>
                <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                  {nutrition.goal}
                  {nutrition.height_in && nutrition.age && nutrition.sex
                    ? ` · ${Math.floor(nutrition.height_in / 12)}'${nutrition.height_in % 12} · ${nutrition.age} · ${nutrition.sex}`
                    : ' · not set up'}
                </p>
              </div>
            </div>
            <Chevron open={nutritionOpen} />
          </button>

          {nutritionOpen && (
            <div className="pb-1 pop-in">
              {/* Height */}
              <div className="flex items-center justify-between py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
                <div className="flex items-center gap-3">
                  <span style={{ width: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><RulerIcon size={16} color="var(--text-muted)" /></span>
                  <div>
                    <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500 }}>Height</p>
                    <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Inches — e.g. 72 = 6'0</p>
                  </div>
                </div>
                <input
                  type="number"
                  inputMode="numeric"
                  value={nutrition.height_in ?? ''}
                  onChange={e => patchNutrition({ height_in: e.target.value === '' ? null : Number(e.target.value) })}
                  placeholder="72"
                  className="font-mono"
                  style={{
                    width: 72, padding: '6px 10px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                    background: 'var(--input-bg)', border: '1px solid var(--border)',
                    color: 'var(--text-primary)', outline: 'none', textAlign: 'right', flexShrink: 0,
                  }}
                />
              </div>

              {/* Age */}
              <div className="flex items-center justify-between py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
                <div className="flex items-center gap-3">
                  <span style={{ width: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CalendarIcon size={16} color="var(--text-muted)" /></span>
                  <div>
                    <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500 }}>Age</p>
                    <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Years</p>
                  </div>
                </div>
                <input
                  type="number"
                  inputMode="numeric"
                  value={nutrition.age ?? ''}
                  onChange={e => patchNutrition({ age: e.target.value === '' ? null : Number(e.target.value) })}
                  placeholder="30"
                  className="font-mono"
                  style={{
                    width: 72, padding: '6px 10px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                    background: 'var(--input-bg)', border: '1px solid var(--border)',
                    color: 'var(--text-primary)', outline: 'none', textAlign: 'right', flexShrink: 0,
                  }}
                />
              </div>

              {/* Sex */}
              <div className="py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
                <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500, marginBottom: 8 }}>Sex</p>
                <div className="flex gap-3">
                  {(['male', 'female'] as const).map(s => (
                    <button
                      key={s}
                      onClick={() => patchNutrition({ sex: s })}
                      className="flex-1 py-2 rounded-xl font-semibold text-sm capitalize"
                      style={{
                        background: nutrition.sex === s ? 'var(--accent)' : 'var(--input-bg)',
                        color: nutrition.sex === s ? 'var(--base-bg)' : 'var(--text-muted)',
                        border: `1px solid ${nutrition.sex === s ? 'var(--accent)' : 'var(--border)'}`,
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Activity level */}
              <div className="py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
                <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500, marginBottom: 8 }}>Activity level</p>
                <select
                  value={nutrition.activity}
                  onChange={e => patchNutrition({ activity: e.target.value as ActivityLevel })}
                  style={{
                    width: '100%', padding: '9px 12px', borderRadius: 8,
                    background: 'var(--input-bg)', border: '1px solid var(--border)',
                    color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, outline: 'none',
                  }}
                >
                  {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map(key => (
                    <option key={key} value={key}>{ACTIVITY_LABELS[key]}</option>
                  ))}
                </select>
              </div>

              {/* Goal */}
              <div className="py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
                <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500, marginBottom: 8 }}>Goal</p>
                <div className="flex gap-2">
                  {(['bulk', 'cut', 'maintain'] as const).map(g => (
                    <button
                      key={g}
                      onClick={() => patchNutrition({ goal: g })}
                      className="flex-1 py-2 rounded-xl font-semibold text-sm capitalize"
                      style={{
                        background: nutrition.goal === g ? 'var(--accent)' : 'var(--input-bg)',
                        color: nutrition.goal === g ? 'var(--base-bg)' : 'var(--text-muted)',
                        border: `1px solid ${nutrition.goal === g ? 'var(--accent)' : 'var(--border)'}`,
                      }}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bulk surplus */}
              <div className="flex items-center justify-between py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
                <div>
                  <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500 }}>Bulk surplus</p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Calories added on top of TDEE</p>
                </div>
                <input
                  type="number"
                  inputMode="numeric"
                  value={nutrition.bulkSurplus}
                  onChange={e => patchNutrition({ bulkSurplus: e.target.value === '' ? 0 : Number(e.target.value) })}
                  className="font-mono"
                  style={{
                    width: 80, padding: '6px 10px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                    background: 'var(--input-bg)', border: '1px solid var(--border)',
                    color: 'var(--text-primary)', outline: 'none', textAlign: 'right', flexShrink: 0,
                  }}
                />
              </div>

              {/* Cut deficit */}
              <div className="flex items-center justify-between py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
                <div>
                  <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500 }}>Cut deficit</p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Calories subtracted from TDEE</p>
                </div>
                <input
                  type="number"
                  inputMode="numeric"
                  value={nutrition.cutDeficit}
                  onChange={e => patchNutrition({ cutDeficit: e.target.value === '' ? 0 : Number(e.target.value) })}
                  className="font-mono"
                  style={{
                    width: 80, padding: '6px 10px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                    background: 'var(--input-bg)', border: '1px solid var(--border)',
                    color: 'var(--text-primary)', outline: 'none', textAlign: 'right', flexShrink: 0,
                  }}
                />
              </div>

              {/* Protein target */}
              <div className="flex items-center justify-between py-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
                <div>
                  <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", fontWeight: 500 }}>Protein target</p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>Grams per lb bodyweight</p>
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  step={0.1}
                  value={nutrition.proteinPerLb}
                  onChange={e => patchNutrition({ proteinPerLb: e.target.value === '' ? 0 : Number(e.target.value) })}
                  className="font-mono"
                  style={{
                    width: 80, padding: '6px 10px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                    background: 'var(--input-bg)', border: '1px solid var(--border)',
                    color: 'var(--text-primary)', outline: 'none', textAlign: 'right', flexShrink: 0,
                  }}
                />
              </div>

              <div className="pt-2.5" style={{ borderTop: '1px solid var(--border-faint)' }}>
                <p style={{ color: 'var(--text-muted)', fontSize: 11, lineHeight: 1.5 }}>
                  When a body-fat % is logged in Measurements, the calorie formula uses it directly (Katch-McArdle) and height/age/sex are not needed. Otherwise these fields are required for the fallback formula.
                </p>
              </div>
            </div>
          )}
        </Card>

        {/* ── XP Rates card ─────────────────────────────────────────── */}
        <Card className="mb-2">
          <button onClick={() => setXpOpen(o => !o)} className="w-full flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><ActivityIcon size={18} color="var(--text-secondary)" /></span>
              <div className="text-left">
                <p className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>XP Rates</p>
                <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>How XP is earned per activity</p>
              </div>
            </div>
            <Chevron open={xpOpen} />
          </button>
          {xpOpen && (
            <div className="pb-1 pop-in">
              {XP_BREAKDOWN.map(r => (
                <div key={r.label} className="flex items-center justify-between py-2" style={{ borderTop: '1px solid var(--border-faint)' }}>
                  <div className="flex items-center gap-2">
                    <span>{r.icon}</span>
                    <span className="text-sm" style={{ color: 'var(--text-muted)' }}>{r.label}</span>
                  </div>
                  <span className="font-bold" style={{ color: 'var(--accent)', fontSize: 13 }}>{r.xp}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* ── Version history card ─────────────────────────────────── */}
        <Card className="mb-2">
          <button onClick={() => setChangelogOpen(o => !o)} className="w-full flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><StarIcon size={18} color="var(--text-secondary)" /></span>
              <div className="text-left">
                <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Version History</p>
                <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{CURRENT_VERSION} · {CHANGELOG.length} releases</p>
              </div>
            </div>
            <Chevron open={changelogOpen} />
          </button>
          {changelogOpen && (
            <div className="pb-2 pop-in" style={{ borderTop: '1px solid var(--border-faint)', paddingTop: 12 }}>
              {CHANGELOG.map((entry, idx) => (
                <div key={entry.version} style={{
                  marginBottom: idx < CHANGELOG.length - 1 ? 16 : 0,
                  paddingLeft: 12,
                  borderLeft: idx === 0
                    ? '2px solid var(--accent)'
                    : '2px solid var(--border-subtle)',
                }}>
                  <div className="flex items-center gap-2 mb-1">
                    <span style={{
                      fontSize: 12, fontWeight: 700,
                      color: idx === 0 ? 'var(--accent)' : 'var(--text-primary)',
                      letterSpacing: '0.02em',
                    }}>{entry.version}</span>
                    <span style={{
                      fontSize: 11, fontWeight: 600, padding: '1px 7px', borderRadius: 999,
                      background: idx === 0
                        ? 'color-mix(in srgb, var(--accent) 14%, transparent)'
                        : 'var(--surface-2)',
                      color: idx === 0 ? 'var(--accent)' : 'var(--text-muted)',
                      textTransform: 'uppercase', fontFamily: 'var(--font-mono)', letterSpacing: '0.06em',
                    }}>{entry.label}</span>
                    {idx === 0 && (
                      <span style={{
                        fontSize: 11, fontWeight: 700, padding: '1px 6px', borderRadius: 999,
                        background: 'var(--accent)', color: 'var(--base-bg)',
                        textTransform: 'uppercase', fontFamily: 'var(--font-mono)', letterSpacing: '0.08em',
                      }}>Current</span>
                    )}
                  </div>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                    {entry.items.map(item => (
                      <li key={item} className="flex items-start gap-1.5 mb-0.5">
                        <span style={{ color: 'var(--text-tertiary)', fontSize: 11, marginTop: 1.5, flexShrink: 0 }}>·</span>
                        <span style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </Card>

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
          <span style={{ color: 'var(--text-dim)', fontSize: 12 }}>·</span>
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
