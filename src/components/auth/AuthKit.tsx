import type { CSSProperties, ReactNode } from 'react'
import { DumbbellIcon, BookIcon, DropletIcon, MoonIcon } from '../ui/Icon'

// Ledger auth primitives shared by Login, ResetPassword, AuthCallback, NotFound.

export const INK_ON_ACCENT = 'var(--text-primary)'

export const AUTH_INPUT: CSSProperties = {
  width:        '100%',
  height:       52,
  padding:      '0 14px',
  borderRadius: 14,
  background:   'var(--surface-1)',
  border:       '1.5px solid var(--border-default)',
  color:        'var(--text-primary)',
  fontSize:     15,
  fontWeight:   500,
  outline:      'none',
  transition:   'border-color 0.18s ease, box-shadow 0.18s ease',
  boxSizing:    'border-box',
}

export function authFocus(e: React.FocusEvent<HTMLInputElement>) {
  e.target.style.borderColor = 'var(--text-primary)'
  e.target.style.boxShadow   = '0 0 0 3px var(--accent-dim)'
}
export function authBlur(e: React.FocusEvent<HTMLInputElement>) {
  e.target.style.borderColor = 'var(--border-default)'
  e.target.style.boxShadow   = 'none'
}

export function AuthPage({ children, justify = 'flex-start' }: { children: ReactNode; justify?: CSSProperties['justifyContent'] }) {
  return (
    <div style={{ minHeight: '100dvh', background: 'var(--surface-0)', display: 'flex', justifyContent: 'center' }}>
      <div style={{
        width: '100%', maxWidth: 420, boxSizing: 'border-box',
        padding: 'calc(40px + env(safe-area-inset-top)) 26px calc(32px + env(safe-area-inset-bottom))',
        display: 'flex', flexDirection: 'column', justifyContent: justify,
      }}>
        {children}
      </div>
    </div>
  )
}

export function AuthWordmark({ size = 24 }: { size?: number }) {
  return (
    <span style={{ fontSize: size, fontWeight: 700, letterSpacing: '-0.03em', color: 'var(--text-primary)', lineHeight: 1 }}>
      You<span style={{ color: 'var(--accent)' }}>XP</span>
    </span>
  )
}

export function AuthLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="font-mono" style={{
      display: 'block', color: 'var(--text-secondary)', fontSize: 11, fontWeight: 600,
      letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 4,
    }}>
      {children}
    </label>
  )
}

export function PrimaryPill({ children, height = 50, ink = false, style, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { height?: number; ink?: boolean }) {
  return (
    <button
      {...rest}
      style={{
        width: '100%', minHeight: 44, height, borderRadius: height / 2, border: 'none',
        background: ink ? 'var(--text-primary)' : 'var(--accent)',
        color: ink ? 'var(--surface-0)' : INK_ON_ACCENT,
        fontSize: 15, fontWeight: 700, cursor: rest.disabled ? 'not-allowed' : 'pointer',
        opacity: rest.disabled ? 0.7 : 1,
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        ...style,
      }}
    >
      {children}
    </button>
  )
}

export function OutlinePill({ children, height = 46, style, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { height?: number }) {
  return (
    <button
      {...rest}
      style={{
        width: '100%', minHeight: 44, height, borderRadius: height / 2,
        border: '1.5px solid var(--text-primary)', background: 'transparent',
        color: 'var(--text-primary)', fontSize: 15, fontWeight: 700, cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        ...style,
      }}
    >
      {children}
    </button>
  )
}

const TILES: { icon: ReactNode; bg: string }[] = [
  { icon: <DumbbellIcon size={26} color="var(--surface-1)" />, bg: 'var(--accent)' },
  { icon: <MoonIcon     size={26} color="var(--surface-1)" />, bg: 'var(--chart-alt)' },
  { icon: <DropletIcon  size={26} color="var(--surface-1)" />, bg: 'var(--green)' },
  { icon: <BookIcon     size={26} color="var(--surface-1)" />, bg: 'var(--text-primary)' },
]

export function HeroTiles() {
  return (
    <div style={{ display: 'flex', gap: 8, marginTop: 26 }} aria-hidden="true">
      {TILES.map((t, i) => (
        <span key={i} style={{
          flex: 1, height: 64, borderRadius: 18, background: t.bg,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {t.icon}
        </span>
      ))}
    </div>
  )
}

export function AuthError({ children }: { children: ReactNode }) {
  return (
    <div role="alert" style={{
      padding: '10px 14px', borderRadius: 12, fontSize: 13, fontWeight: 600,
      background: 'color-mix(in srgb, var(--accent) 10%, transparent)',
      border: '1px solid color-mix(in srgb, var(--accent) 28%, transparent)',
      color: 'var(--text-primary)',
    }}>
      {children}
    </div>
  )
}
