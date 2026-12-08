// Everything one account leaves on the device. Called on every sign-out so the next person
// (or the next account) never sees or flushes the previous user's data.
const PREFIXES = [
  'youxp-offline', 'youxp-prefs', 'youxp-xp-cache', 'youxp-workout', 'youxp-last-workout',
  'youxp-lastused', 'youxp-notif', 'youxp-streak', 'youxp-water-goal', 'youxp-bw-goal',
  'youxp-golf', 'youxp-book', 'youxp-run-splits', 'youxp-sleep-dreams', 'youxp-extra-genres',
  'youxp-last-seen-level', 'youxp-reminder', 'youxp-needs-tutorial',
]

export async function clearUserLocalState(): Promise<void> {
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && PREFIXES.some(p => k.startsWith(p))) keys.push(k)
    }
    keys.forEach(k => localStorage.removeItem(k))
  } catch { /* ignore */ }
  try {
    if (typeof caches !== 'undefined') {
      const names = await caches.keys()
      await Promise.all(names.filter(n => /supabase/i.test(n)).map(n => caches.delete(n)))
    }
  } catch { /* ignore */ }
}
