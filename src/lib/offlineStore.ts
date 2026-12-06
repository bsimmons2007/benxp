// Dependency-free storage half of the offline queue (no supabase/store imports,
// so supabase.ts can use it without an import cycle).
export const QUEUE_KEY = 'youxp-offline-queue'

export interface QueuedInsert {
  id: string
  table: string
  payload: Record<string, unknown>
  timestamp: number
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

export function enqueueWrite(table: string, payload: Record<string, unknown>): void {
  const q = readQueue()
  q.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, table, payload, timestamp: Date.now() })
  writeQueue(q)
}
