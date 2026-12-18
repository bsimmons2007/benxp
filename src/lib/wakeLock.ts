import { useEffect } from 'react'

interface Sentinel { release: () => Promise<void> }
interface WakeNav { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } }

/** Keeps the screen on while `active` (a workout is open). Silently does nothing where unsupported. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    const nav = navigator as unknown as WakeNav
    if (!active || !nav.wakeLock) return
    let sentinel: Sentinel | null = null
    let cancelled = false
    const acquire = async () => {
      try {
        const s = await nav.wakeLock!.request('screen')
        if (cancelled) void s.release(); else sentinel = s
      } catch { /* denied (low battery, background tab) */ }
    }
    void acquire()
    // The browser drops the lock when the tab is hidden; take it again on return.
    const onVis = () => { if (document.visibilityState === 'visible') void acquire() }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVis)
      void sentinel?.release()
    }
  }, [active])
}
