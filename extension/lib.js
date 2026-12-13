import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js'

const DEFAULT_WATER_GOAL = 64
const DEFAULT_SEGMENTS = ['sleep', 'water', 'mood', 'move']
const SEGMENTS = [...DEFAULT_SEGMENTS, 'fuel']
const FUEL_MEALS = 3
const MOVE_TABLES = [
  'lifting_log', 'cardio_sessions', 'skate_sessions', 'hiking_sessions', 'basketball_sessions',
  'pickleball_games', 'golf_rounds', 'disc_golf_rounds', 'table_tennis_games', 'pool_games',
  'volleyball_sessions', 'spikeball_games',
]
const RING_START = '2026-12-05'
const RING_MOOD_START = '2026-12-08'
const RING_FUEL_START = '2026-12-13'
const REST_DAYS_PER_WEEK = 2

function weekStartOf(d) {
  const day = new Date(d + 'T12:00:00').getDay()
  return shiftDay(d, -((day + 6) % 7))
}
// first REST_DAYS_PER_WEEK marked days per Mon-Sun week count (mirrors validRestDates in dailyRing.ts)
function validRestDates(dates) {
  const perWeek = new Map(), ok = new Set()
  for (const d of [...new Set(dates)].sort()) {
    const wk = weekStartOf(d), n = perWeek.get(wk) ?? 0
    if (n < REST_DAYS_PER_WEEK) { ok.add(d); perWeek.set(wk, n + 1) }
  }
  return ok
}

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
    const restDays = validRestDates(Array.isArray(prefs.ringRestDates) ? prefs.ringRestDates.filter(d => typeof d === 'string') : [])
    return { segments: valid.length ? valid : DEFAULT_SEGMENTS, goal: goal > 0 ? goal : DEFAULT_WATER_GOAL, rest: restDays }
  } catch { return { segments: DEFAULT_SEGMENTS, goal: DEFAULT_WATER_GOAL, rest: new Set() } }
}

export async function loadRing(session) {
  const today = appToday()
  const since = [shiftDay(today, -120), RING_START].sort()[0]
  const safe = p => p.catch(() => [])
  const [{ segments, goal, rest: restSet }, sleep, water, mood, meals, ...moves] = await Promise.all([
    loadPrefs(session),
    safe(rest(session, `sleep_log?select=date,hours_slept&is_nap=eq.false&date=gte.${since}`)),
    safe(rest(session, `water_log?select=date,oz&date=gte.${since}`)),
    safe(rest(session, `mood_log?select=date&date=gte.${since}`)),
    safe(rest(session, `meals?select=date&date=gte.${since}`)),
    ...MOVE_TABLES.map(t => safe(rest(session, `${t}?select=date&date=gte.${since}`))),
  ])

  const sleepDates = new Map()
  for (const s of sleep) sleepDates.set(s.date, Math.max(sleepDates.get(s.date) ?? 0, s.hours_slept ?? 0.01))
  const waterByDate = new Map()
  for (const w of water) waterByDate.set(w.date, (waterByDate.get(w.date) ?? 0) + Number(w.oz))
  const moveDates = new Set(moves.flat().map(r => r.date))
  const moodDates = new Set(mood.map(r => r.date))
  const mealsByDate = new Map()
  for (const m of meals) mealsByDate.set(m.date, (mealsByDate.get(m.date) ?? 0) + 1)

  const frac = d => ({
    sleep: sleepDates.has(d) ? 1 : 0,
    water: Math.min(1, (waterByDate.get(d) ?? 0) / goal),
    mood: moodDates.has(d) ? 1 : 0,
    move: moveDates.has(d) || restSet.has(d) ? 1 : 0,
    fuel: Math.min(1, (mealsByDate.get(d) ?? 0) / FUEL_MEALS),
  })
  const needed = d => segments.filter(s => (s !== 'mood' || d >= RING_MOOD_START) && (s !== 'fuel' || d >= RING_FUEL_START))
  const closed = d => { const f = frac(d), nd = needed(d); return nd.length > 0 && nd.every(s => f[s] >= 1) }

  let ringDays = 0
  for (let x = RING_START; x <= today; x = shiftDay(x, 1)) if (closed(x)) ringDays++

  let streak = 0
  let d = closed(today) ? today : shiftDay(today, -1)
  while (closed(d)) { streak++; d = shiftDay(d, -1) }

  const t = frac(today)
  return {
    segments, goal, streak, ringDays, closed: closed(today),
    done: segments.filter(s => t[s] >= 1).length,
    mealCount: mealsByDate.get(today) ?? 0,
    today: { ...t, waterOz: Math.round(waterByDate.get(today) ?? 0), sleepHours: sleepDates.get(today) > 0.05 ? sleepDates.get(today) : null },
  }
}

export async function updateBadge(ring) {
  if (!ring) { await chrome.action.setBadgeText({ text: '' }); return }
  await chrome.action.setBadgeText({ text: ring.closed ? 'OK' : `${ring.done}/${ring.segments.length}` })
  const state = ring.closed ? 'closed' : ring.done > 0 ? 'partial' : 'none'
  const BADGE = { none: ['#e5443f', '#ffffff'], partial: ['#ffd23f', '#1c1b19'], closed: ['#1f7a45', '#ffffff'] }[state]
  await chrome.action.setBadgeBackgroundColor({ color: BADGE[0] })
  if (chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: BADGE[1] })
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

