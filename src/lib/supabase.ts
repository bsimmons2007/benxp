import { createClient } from '@supabase/supabase-js'
import { enqueueWrite } from './offlineStore'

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
function offlineInsertResult(rows: number) {
  const id = `offline-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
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
  ;(builder as { insert: unknown }).insert = (values: unknown, options?: unknown) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const list = (Array.isArray(values) ? values : [values]) as Record<string, unknown>[]
      list.forEach(v => enqueueWrite(table, v))
      return offlineInsertResult(list.length)
    }
    return (rawInsert as (v: unknown, o?: unknown) => unknown)(values, options)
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
