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
}

export function readQueue(): QueuedInsert[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}

export function writeQueue(q: QueuedInsert[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(q))
}

export function enqueueWrite(table: string, payload: Record<string, unknown>, clientId?: string): void {
  const q = readQueue()
  q.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, table, payload, timestamp: Date.now(), clientId })
  writeQueue(q)
}

/** Queue an update/delete made offline. If it targets a row that was itself created offline
 *  (id starts with "offline-"), fold it into that queued insert instead of sending anything. */
export function enqueueMutation(table: string, op: 'update' | 'delete', payload: Record<string, unknown>, filters: [string, unknown][]): void {
  const q = readQueue()
  const target = filters.find(([c, v]) => c === 'id' && typeof v === 'string' && v.startsWith('offline-'))
  if (target) {
    const i = q.findIndex(r => r.clientId === target[1])
    if (i >= 0) {
      if (op === 'delete') q.splice(i, 1)
      else q[i] = { ...q[i], payload: { ...q[i].payload, ...payload } }
      writeQueue(q)
    }
    return
  }
  q.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, table, payload, timestamp: Date.now(), op, filters })
  writeQueue(q)
}