// ── XP / level (mirrors src/lib/xp.ts; src/lib/__tests__/extensionXpDrift.test.ts guards the rates) ──
const XP = {
  per_set: 15, workout_day: 60, new_pr: 200, book: 250, skate_mi: 12,
  fn_win: 100, fn_blitz_win: 30, fn_kill: 3, sleep: 20, sleep_bonus: 35,
  cardio_run: 15, cardio_bike: 6, cardio_swim: 25, cardio_walk: 4, cardio_other: 12,
  mood: 15, measurement: 5, water_goal: 50, ring_day: 40,
  bb_session: 25, bb_point: 1, pb_game: 15, pb_win: 20,
  golf_round: 50, golf_under_par: 25, dg_round: 30, dg_under_par: 15,
  hike_mi: 20, hike_500ft: 15, tt_game: 10, tt_win: 15,
  chess_game: 15, chess_win: 25, chess_draw: 8,
  vb_game: 15, vb_win: 20, sb_game: 15, sb_win: 20,
  pool_game: 10, pool_win: 15, pool_bnr: 25, meal: 10, nutrition_full_day: 25,
}

export function xpFromAggregates(a) {
  const n = k => Number(a[k] ?? 0)
  return Math.round(
    n('set_count') * XP.per_set + n('workout_days') * XP.workout_day + n('pr_count') * XP.new_pr
    + n('book_count') * XP.book + n('skate_miles') * XP.skate_mi
    + n('fn_wins') * XP.fn_win + n('fn_blitz_wins') * XP.fn_blitz_win + n('fn_kills') * XP.fn_kill
    + n('sleep_nights') * XP.sleep + n('sleep_quality') * XP.sleep_bonus
    + n('cardio_run_mi') * XP.cardio_run + n('cardio_bike_mi') * XP.cardio_bike
    + n('cardio_swim_mi') * XP.cardio_swim + n('cardio_walk_mi') * XP.cardio_walk + n('cardio_other_mi') * XP.cardio_other
    + n('challenge_xp') + n('goal_xp')
    + n('mood_count') * XP.mood + n('measurement_count') * XP.measurement + n('water_goal_days') * XP.water_goal
    + n('bb_sessions') * XP.bb_session + n('bb_points') * XP.bb_point
    + n('pb_games') * XP.pb_game + n('pb_wins') * XP.pb_win
    + n('golf_rounds') * XP.golf_round + n('golf_under_par') * XP.golf_under_par
    + n('dg_rounds') * XP.dg_round + n('dg_under_par') * XP.dg_under_par
    + n('hike_miles') * XP.hike_mi + n('hike_elev_buckets') * XP.hike_500ft
    + n('tt_games') * XP.tt_game + n('tt_wins') * XP.tt_win
    + n('chess_games') * XP.chess_game + n('chess_wins') * XP.chess_win + n('chess_draws') * XP.chess_draw
    + n('vb_games') * XP.vb_game + n('vb_wins') * XP.vb_win
    + n('sb_games') * XP.sb_game + n('sb_wins') * XP.sb_win
    + n('pool_games') * XP.pool_game + n('pool_wins') * XP.pool_win + n('pool_bnr') * XP.pool_bnr
    + n('meals_logged') * XP.meal + n('nutrition_full_days') * XP.nutrition_full_day
  )
}

const LEVEL_TITLES = [
  [1, 'Newcomer'], [5, 'Rookie'], [10, 'Contender'], [15, 'Grinder'], [20, 'Athlete'],
  [25, 'Competitor'], [30, 'Dedicated'], [35, 'Disciplined'], [40, 'Focused'], [45, 'Seasoned'],
  [50, 'Veteran'], [55, 'Hardened'], [60, 'Champion'], [65, 'Titan'], [70, 'Warlord'],
  [75, 'Ascendant'], [80, 'Immortal'], [85, 'Mythic'], [90, 'Legendary'], [95, 'Transcendent'], [100, 'Godlike'],
]
const LEVEL_CAP = 30
const CAP_XP = 126150
const FLAT_STEP = 8550

export function xpForLevel(L) { return L <= LEVEL_CAP ? (L - 1) ** 2 * 150 : CAP_XP + (L - LEVEL_CAP) * FLAT_STEP }
export function calculateLevel(xp) {
  if (xp < CAP_XP) return Math.floor(1 + Math.sqrt(xp / 150))
  return LEVEL_CAP + Math.floor((xp - CAP_XP) / FLAT_STEP)
}
export function levelTitle(level) {
  let t = LEVEL_TITLES[0][1]
  for (const [th, name] of LEVEL_TITLES) { if (level >= th) t = name; else break }
  return t
}

const XP_CACHE_MS = 5 * 60_000

export async function loadXP(session, ring) {
  const { xpCache } = await chrome.storage.local.get('xpCache')
  const fresh = xpCache && xpCache.uid === session.user_id && Date.now() - xpCache.at < XP_CACHE_MS
  if (fresh) return xpCache.value
  try {
    const agg = await rest(session, 'rpc/get_xp_aggregates', { method: 'POST', body: { uid: session.user_id } })
    const total = xpFromAggregates(agg) + (ring?.ringDays ?? 0) * XP.ring_day
    const level = calculateLevel(total)
    const floor = xpForLevel(level), ceil = xpForLevel(level + 1)
    const value = { total, level, title: levelTitle(level), into: total - floor, span: ceil - floor, progress: (total - floor) / (ceil - floor) }
    await chrome.storage.local.set({ xpCache: { uid: session.user_id, at: Date.now(), value } })
    return value
  } catch {
    return xpCache?.uid === session.user_id ? xpCache.value : null
  }
}
