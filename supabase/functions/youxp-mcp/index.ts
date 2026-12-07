// Supabase Edge Function: youxp-mcp
// Read-only MCP (Model Context Protocol) server over HTTP so a Claude chat can
// read YOUR YouXP data. Auth = personal token (Settings > Claude connector),
// passed as the last URL path segment or as "Authorization: Bearer <token>".
// Only a SHA-256 hash of the token is stored (public.api_tokens). Deploy with
// JWT verification OFF. Every query is pinned to the token owner's user_id.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

const TABLES = [
  'lifting_log', 'pr_history', 'cardio_sessions', 'sleep_log', 'water_log', 'mood_log',
  'body_measurements', 'books', 'goals', 'challenges', 'skate_sessions', 'fortnite_games',
  'basketball_sessions', 'pickleball_games', 'golf_rounds', 'disc_golf_rounds',
  'hiking_sessions', 'table_tennis_games', 'chess_games', 'volleyball_sessions',
  'spikeball_games', 'pool_games',
]

const TOOLS = [
  {
    name: 'list_tables',
    description: 'List the YouXP activity tables you can read (lifting, cardio, sleep, water, mood, sports, books, goals...).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'overview',
    description: 'Row counts per table for the last N days (default 30) -- a quick picture of what the user has been logging.',
    inputSchema: { type: 'object', properties: { days: { type: 'number' } } },
  },
  {
    name: 'get_log',
    description: 'Read rows from one activity table, newest first. For lifting use table "lifting_log" (columns: date, lift, weight, sets, reps, volume, est_1rm, is_pr, rpe, bodyweight); PRs are in "pr_history". Optional "match" filters a column to a value, e.g. {"lift":"Bench"}.',
    inputSchema: {
      type: 'object',
      properties: {
        table: { type: 'string', enum: TABLES },
        days: { type: 'number', description: 'Look back this many days (default 90, max 3650)' },
        limit: { type: 'number', description: 'Max rows (default 100, max 500)' },
        match: { type: 'object', description: 'Equality filters, column -> value' },
      },
      required: ['table'],
    },
  },
]

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } })

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
}

const isoDaysAgo = (d: number) => new Date(Date.now() - d * 86400000).toISOString().slice(0, 10)
const clamp = (n: unknown, def: number, max: number) => Math.min(Math.max(Number(n) || def, 1), max)

async function readRows(uid: string, table: string, days: number, limit: number, match: Record<string, unknown> = {}) {
  const since = isoDaysAgo(days)
  for (const col of ['date', 'created_at']) {
    let q = admin.from(table).select('*').eq('user_id', uid).gte(col, since).order(col, { ascending: false }).limit(limit)
    for (const [k, v] of Object.entries(match)) if (/^[a-z_]+$/.test(k) && k !== 'user_id') q = q.eq(k, v as string)
    const { data, error } = await q
    if (!error) return data ?? []
  }
  throw new Error(`Could not read ${table}`)
}

async function callTool(uid: string, name: string, args: Record<string, unknown>) {
  if (name === 'list_tables') return TABLES
  if (name === 'overview') {
    const days = clamp(args.days, 30, 3650)
    const since = isoDaysAgo(days)
    const out: Record<string, number> = {}
    await Promise.all(TABLES.map(async t => {
      for (const col of ['date', 'created_at']) {
        const { count, error } = await admin.from(t).select('*', { count: 'exact', head: true }).eq('user_id', uid).gte(col, since)
        if (!error) { out[t] = count ?? 0; return }
      }
    }))
    return { days, counts: out }
  }
  if (name === 'get_log') {
    const table = String(args.table)
    if (!TABLES.includes(table)) throw new Error('Unknown table')
    return readRows(uid, table, clamp(args.days, 90, 3650), clamp(args.limit, 100, 500), (args.match as Record<string, unknown>) ?? {})
  }
  throw new Error('Unknown tool')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' } })
  }
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  const segs = new URL(req.url).pathname.split('/').filter(Boolean)
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  const token = (bearer && bearer.startsWith('yxp_') ? bearer : segs.find(s => s.startsWith('yxp_'))) ?? ''
  if (!token) return json({ error: 'Unauthorized' }, 401)
  const { data: row } = await admin.from('api_tokens').select('id,user_id').eq('token_hash', await sha256(token)).maybeSingle()
  if (!row) return json({ error: 'Unauthorized' }, 401)
  admin.from('api_tokens').update({ last_used_at: new Date().toISOString() }).eq('id', row.id).then(() => {})

  let msg: { id?: unknown; method?: string; params?: { name?: string; arguments?: Record<string, unknown> } }
  try { msg = await req.json() } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400) }
  if (Array.isArray(msg)) return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Batches unsupported' } }, 400)

  const reply = (result: unknown) => json({ jsonrpc: '2.0', id: msg.id ?? null, result })
  switch (msg.method) {
    case 'initialize':
      return reply({
        protocolVersion: '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'youxp', version: '1.0.0' },
        instructions: "Read-only access to the user's YouXP life-tracking data (lifting, cardio, sleep, water, mood, sports, books, goals).",
      })
    case 'ping': return reply({})
    case 'tools/list': return reply({ tools: TOOLS })
    case 'tools/call':
      try {
        const result = await callTool(row.user_id, msg.params?.name ?? '', msg.params?.arguments ?? {})
        return reply({ content: [{ type: 'text', text: JSON.stringify(result) }] })
      } catch (e) {
        return reply({ isError: true, content: [{ type: 'text', text: (e as Error).message }] })
      }
    default:
      if (msg.method?.startsWith('notifications/')) return new Response(null, { status: 202 })
      return json({ jsonrpc: '2.0', id: msg.id ?? null, error: { code: -32601, message: 'Method not found' } })
  }
})
