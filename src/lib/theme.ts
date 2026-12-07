import { getAmbientForTheme, ambientScene, setAmbientSceneId, ambientEnabled } from './sounds'
import { getPref, setPref } from './prefs'

export interface Theme {
  id: string
  name: string
  emoji: string
  accent: string
  lightAccent?: string  // explicit dark accent for light mode; auto-computed if absent
  accentDim: string
  orb1: string
  orb2: string
  orb3: string
  cardBg: string
  navBg: string
  baseBg: string
  bgMid: string
  bgDeep: string
}

// ── Light mode helpers ────────────────────────────────────────────────────────

/** Convert 6-char hex + alpha (0–1) → rgba string */
export function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

/** Darken a hex color by ~45% — makes bright dark-mode accents readable on white */
export function darkenForLight(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  const f = 0.55
  return `#${Math.round(r * f).toString(16).padStart(2, '0')}${Math.round(g * f).toString(16).padStart(2, '0')}${Math.round(b * f).toString(16).padStart(2, '0')}`
}

export function isLightMode(): boolean {
  const saved = getPref<string | null>('lightMode', null)
  return saved === null ? true : saved === 'true'  // default: light mode for new users
}

export function setLightMode(on: boolean) {
  setPref('lightMode', String(on))
}

export const DEFAULT_THEME: Theme = {
  id: 'coral',
  name: 'Coral',
  emoji: 'Coral',
  accent: '#e5443f',
  lightAccent: '#c0302b',
  accentDim: 'rgba(229,68,63,0.2)',
  orb1: 'rgba(229,68,63,0.22)',
  orb2: 'rgba(160,40,20,0.16)',
  orb3: 'rgba(229,68,63,0.06)',
  cardBg: 'rgba(26,8,6,0.75)',
  navBg: 'rgba(14,4,3,0.96)',
  baseBg: '#1a0806',
  bgMid: '#220a07',
  bgDeep: '#130504',
}

const DEFAULT_ID = DEFAULT_THEME.id
const VARS_KEY = 'youxp-theme-vars'
const VARS_VERSION = 1

let palettesPromise: Promise<Theme[]> | null = null

/** Lazily loads every theme (default first). The palette chunk is only fetched on demand. */
export function loadAllThemes(): Promise<Theme[]> {
  palettesPromise ??= import('./themePalettes').then(m => [DEFAULT_THEME, ...m.PALETTES])
  return palettesPromise
}

export async function getThemeById(id: string | null | undefined): Promise<Theme> {
  if (!id || id === DEFAULT_ID) return DEFAULT_THEME
  const all = await loadAllThemes()
  return all.find(t => t.id === id) ?? DEFAULT_THEME
}

/** Resolved CSS-variable map for a theme in light or dark mode. */
export function themeVars(theme: Theme, light: boolean): Record<string, string> {
  if (light) {
    const la = theme.lightAccent ?? darkenForLight(theme.accent)
    return {
      '--accent':        la,
      '--accent-dim':    hexToRgba(la, 0.14),
      '--accent-subtle': hexToRgba(la, 0.08),
      '--accent-tint':   hexToRgba(la, 0.05),
      '--surface-0': '#f3efe6',
      '--surface-1': '#fffdf8',
      '--surface-2': '#ece6d9',
      '--surface-3': '#fffdf8',
      '--card-bg':     '#fffdf8',
      '--nav-bg':      '#f3efe6',
      '--border-default': '#ddd6c6',
      '--border-subtle':  '#e6e0d2',
      '--text-primary':   '#1c1b19',
      '--base-bg':     '#f3efe6',
      '--bg-mid':      '#ede8df',
      '--bg-deep':     '#e6e0d6',
      '--input-bg':    '#ece6d9',
      '--card-shadow': '0 1px 3px rgba(0,0,0,0.07), 0 2px 8px rgba(0,0,0,0.06)',
      '--orb1': 'transparent',
      '--orb2': 'transparent',
      '--orb3': 'transparent',
    }
  }
  const accent = theme.accent
  return {
    '--accent':        accent,
    '--accent-dim':    theme.accentDim,
    '--accent-subtle': hexToRgba(accent, 0.08),
    '--accent-tint':   hexToRgba(accent, 0.04),
    '--surface-0': theme.baseBg,
    '--surface-1': theme.cardBg,
    '--surface-2': theme.bgMid,
    '--surface-3': theme.bgDeep,
    '--card-bg':     theme.cardBg,
    '--nav-bg':      theme.navBg,
    '--base-bg':     theme.baseBg,
    '--bg-mid':      theme.bgMid,
    '--bg-deep':     theme.bgDeep,
    '--input-bg':    'rgba(255,255,255,0.04)',
    '--card-shadow': '0 2px 8px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.04)',
    '--orb1': 'transparent',
    '--orb2': 'transparent',
    '--orb3': 'transparent',
  }
}

