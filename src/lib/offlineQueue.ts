import { supabase } from './supabase'
import { useStore } from '../store/useStore'
import { enqueueWrite, readQueue, writeQueue, type QueuedInsert } from './offlineStore'

export { enqueueWrite }

// Postgres error codes that mean "this row will never succeed" — drop rather
// than retry forever and jam the queue behind it. Network/timeout failures
// (no `code`, or connection-level) are left in the queue for the next flush.
function isPermanentError(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code
  if (!code) return false
  return code.startsWith('22') || code.startsWith('23') || code === 'PGRST301' || code === '42501'
}

export async function flushQueue(): Promise<void> {
  const q = readQueue()
  if (!q.length) return
  // Oldest first, sequential — avoids hammering the connection right as it
  // comes back online and keeps ordering sane for same-table rows.
  const remaining: QueuedInsert[] = []
  let succeeded = 0
  for (const item of q) {
    try {
      let error: unknown = null
      if (item.op === 'update' || item.op === 'delete') {
        const base = supabase.from(item.table)
        let q = item.op === 'update' ? base.update(item.payload) : base.delete()
        for (const [col, val] of item.filters ?? []) q = q.eq(col, val as string)
        error = (await q).error
      } else {
        error = (await supabase.from(item.table).insert(item.payload)).error
      }
      if (error) {
        if (isPermanentError(error)) continue // drop poison row
        remaining.push(item)
      } else {
        succeeded++
      }
    } catch {
      remaining.push(item) // network error — keep for next attempt
    }
  }
  writeQueue(remaining)
  if (succeeded > 0) {
    const { refreshXP, refreshActivity } = useStore.getState()
    await refreshXP()
    refreshActivity()
  }
}

let _setupDone = false
export function setupOfflineQueue() {
  if (_setupDone) return
  _setupDone = true
  window.addEventListener('online', () => {
    flushQueue().catch(console.error)
  })
  // Flush anything queued from a previous offline session — the 'online'
  // event never fires if the app starts already online
  if (navigator.onLine) flushQueue().catch(console.error)
}
