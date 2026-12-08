import type { ReactNode } from 'react'

export function heroColor(base: string): string {
  return `color-mix(in srgb, ${base} 55%, black)`
}

interface LogHeroProps {
  color: string
  label: string
  value?: ReactNode
  unit?: string
  sub?: ReactNode
  children?: ReactNode
}

/** Loud colored band with a big number, bleeding to the page edges (Ledger log boards). */
export function LogHero({ color, label, value, unit, sub, children }: LogHeroProps) {
  return (
    <section
      style={{
        background: heroColor(color),
        color: 'white',
        margin: '-8px -20px 18px',
        padding: '22px 20px 24px',
        borderRadius: '0 0 32px 32px',
      }}
    >
      <div className="font-mono" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.12em', opacity: 0.8, textTransform: 'uppercase' }}>{label}</div>
      {value !== undefined && (
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 'clamp(64px, 24vw, 96px)', lineHeight: 0.9, letterSpacing: '-0.05em', marginTop: 10 }}>
          {value}
          {unit && <span className="font-mono" style={{ fontSize: 22, fontWeight: 500, marginLeft: 6, letterSpacing: 0 }}>{unit}</span>}
        </div>
      )}
      {sub && <div style={{ fontSize: 15, fontWeight: 600, marginTop: 8 }}>{sub}</div>}
      {children}
    </section>
  )
}

interface ChipProps {
  active?: boolean
  color?: string
  onClick?: () => void
  children: ReactNode
  onHero?: boolean
  ariaLabel?: string
}

/** 36px-visual pill chip with a 44px hit area. */
export function Chip({ active, color = 'var(--text-primary)', onClick, children, onHero, ariaLabel }: ChipProps) {
  const idle = onHero ? 'color-mix(in srgb, white 50%, transparent)' : 'var(--border-default)'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={active}
      style={{ minHeight: 44, background: 'transparent', border: 0, padding: 0, display: 'inline-flex', alignItems: 'center' }}
    >
      <span
        style={{
          display: 'inline-flex', alignItems: 'center', height: 36, padding: '0 14px', borderRadius: 18,
          fontSize: 13, fontWeight: 700,
          background: active ? color : 'transparent',
          color: active ? 'var(--surface-0)' : onHero ? 'white' : 'var(--text-primary)',
          border: `1.5px solid ${active ? color : idle}`,
        }}
      >
        {children}
      </span>
    </button>
  )
}

export const bigCtaStyle = (bg = 'var(--text-primary)', fg = 'var(--surface-0)'): React.CSSProperties => ({
  background: bg, color: fg, height: 56, borderRadius: 28, border: 0, fontWeight: 700, fontSize: 15,
})