function paintVars(vars: Record<string, string>, light: boolean) {
  const r = document.documentElement
  for (const k in vars) r.style.setProperty(k, vars[k])
  if (light) r.removeAttribute('data-mode')   // no attribute = light (CSS :root defaults)
  else r.setAttribute('data-mode', 'dark')
}

export function applyTheme(theme: Theme, light = isLightMode()) {
  const vars = themeVars(theme, light)
  paintVars(vars, light)
  try {
    localStorage.setItem(VARS_KEY, JSON.stringify({ v: VARS_VERSION, id: theme.id, light, vars }))
  } catch { /* quota */ }
}

/** Saved theme id (pref), ignoring time-of-day. */
function savedThemeId(): string {
  return getPref<string | null>('theme', null) ?? DEFAULT_ID
}

/** Resolves the saved theme; non-default palettes load asynchronously. */
export function loadTheme(): Promise<Theme> {
  return getThemeById(savedThemeId())
}

// ── Time-of-day auto theme ─────────────────────────────────────
const TOD_MAP: Array<{ from: number; to: number; id: string }> = [
  { from:  5, to:  8, id: 'sunrise'  },   // dawn
  { from:  8, to: 17, id: ''         },   // day — no override
  { from: 17, to: 20, id: 'dusk'     },   // golden hour
  { from: 20, to: 23, id: 'midnight' },   // evening
  { from: 23, to: 24, id: 'void'     },   // late night
  { from:  0, to:  5, id: 'void'     },   // deep night
]

export function timeThemeEnabled(): boolean {
  return getPref<string | null>('timeTheme', null) === 'true'
}

export function setTimeThemeEnabled(on: boolean) {
  setPref('timeTheme', String(on))
}

/** Returns the theme override ID for the current hour, or null if no override. */
export function getTimeOfDayThemeId(): string | null {
  if (!timeThemeEnabled()) return null
  const h = new Date().getHours()
  for (const slot of TOD_MAP) {
    if (h >= slot.from && h < slot.to) return slot.id || null
  }
  return null
}

function targetThemeId(): string {
  return getTimeOfDayThemeId() ?? savedThemeId()
}

/**
 * Synchronous first-paint theme. The default theme is applied directly; a
 * non-default theme is applied from the cached resolved variable map (written
 * by applyTheme) so there is no flash while the palette chunk loads.
 */
export function applyBootTheme() {
  const id = targetThemeId()
  const light = isLightMode()
  if (id === DEFAULT_ID) { applyTheme(DEFAULT_THEME, light); return }
  try {
    const raw = localStorage.getItem(VARS_KEY)
    if (!raw) return
    const c = JSON.parse(raw) as { v?: number; id?: string; light?: boolean; vars?: Record<string, string> }
    if (c.v === VARS_VERSION && c.id === id && c.light === light && c.vars) paintVars(c.vars, light)
  } catch { /* ignore bad cache */ }
}

/** Applies the time-of-day override (if enabled), falling back to saved user theme. */
export function applyTimeOrSavedTheme(): Promise<Theme> {
  const id = targetThemeId()
  const light = isLightMode()
  if (id === DEFAULT_ID) {
    applyTheme(DEFAULT_THEME, light)
    return Promise.resolve(DEFAULT_THEME)
  }
  return getThemeById(id).then(theme => {
    // Skip if the target changed while the chunk was loading.
    if (targetThemeId() === id && isLightMode() === light) applyTheme(theme, light)
    return theme
  })
}

export function saveTheme(theme: Theme) {
  setPref('theme', theme.id)
  applyTheme(theme)
  const recommended = getAmbientForTheme(theme.id)
  if (ambientScene() !== recommended) {
    setAmbientSceneId(recommended, ambientEnabled())
  }
}
