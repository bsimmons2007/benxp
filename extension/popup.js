import { getSession, signIn, signOut, loadRing, loadXP, insertRow, deleteRow, updateBadge } from './lib.js'

const APP_URL = 'https://you-xp.com'
const app = document.getElementById('app')
const toast = document.getElementById('toast')
let session = null
let ring = null
let xp = null
const undoStack = []
let toastTimer = null

const SEG = {
  sleep: { label: 'Sleep', color: 'var(--sleep)' },
  water: { label: 'Water', color: 'var(--water)' },
  move:  { label: 'Move',  color: 'var(--accent)' },
}
const ICON = {
  sleep: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
  water: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  mood: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01"/>',
}
let open = null

function ringSvg() {
  const n = ring.segments.length
  const R = 27, C = 2 * Math.PI * R, gap = n > 1 ? 6 : 0, arc = C / n - gap
  const arcs = ring.segments.map((s, i) => {
    const rot = (360 / n) * i - 90 + (gap / C) * 180
    const frac = Math.min(1, ring.today[s])
    const base = `cx="36" cy="36" r="${R}" fill="none" stroke-width="9" stroke-linecap="round"`
    return `<g transform="rotate(${rot} 36 36)">
      <circle ${base} stroke="var(--track)" stroke-dasharray="${arc} ${C}"/>
      ${frac > 0 ? `<circle ${base} stroke="${SEG[s].color}" stroke-dasharray="${arc * frac} ${C}"/>` : ''}</g>`
  }).join('')
  return `<svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true">${arcs}</svg>`
}

function chips(items, attr) {
  return items.map(v => `<button class="chip" ${attr}="${v.v}">${v.t}</button>`).join('')
}

function tile(kind, label, attr) {
  return `<button class="tile ${kind}" ${attr}><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">${ICON[kind]}</svg><span>${label}</span></button>`
}

function render() {
  if (!session) {
    app.innerHTML = `<h1 class="wordmark">You<span>XP</span></h1><p class="muted">Sign in with your YouXP email and password. Signed up with Google or Apple? Set a password in YouXP Settings first.</p>
      <form id="login"><input id="email" type="email" placeholder="Email" autocomplete="username" required />
      <input id="pw" type="password" placeholder="Password" autocomplete="current-password" required />
      <button class="primary" type="submit">Sign in</button><div class="err" id="err"></div></form>`
    document.getElementById('login').addEventListener('submit', async e => {
      e.preventDefault()
      const err = document.getElementById('err')
      err.textContent = ''
      try {
        session = await signIn(document.getElementById('email').value.trim(), document.getElementById('pw').value)
        await load()
      } catch { err.textContent = 'Could not sign in. Check your email and password.' }
    })
    return
  }
  if (!ring) { app.innerHTML = '<p class="muted">Loading...</p>'; return }

  const t = ring.today
  const rows = ring.segments.map(s => {
    const done = t[s] >= 1
    const detail = s === 'sleep' ? (t.sleepHours != null ? `${t.sleepHours}h` : '') : s === 'water' ? `${t.waterOz}/${ring.goal}oz` : ''
    const right = done ? '<span class="ok">DONE</span>' : s === 'move'
      ? `<a href="${APP_URL}/lifting" target="_blank">Log a workout</a>` : `<span class="val">${detail || 'not yet'}</span>`
    return `<div class="seg"><b>${SEG[s].label}</b>${right}</div>`
  }).join('')

  const xpBlock = xp ? `<div class="xp-top"><b>Lv ${xp.level} <span class="xp-title">${xp.title}</span></b><span class="muted">${xp.total.toLocaleString()} XP</span></div>
      <div class="xp-bar"><div style="width:${Math.max(0, Math.min(100, xp.progress * 100))}%"></div></div>
      <div class="muted xp-next">${xp.into.toLocaleString()} / ${xp.span.toLocaleString()} to Lv ${xp.level + 1}</div>` : ''

  const picker = open === 'sleep'
    ? `<div class="picker">${chips([6, 7, 8, 9].map(h => ({ v: h, t: `${h}h` })), 'data-sleep')}</div>`
    : open === 'mood'
    ? `<div class="picker mood">${chips(Array.from({ length: 10 }, (_, i) => ({ v: i + 1, t: i + 1 })), 'data-mood')}</div>`
    : open === 'water'
    ? `<div class="picker">${chips([8, 16, 24].map(o => ({ v: o, t: `+${o}oz` })), 'data-water')}</div>`
    : ''

  app.innerHTML = `
    <h1 class="wordmark">You<span>XP</span></h1>
    <div class="ring">${ringSvg()}
      <div><div class="big">${ring.closed ? 'Day closed' : `${ring.done} of ${ring.segments.length}`}</div>
      <div class="muted">Ring streak ${ring.streak} ${ring.streak === 1 ? 'day' : 'days'}</div></div></div>
    <div class="tiles">${tile('sleep', 'Sleep', 'data-open="sleep"')}${tile('water', '+8 oz', 'data-water="8"')}${tile('mood', 'Mood', 'data-open="mood"')}</div>
    ${picker}
    <div class="card"><div class="eyebrow">TODAY</div>${rows}</div>
    ${xpBlock}
    <div class="bar"><a href="${APP_URL}" target="_blank">Open YouXP</a><button class="link" id="out">Sign out</button></div>`

  app.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { open = open === b.dataset.open ? null : b.dataset.open; render() }))
  app.querySelectorAll('[data-sleep]').forEach(b => b.addEventListener('click', () => log('sleep_log', { hours_slept: +b.dataset.sleep }, `Sleep ${b.dataset.sleep}h, undo`)))
  app.querySelectorAll('[data-water]').forEach(b => b.addEventListener('click', () => log('water_log', { oz: +b.dataset.water }, `Water +${b.dataset.water}oz, undo`)))
  app.querySelectorAll('[data-mood]').forEach(b => b.addEventListener('click', () => log('mood_log', { mood: +b.dataset.mood }, `Mood ${b.dataset.mood}, undo`)))
  document.getElementById('out').addEventListener('click', async () => { await signOut(); session = null; ring = null; xp = null; open = null; chrome.storage.local.remove('xpCache'); render() })
}

function showToast(msg) {
  document.getElementById('toast-msg').textContent = msg
  toast.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.hidden = true }, 5000)
}

async function log(table, row, msg) {
  open = null
  app.querySelectorAll('button').forEach(b => { b.disabled = true })
  try {
    undoStack.push(await insertRow(session, table, row))
    showToast(msg)
  } catch { showToast('Could not save. Try again.') }
  await load()
}

document.getElementById('undo').addEventListener('click', async () => {
  const last = undoStack.pop()
  if (!last?.id) return
  toast.hidden = true
  try { await deleteRow(session, last) } catch { /* nothing to undo */ }
  await load()
})

async function load() {
  render()
  try {
    ring = await loadRing(session)
    await updateBadge(ring)
  } catch { ring = null; app.innerHTML = '<p class="muted">Could not load. Check your connection.</p>' ; return }
  render()
  xp = await loadXP(session, ring).catch(() => null)
  if (xp) render()
}

session = await getSession()
if (session) await load(); else render()
