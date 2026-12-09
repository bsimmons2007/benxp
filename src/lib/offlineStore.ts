// Dependency-free storage half of the offline queue (no supabase/store imports,
// so supabase.ts can use it without an import cycle).
export const QUEUE_KEY = 'youxp-offline-queue'

export interface QueuedInsert {
  id: string
  table: string
  payload: Record<string, unknown>
  timestamp: number
  /** Synthetic id handed to the UI for an insert made offline (so a later offline edit/delete can find it). */
  clientId?: string
  /** Default 'insert'. 'update'/'delete' are replayed with `filters` as .eq() conditions. */
  op?: 'insert' | 'update' | 'delete'
  filters?: [string, unknown][]
  /** user id that was signed in when the write was queued; a different account never flushes it */
  owner?: string
}

// Tables without a uuid `id` column: never inject a client id or upsert on it
export const NO_ID_TABLES = new Set(['user_privacy_settings', 'user_preferences', 'cron_auth'])

export const FAILED_KEY = 'youxp-offline-failed'

/** Signed-in user id read from the stored Supabase session (works offline, no imports). */
export function currentUserId(): string | undefined {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && /^sb-.*-auth-token$/.test(k)) {
        const id = JSON.parse(localStorage.getItem(k) ?? 'null')?.user?.id
        if (typeof id === 'string') return id
      }
    }
  } catch { /* ignore */ }
  return undefined
}

/** Writes that the server will never accept are kept here instead of vanishing silently. */
export function recordFailed(item: QueuedInsert, reason: string): void {
  try {
    const list = JSON.parse(localStorage.getItem(FAILED_KEY) ?? '[]')
    list.push({ ...item, reason, failedAt: Date.now() })
    localStorage.setItem(FAILED_KEY, JSON.stringify(list.slice(-50)))
  } catch { /* ignore */ }
}

export function failedCount(): number {
  try { return JSON.parse(localStorage.getItem(FAILED_KEY) ?? '[]').length } catch { return 0 }
}

export function readQueue(): QueuedInsert[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}

export function writeQueue(q: QueuedInsert[]): boolean {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q))
    return true
  } catch { return false }  // storage full or blocked
}

export function enqueueWrite(table: string, payload: Record<string, unknown>, clientId?: string): void {
  const q = readQueue()
  q.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, table, payload: NO_ID_TABLES.has(table) ? payload : { ...payload, id: payload.id ?? crypto.randomUUID() }, timestamp: Date.now(), clientId, owner: currentUserId() })
  writeQueue(q)
}

/** Queue an update/delete made offline. If it targets rows that were themselves created offline
 *  and are still queued, fold it into those queued inserts instead of sending anything.
 *  A mutation with no filters is refused: it would otherwise flush as a table-wide update/delete. */
export function enqueueMutation(table: string, op: 'update' | 'delete', payload: Record<string, unknown>, filters: [string, unknown][]): void {
  if (!filters.length) return
  const q = readQueue()
  const idFilter = filters.find(([c]) => c === 'id')
  if (idFilter) {
    const ids = (Array.isArray(idFilter[1]) ? idFilter[1] : [idFilter[1]]) as unknown[]
    const queuedIdx = ids.map(v => q.findIndex(r => r.table === table && (r.clientId === v || r.payload.id === v)))
    if (queuedIdx.every(i => i >= 0) && queuedIdx.length) {
      queuedIdx.slice().sort((a, b) => b - a).forEach(i => {
        if (op === 'delete') q.splice(i, 1)
        else q[i] = { ...q[i], payload: { ...q[i].payload, ...payload } }
      })
      writeQueue(q)
      return
    }
  }
  q.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, table, payload, timestamp: Date.now(), op, filters, owner: currentUserId() })
  writeQueue(q)
}
