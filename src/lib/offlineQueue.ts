import { supabase } from './supabase'
import { useStore } from '../store/useStore'
import { enqueueWrite, readQueue, writeQueue, currentUserId, recordFailed, NO_ID_TABLES, type QueuedInsert } from './offlineStore'

export { enqueueWrite }

// Postgres error codes that mean "this row will never succeed" — drop rather
// than retry forever and jam the queue behind it. Network/timeout failures
// (no `code`, or connection-level) are left in the queue for the next flush.
function isPermanentError(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code
  if (!code) return false
  return code.startsWith('22') || code.startsWith('23') || code === 'PGRST301' || code === '42501'
}

let flushing = false

export async function flushQueue(): Promise<void> {
  if (flushing) return
  flushing = true
  try { await flushOnce() } finally { flushing = false }
}

async function flushOnce(): Promise<void> {
  const q = readQueue()
  if (!q.length) return
  const me = currentUserId()
  // Oldest first, sequential — avoids hammering the connection right as it
  // comes back online and keeps ordering sane for same-table rows.
  const remaining: QueuedInsert[] = []
  let succeeded = 0
  for (const item of q) {
    if (item.owner && me && item.owner !== me) { remaining.push(item); continue }
    try {
      let error: unknown = null
      if (item.op === 'update' || item.op === 'delete') {
        const base = supabase.from(item.table)
        let q = item.op === 'update' ? base.update(item.payload) : base.delete()
        for (const [col, val] of item.filters ?? []) q = q.eq(col, val as string)
        error = (await q).error
      } else {
        // upsert on the client-generated id: a retry after a half-finished flush cannot duplicate the row
        error = NO_ID_TABLES.has(item.table)
          ? (await supabase.from(item.table).insert(item.payload)).error
          : (await supabase.from(item.table).upsert(item.payload, { onConflict: 'id', ignoreDuplicates: true })).error
      }
      if (error) {
        if (isPermanentError(error)) { recordFailed(item, String((error as { message?: string }).message ?? 'rejected')); continue }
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
