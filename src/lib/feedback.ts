import { getPref, setPref } from './prefs'

export type BuzzKind = 'log' | 'levelup' | 'pr' | 'claim'

const PATTERNS: Record<BuzzKind, number | number[]> = {
  log: 12,
  claim: [14, 40, 14],
  pr: [20, 40, 20, 40, 40],
  levelup: [20, 40, 20, 40, 20, 40, 60],
}

export function hapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
}

export function hapticsEnabled(): boolean {
  return getPref<boolean>('haptics', true)
}

export function setHaptics(on: boolean): void {
  setPref('haptics', on)
}

/** Vibrate for a log/celebration moment when haptics are on and supported. */
export function buzz(kind: BuzzKind = 'log'): void {
  if (!hapticsSupported() || !hapticsEnabled()) return
  try { navigator.vibrate(PATTERNS[kind]) } catch { /* unsupported or blocked */ }
}

export function confettiEnabled(): boolean {
  return getPref<boolean>('confetti', true)
}

export function setConfetti(on: boolean): void {
  setPref('confetti', on)
}
