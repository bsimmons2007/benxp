import { LockupVertical, Wordmark, Mark } from '../brand/Wordmark'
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

export function AuthPage({ children, justify = 'flex-start', aside, variant = 'signup' }: { children: ReactNode; justify?: CSSProperties['justifyContent']; aside?: ReactNode; variant?: 'signup' | 'login' }) {
  return (
    <div className={aside ? `auth-wide auth-${variant}` : undefined} style={{ minHeight: '100dvh', background: 'var(--surface-0)', display: 'flex', justifyContent: 'center' }}>
      {aside && <style>{AUTH_WIDE_CSS}</style>}
      {aside && <div className="auth-aside">{aside}</div>}
      <div className="auth-col" style={{
        width: '100%', maxWidth: 420, boxSizing: 'border-box',
        padding: 'calc(40px + env(safe-area-inset-top)) 26px calc(32px + env(safe-area-inset-bottom))',
        display: 'flex', flexDirection: 'column', justifyContent: justify,
      }}>
        {children}
      </div>
    </div>
  )
}

const AUTH_WIDE_CSS = `
.auth-aside, .auth-desktop-only { display: none; }
@media (min-width: 1280px) {
  .auth-wide { align-items: center; gap: 72px; padding: 56px 70px; box-sizing: border-box; justify-content: space-between !important; }
  .auth-wide .auth-aside { display: block; flex: 1; max-width: 720px; }
  .auth-wide .auth-col {
    max-width: 640px !important; flex: 1; padding: 34px 44px !important;
    background: var(--surface-1); border: 3px solid var(--text-primary); border-radius: 28px;
    box-shadow: 10px 10px 0 var(--accent);
  }
  .auth-wide .auth-mobile-only { display: none !important; }
  .auth-wide .auth-desktop-only { display: block; }
  .auth-login { position: relative; overflow: hidden; justify-content: flex-end !important; padding: 0 120px 0 0 !important; }
  .auth-login .auth-aside { position: absolute; inset: 0; max-width: none; z-index: 0; }
  .auth-login .auth-col {
    position: relative; z-index: 1; flex: none; width: 470px; max-width: 470px !important;
    background: var(--surface-0); box-shadow: 10px 10px 0 var(--text-primary); padding: 34px 40px !important;
  }
  .auth-ticker-track { display: inline-flex; white-space: nowrap; animation: auth-marquee 50s linear infinite; }
  @keyframes auth-marquee { to { transform: translateX(-50%); } }
  @media (prefers-reduced-motion: reduce) { .auth-ticker-track { animation: none; } }
}
`

const TICKER = ['+285 XP Legs', '+50 XP Water goal', '+200 XP New PR', '+20 XP Sleep', '+250 XP Book finished', '+60 XP Workout day', '+47 XP Run 3.1 mi', '+50 XP Water goal']

export function LoginBackdrop() {
  return (
    <div aria-hidden="true">
      <div style={{ position: 'absolute', left: -90, top: 70 }}>
        <Mark size={900} />
      </div>
      <div style={{ position: 'absolute', left: 70, top: 46 }}>
        <Wordmark size={40} showPulse={false} color="var(--text-primary)" accent="var(--text-primary)" />
      </div>
      <div className="font-mono" style={{
        position: 'absolute', left: 0, right: 0, bottom: 0, height: 60, background: 'var(--text-primary)', color: 'var(--surface-0)',
        display: 'flex', alignItems: 'center', overflow: 'hidden', fontSize: 21, fontWeight: 700,
      }}>
        <div className="auth-ticker-track" style={{ paddingLeft: 30 }}>
          {[0, 1].flatMap(k => TICKER.map((t, i) => <span key={`${k}-${i}`} style={{ marginRight: 46 }}>{t}</span>))}
        </div>
      </div>
    </div>
  )
}

export function SignupLedgerAside() {
  const rows = [
    { t: 'Account created', n: 'Today', xp: 20, op: 1 },
    { t: 'Log a glass of water', n: 'Next', xp: 15, op: 0.6 },
    { t: "Log last night's sleep", n: 'Then', xp: 20, op: 0.45 },
    { t: 'Log your first set', n: 'Whenever', xp: 15, op: 0.3 },
  ]
  return (
    <div>
      <Wordmark size={40} showPulse={false} />
      <div className="font-mono" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.14em', color: 'var(--text-secondary)', marginTop: 40 }}>DAY ONE</div>
      <h2 style={{ fontSize: 80, fontWeight: 700, lineHeight: 0.92, letterSpacing: '-0.05em', margin: '6px 0 20px', color: 'var(--text-primary)' }}>
        Your ledger<br />starts here<span style={{ color: 'var(--accent)' }}>.</span>
      </h2>
      <div style={{ borderTop: '3px solid var(--text-primary)' }}>
        {rows.map(r => (
          <div key={r.t} style={{ display: 'flex', alignItems: 'center', gap: 16, height: 74, borderBottom: '1.5px solid var(--border-default)', opacity: r.op }}>
            <span style={{ width: 46, height: 46, borderRadius: 14, background: 'var(--accent)', flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>{r.t}</div>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>{r.n}</div>
            </div>
            <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-0.03em', color: 'var(--accent)' }}>+{r.xp}</div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 18, display: 'flex', gap: 10 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', height: 36, padding: '0 14px', borderRadius: 18, background: 'color-mix(in srgb, var(--accent) 18%, var(--surface-1))', fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Starter bonus: +50 XP</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', height: 36, padding: '0 14px', borderRadius: 18, background: 'var(--surface-2)', fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>5 quick logs to finish</span>
      </div>
    </div>
  )
}

export function AuthWordmark({ size = 24 }: { size?: number }) {
  return (
    <LockupVertical size={size * 1.6} />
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
