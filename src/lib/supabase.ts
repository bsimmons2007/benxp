import { createClient } from '@supabase/supabase-js'
import { enqueueWrite, enqueueMutation, NO_ID_TABLES } from './offlineStore'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase env vars. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local'
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// While offline, any .insert() is queued locally (flushed on reconnect by
// offlineQueue) and resolves as a success with a synthetic id, so every log form
// works offline without per-page code. Callers that chain .select().single()
// get { id }, ones that .select() get [{ id }], bare inserts get null data.
function offlineInsertResult(rows: number, id: string) {
  let wantsRows = false, wantsSingle = false
  const result = () => ({
    data: wantsRows ? (wantsSingle ? { id } : Array.from({ length: rows }, () => ({ id }))) : null,
    error: null, count: null, status: 201, statusText: 'Queued offline',
  })
  const thenable = {
    select() { wantsRows = true; return thenable },
    single() { wantsSingle = true; return thenable },
    maybeSingle() { wantsSingle = true; return thenable },
    then(res: (v: ReturnType<typeof result>) => unknown, rej?: (e: unknown) => unknown) {
      return Promise.resolve(result()).then(res, rej)
    },
  }
  return thenable
}

const rawFrom = supabase.from.bind(supabase)
;(supabase as { from: typeof supabase.from }).from = ((table: string) => {
  const builder = rawFrom(table)
  const rawInsert = builder.insert.bind(builder)
  const rawUpdate = builder.update.bind(builder)
  const rawDelete = builder.delete.bind(builder)
  // Offline update/delete: collect the .eq() filters, queue on await, resolve success.
  const offlineMutation = (op: 'update' | 'delete', payload: Record<string, unknown>) => {
    const filters: [string, unknown][] = []
    const t: Record<string, unknown> = {
      eq(col: string, val: unknown) { filters.push([col, val]); return t },
      in(col: string, vals: unknown[]) { filters.push([col, vals]); return t },
      select() { return t }, single() { return t }, maybeSingle() { return t },
      then(res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) {
        enqueueMutation(table, op, payload, filters)
        return Promise.resolve({ data: null, error: null, count: null, status: 204, statusText: 'Queued offline' }).then(res, rej)
      },
    }
    return t
  }
  ;(builder as { update: unknown }).update = (values: Record<string, unknown>, options?: unknown) =>
    (typeof navigator !== 'undefined' && !navigator.onLine)
      ? offlineMutation('update', values)
      : (rawUpdate as (v: unknown, o?: unknown) => unknown)(values, options)
  ;(builder as { delete: unknown }).delete = (options?: unknown) =>
    (typeof navigator !== 'undefined' && !navigator.onLine)
      ? offlineMutation('delete', {})
      : (rawDelete as (o?: unknown) => unknown)(options)
  ;(builder as { insert: unknown }).insert = (values: unknown, options?: unknown) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const list = (Array.isArray(values) ? values : [values]) as Record<string, unknown>[]
      // the row's real uuid doubles as the id handed to the UI, so undo/edit/delete still work after sync
      const rows = list.map(v => (v.id || NO_ID_TABLES.has(table) ? v : { ...v, id: crypto.randomUUID() }))
      rows.forEach(v => enqueueWrite(table, v, v.id as string | undefined))
      return offlineInsertResult(rows.length, (rows[0]?.id as string) ?? 'offline')
    }
    // Online but the request never reached the server (flaky connection): queue it instead of losing it.
    // Rows get a client-side id first so a retry after a lost response cannot duplicate them.
    const isArray = Array.isArray(values)
    const withIds = ((isArray ? values : [values]) as Record<string, unknown>[]).map(v => (v.id || NO_ID_TABLES.has(table) ? v : { ...v, id: crypto.randomUUID() }))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const b = (rawInsert as (v: unknown, o?: unknown) => any)(isArray ? withIds : withIds[0], options)
    let wantsRows = false, wantsSingle = false
    const rawSelect = b.select?.bind(b)
    const rawSingle = b.single?.bind(b)
    const rawMaybeSingle = b.maybeSingle?.bind(b)
    if (rawSelect) b.select = (...a: unknown[]) => { wantsRows = true; return rawSelect(...a) }
    if (rawSingle) b.single = () => { wantsSingle = true; return rawSingle() }
    if (rawMaybeSingle) b.maybeSingle = () => { wantsSingle = true; return rawMaybeSingle() }
    const rawThen = b.then.bind(b)
    b.then = (res?: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => rawThen((r: { error?: { code?: string }; status?: number }) => {
      if (r && r.error && r.status === 0 && !r.error.code) {
        withIds.forEach(v => enqueueWrite(table, v, v.id as string | undefined))
        const data = wantsRows ? (wantsSingle ? { id: withIds[0].id } : withIds.map(v => ({ id: v.id }))) : null
        r = { data, error: null, count: null, status: 201, statusText: 'Queued after network failure' } as never
      }
      return res ? res(r) : r
    }, rej)
    return b
  }
  return builder
}) as typeof supabase.from

// getUser() validates against the server and fails offline; fall back to the
// locally stored session so form submit handlers still get a user id.
const rawGetUser = supabase.auth.getUser.bind(supabase.auth)
supabase.auth.getUser = (async (jwt?: string) => {
  if (!jwt && typeof navigator !== 'undefined' && !navigator.onLine) {
    const { data: { session } } = await supabase.auth.getSession()
    return { data: { user: session?.user ?? null }, error: null } as Awaited<ReturnType<typeof rawGetUser>>
  }
  return rawGetUser(jwt)
}) as typeof supabase.auth.getUser

// Fire-and-forget wake ping — wakes Supabase from free-tier inactivity pause immediately
// on bundle load, before auth resolves, so the DB is ready when real queries fire.
supabase.from('sleep_log').select('id').limit(1).then(() => {}, () => {})
