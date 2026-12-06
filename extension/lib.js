import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js'

const DEFAULT_WATER_GOAL = 64
const SEGMENTS = ['sleep', 'water', 'move']
const MOVE_TABLES = [
  'lifting_log', 'cardio_sessions', 'skate_sessions', 'hiking_sessions', 'basketball_sessions',
  'pickleball_games', 'golf_rounds', 'disc_golf_rounds', 'table_tennis_games', 'pool_games',
  'volleyball_sessions', 'spikeball_games',
]

// ── dates (same 1AM day boundary as the web app) ──
const pad = n => String(n).padStart(2, '0')
const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export function appToday() {
  const now = new Date()
  if (now.getHours() < 1) now.setDate(now.getDate() - 1)
  return fmt(now)
}
export function shiftDay(s, delta) {
  const d = new Date(s + 'T12:00:00')
  d.setDate(d.getDate() + delta)
  return fmt(d)
}

// ── auth ──
async function saveSession(data) {
  const session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (data.expires_in ?? 3600) * 1000,
    user_id: data.user?.id ?? (await chrome.storage.local.get('session')).session?.user_id,
    email: data.user?.email ?? (await chrome.storage.local.get('session')).session?.email,
  }
  await chrome.storage.local.set({ session })
  return session
}

async function authCall(grant, body) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error_description || data.msg || 'Sign-in failed')
  return data
}

export async function signIn(email, password) {
  return saveSession(await authCall('password', { email, password }))
}

export async function signOut() {
  await chrome.storage.local.remove('session')
  await chrome.action.setBadgeText({ text: '' })
}

export async function getSession() {
  const { session } = await chrome.storage.local.get('session')
  if (!session) return null
  if (session.expires_at - Date.now() > 60_000) return session
  try {
    return await saveSession(await authCall('refresh_token', { refresh_token: session.refresh_token }))
  } catch {
    await chrome.storage.local.remove('session')
    return null
  }
}

// ── REST ──
export async function rest(session, path, { method = 'GET', body, returning = false } = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
      ...(returning ? { Prefer: 'return=representation' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new Error(`${res.status}`)
  return res.status === 204 ? null : res.json()
}

export async function insertRow(session, table, row) {
  const rows = await rest(session, table, { method: 'POST', body: { user_id: session.user_id, date: appToday(), ...row }, returning: true })
  return { table, id: rows?.[0]?.id }
}

export async function deleteRow(session, { table, id }) {
  await rest(session, `${table}?id=eq.${id}`, { method: 'DELETE' })
}

// ── ring (mirrors src/lib/dailyRing.ts) ──
async function loadPrefs(session) {
  try {
    const rows = await rest(session, 'user_preferences?select=prefs')
    const prefs = rows?.[0]?.prefs ?? {}
    const valid = Array.isArray(prefs.ringSegments) ? prefs.ringSegments.filter(s => SEGMENTS.includes(s)) : []
    const goal = Number(prefs.waterGoalOz)
    return { segments: valid.length ? valid : SEGMENTS, goal: goal > 0 ? goal : DEFAULT_WATER_GOAL }
  } catch { return { segments: SEGMENTS, goal: DEFAULT_WATER_GOAL } }
}

export async function loadRing(session) {
  const today = appToday()
  const since = shiftDay(today, -120)
  const safe = p => p.catch(() => [])
  const [{ segments, goal }, sleep, water, ...moves] = await Promise.all([
    loadPrefs(session),
    safe(rest(session, `sleep_log?select=date,hours_slept&is_nap=eq.false&date=gte.${since}`)),
    safe(rest(session, `water_log?select=date,oz&date=gte.${since}`)),
    ...MOVE_TABLES.map(t => safe(rest(session, `${t}?select=date&date=gte.${since}`))),
  ])

  const sleepDates = new Map()
  for (const s of sleep) sleepDates.set(s.date, Math.max(sleepDates.get(s.date) ?? 0, s.hours_slept ?? 0.01))
  const waterByDate = new Map()
  for (const w of water) waterByDate.set(w.date, (waterByDate.get(w.date) ?? 0) + Number(w.oz))
  const moveDates = new Set(moves.flat().map(r => r.date))

  const frac = d => ({
    sleep: sleepDates.has(d) ? 1 : 0,
    water: Math.min(1, (waterByDate.get(d) ?? 0) / goal),
    move: moveDates.has(d) ? 1 : 0,
  })
  const closed = d => { const f = frac(d); return segments.every(s => f[s] >= 1) }

  let streak = 0
  let d = closed(today) ? today : shiftDay(today, -1)
  while (closed(d)) { streak++; d = shiftDay(d, -1) }

  const t = frac(today)
  return {
    segments, goal, streak, closed: closed(today),
    done: segments.filter(s => t[s] >= 1).length,
    today: { ...t, waterOz: Math.round(waterByDate.get(today) ?? 0), sleepHours: sleepDates.get(today) > 0.05 ? sleepDates.get(today) : null },
  }
}

export async function updateBadge(ring) {
  if (!ring) { await chrome.action.setBadgeText({ text: '' }); return }
  await chrome.action.setBadgeText({ text: ring.closed ? 'OK' : `${ring.done}/${ring.segments.length}` })
  await chrome.action.setBadgeBackgroundColor({ color: ring.closed ? '#2f9e5b' : '#e5443f' })
  await chrome.action.setTitle({ title: `YouXP - ring ${ring.done}/${ring.segments.length}, ${ring.streak} day streak` })
}

export async function refreshBadge() {
  const session = await getSession()
  if (!session) { await updateBadge(null); return null }
  try {
    const ring = await loadRing(session)
    await updateBadge(ring)
    return ring
  } catch { return null }
}
