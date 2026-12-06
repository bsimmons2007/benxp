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

function ringSvg() {
  const n = ring.segments.length
  const R = 30, C = 2 * Math.PI * R, gap = n > 1 ? 4 : 0, arc = C / n - gap
  const arcs = ring.segments.map((s, i) => {
    const rot = (360 / n) * i - 90 + (gap / C) * 180
    const frac = Math.min(1, ring.today[s])
    const base = `cx="38" cy="38" r="${R}" fill="none" stroke-width="7" stroke-linecap="round"`
    return `<g transform="rotate(${rot} 38 38)">
      <circle ${base} stroke="var(--line)" stroke-dasharray="${arc} ${C}"/>
      <circle ${base} stroke="${SEG[s].color}" stroke-dasharray="${arc * frac} ${C}"/></g>`
  }).join('')
  return `<svg width="76" height="76" viewBox="0 0 76 76">${arcs}</svg>`
}

function chips(items, attr) {
  return items.map(v => `<button class="chip" ${attr}="${v.v}">${v.t}</button>`).join('')
}

function render() {
  if (!session) {
    app.innerHTML = `<h1>YouXP</h1><p class="muted">Sign in with your YouXP email and password. Signed up with Google or Apple? Set a password in YouXP Settings first.</p>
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
    const controls = done ? '' : s === 'sleep'
      ? chips([6, 7, 8, 9].map(h => ({ v: h, t: `${h}h` })), 'data-sleep')
      : s === 'water'
      ? chips([8, 16, 24].map(o => ({ v: o, t: `+${o}` })), 'data-water')
      : `<a class="chip" style="text-decoration:none" href="${APP_URL}/lifting" target="_blank">Lift</a>`
    return `<div class="row ${done ? 'done' : ''}"><span class="label">${SEG[s].label}<small>${detail}</small></span>${done ? '<b style="color:var(--green)">done</b>' : controls}</div>`
  }).join('')

  const xpBlock = xp ? `<div class="xp"><div class="xp-top"><b>Lv ${xp.level} <span class="xp-title">${xp.title}</span></b><span class="muted">${xp.total.toLocaleString()} XP</span></div>
      <div class="xp-bar"><div style="width:${Math.max(0, Math.min(100, xp.progress * 100))}%"></div></div>
      <div class="muted xp-next">${xp.into.toLocaleString()} / ${xp.span.toLocaleString()} to Lv ${xp.level + 1}</div></div>` : ''

  app.innerHTML = `
    ${xpBlock}
    <div class="ring">${ringSvg()}
      <div><div class="big">${ring.closed ? 'Day closed' : `${ring.done}/${ring.segments.length}`}</div>
      <div class="muted">${ring.streak} day ring streak</div></div></div>
    ${rows}
    <div class="row"><span class="label">Mood</span></div>
    <div class="mood">${chips(Array.from({ length: 10 }, (_, i) => ({ v: i + 1, t: i + 1 })), 'data-mood')}</div>
    <div class="bar"><a href="${APP_URL}" target="_blank">Open YouXP</a><button class="link" id="out">Sign out</button></div>`

  app.querySelectorAll('[data-sleep]').forEach(b => b.addEventListener('click', () => log('sleep_log', { hours_slept: +b.dataset.sleep }, `${b.dataset.sleep}h sleep logged`)))
  app.querySelectorAll('[data-water]').forEach(b => b.addEventListener('click', () => log('water_log', { oz: +b.dataset.water }, `+${b.dataset.water}oz logged`)))
  app.querySelectorAll('[data-mood]').forEach(b => b.addEventListener('click', () => log('mood_log', { mood: +b.dataset.mood }, `Mood ${b.dataset.mood} logged`)))
  document.getElementById('out').addEventListener('click', async () => { await signOut(); session = null; ring = null; xp = null; chrome.storage.local.remove('xpCache'); render() })
}

function showToast(msg) {
  document.getElementById('toast-msg').textContent = msg
  toast.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.hidden = true }, 5000)
}

async function log(table, row, msg) {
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
