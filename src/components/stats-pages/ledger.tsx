import type { CSSProperties, ReactNode } from 'react'

export interface Tone { bg: string; fg: string }

export const TONES: Tone[] = [
  { bg: 'var(--gold)',                                                                    fg: 'var(--color-ink)' },
  { bg: 'var(--accent)',                                                                  fg: 'var(--color-ink)' },
  { bg: 'var(--color-ink)',                                                               fg: 'var(--color-paper)' },
  { bg: 'color-mix(in srgb, var(--cat-cardio) 55%, var(--color-ink))',                    fg: 'var(--color-paper)' },
  { bg: 'var(--tier-monthly)',                                                            fg: 'var(--color-paper)' },
  { bg: 'color-mix(in srgb, var(--cat-cardio) 22%, var(--color-paper))',                  fg: 'var(--color-ink)' },
  { bg: 'color-mix(in srgb, var(--cat-wellness) 22%, var(--color-paper))',                fg: 'var(--color-ink)' },
]

export function toneAt(i: number): Tone { return TONES[i % TONES.length] }

export const MONO_LABEL: CSSProperties = {
  fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase',
}

export const BIG_NUM: CSSProperties = {
  fontFamily: 'var(--font-sans)', fontWeight: 700, lineHeight: 1, letterSpacing: '-0.04em',
}

export function LedgerCard({ children, style, className = '' }: { children: ReactNode; style?: CSSProperties; className?: string }) {
  return (
    <div
      className={className}
      style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 16, boxSizing: 'border-box', ...style }}
    >
      {children}
    </div>
  )
}

export function Pill({ children, bg = 'var(--accent)', fg = 'var(--color-ink)' }: { children: ReactNode; bg?: string; fg?: string }) {
  return (
    <span
      className="font-mono"
      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 26, padding: '0 10px', borderRadius: 13, background: bg, color: fg, fontSize: 12, fontWeight: 700 }}
    >
      {children}
    </span>
  )
}

export function BarRow({ label, value, pct, color = 'var(--accent)' }: { label: string; value: string; pct: number; color?: string }) {
  return (
    <div className="flex items-center gap-2.5" style={{ padding: '7px 0' }}>
      <span style={{ width: 62, fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{label}</span>
      <div style={{ flex: 1, height: 10, borderRadius: 5, background: 'var(--border-default)' }}>
        <div style={{ width: `${Math.min(Math.max(pct, 0), 1) * 100}%`, height: 10, borderRadius: 5, background: color }} />
      </div>
      <span className="font-mono" style={{ width: 44, textAlign: 'right', fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{value}</span>
    </div>
  )
}
