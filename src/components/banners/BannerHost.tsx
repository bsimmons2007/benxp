import { useCallback, useEffect, useMemo, useState } from 'react'
import { useStore } from '../../store/useStore'
import { useNavStore } from '../../store/useNavStore'
import { useAchievements } from '../../hooks/useAchievements'
import { isTutorialDone } from '../../lib/tutorial'
import { localDateStr } from '../../lib/utils'
import { BadgeIcon, BellIcon, RefreshCwIcon } from '../ui/Icon'
import { SmartphoneIcon } from '../ui/IconExtras'
import { InstallSheet, isIOS, isStandalone } from '../settings/InstallSheet'
import { BannerCard, AchievementCard } from './Banner'

// Global host for the calm Ledger banners (mount once near the app root):
//  - achievement toast when a new badge is earned
//  - update ready (a new service worker took control of an open tab)
//  - evening "nothing logged yet" reminder
//  - install prompt (beforeinstallprompt, or iOS Add to Home Screen steps)
// Also loads XP rate overrides (module side effect) so edited rates apply from first paint.
import '../../lib/xpRateOverrides'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DAY = 24 * 60 * 60 * 1000
const INSTALL_KEY = 'youxp-install-dismissed'
const REMINDER_KEY = 'youxp-reminder-banner-day'
const seenKey = (uid: string) => `youxp-seen-badges-${uid}`

export function BannerHost() {
  const userId = useStore(s => s.userId)
  const initialized = useStore(s => s.initialized)
  const totalXP = useStore(s => s.totalXP)
  const activity = useStore(s => s.recentActivity)
  const openQuickLog = useNavStore(s => s.openQuickLog)
  const { badges, loading: badgesLoading } = useAchievements()

  // ── Achievement toasts ──
  const [badgeQueue, setBadgeQueue] = useState<string[]>([])
  useEffect(() => {
    if (!userId || badgesLoading) return
    const earned = badges.filter(b => b.earned).map(b => b.id)
    let seen: string[] | null = null
    try { seen = JSON.parse(localStorage.getItem(seenKey(userId)) ?? 'null') } catch { seen = null }
    if (!Array.isArray(seen)) {
      // First run on this device: record what is already earned without celebrating the backlog.
      try { localStorage.setItem(seenKey(userId), JSON.stringify(earned)) } catch { /* quota */ }
      return
    }
    const fresh = earned.filter(id => !seen!.includes(id))
    if (fresh.length === 0) return
    try { localStorage.setItem(seenKey(userId), JSON.stringify([...seen, ...fresh])) } catch { /* quota */ }
    setBadgeQueue(q => [...q, ...fresh])
  }, [badges, badgesLoading, userId])

  const currentBadge = badgeQueue[0] ? badges.find(b => b.id === badgeQueue[0]) : undefined
  useEffect(() => {
    if (badgeQueue.length === 0) return
    if (!currentBadge) { setBadgeQueue(q => q.slice(1)); return }
    const t = setTimeout(() => setBadgeQueue(q => q.slice(1)), 5000)
    return () => clearTimeout(t)
  }, [badgeQueue, currentBadge])

  // ── Update ready ──
  const [updateReady, setUpdateReady] = useState(false)
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return
    const onChange = () => setUpdateReady(true)
    navigator.serviceWorker.addEventListener('controllerchange', onChange)
    return () => navigator.serviceWorker.removeEventListener('controllerchange', onChange)
  }, [])

  // ── Install ──
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [installDismissed, setInstallDismissed] = useState(() => {
    const at = parseInt(localStorage.getItem(INSTALL_KEY) ?? '0', 10)
    return Date.now() - at < 14 * DAY
  })
  const [sheet, setSheet] = useState(false)
  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setInstallEvent(e as BeforeInstallPromptEvent) }
    const onInstalled = () => setInstallEvent(null)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled) }
  }, [])
  const dismissInstall = useCallback(() => {
    try { localStorage.setItem(INSTALL_KEY, String(Date.now())) } catch { /* quota */ }
    setInstallDismissed(true)
  }, [])
  async function install() {
    if (installEvent) {
      await installEvent.prompt()
      const { outcome } = await installEvent.userChoice
      setInstallEvent(null)
      if (outcome === 'dismissed') dismissInstall()
    } else {
      setSheet(true)
    }
  }

  // ── Evening reminder ──
  const [reminderDay, setReminderDay] = useState(() => localStorage.getItem(REMINDER_KEY))
  const today = localDateStr(new Date())
  const loggedToday = useMemo(() => activity.some(a => a.date === today), [activity, today])
  const showReminder = initialized && !!userId && totalXP > 0 && new Date().getHours() >= 18 && !loggedToday && reminderDay !== today

  function dismissReminder() {
    try { localStorage.setItem(REMINDER_KEY, today) } catch { /* quota */ }
    setReminderDay(today)
  }

  const canInstall = isTutorialDone() && !installDismissed && !isStandalone() && (!!installEvent || isIOS())
  const calm = isTutorialDone() && !!userId

  if (!calm && !currentBadge) return null

  return (
    <>
      <div style={{ position: 'fixed', top: 'calc(8px + env(safe-area-inset-top))', left: 0, right: 0, zIndex: 'var(--z-banner)', padding: '0 16px', pointerEvents: 'none' }}>
        <div style={{ pointerEvents: 'auto', maxWidth: 480, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {currentBadge && (
            <div role="status" className="pop-in">
              <AchievementCard
                Icon={({ size, color }) => <BadgeIcon icon={currentBadge.icon} size={size} color={color} />}
                name={currentBadge.name}
                desc={currentBadge.description}
              />
            </div>
          )}
          {calm && updateReady && (
            <BannerCard Icon={RefreshCwIcon} tone="green" title="Update ready" sub="Reload to get the latest" actionLabel="Reload" onAction={() => window.location.reload()} />
          )}
          {calm && showReminder && !updateReady && (
            <BannerCard Icon={BellIcon} tone="accent" title="Nothing logged yet" sub="A quick log keeps your streak alive" actionLabel="Log" onAction={() => { dismissReminder(); openQuickLog() }} onDismiss={dismissReminder} />
          )}
          {calm && canInstall && !showReminder && !updateReady && (
            <BannerCard Icon={SmartphoneIcon} tone="gold" title="Install YouXP" sub="Add to your Home Screen" actionLabel="Add" onAction={() => { void install() }} onDismiss={dismissInstall} />
          )}
        </div>
      </div>
      {sheet && <InstallSheet onClose={() => { setSheet(false); dismissInstall() }} />}
    </>
  )
}
