import { useState, type ReactNode } from 'react'
import { supabase } from '../../lib/supabase'
import { Wordmark } from '../brand/Wordmark'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { AuthLabel, AuthError, PrimaryPill, AUTH_INPUT, authFocus, authBlur } from './AuthKit'

export const BACK_LINK_COLOR = 'color-mix(in srgb, var(--accent) 78%, var(--text-primary))'

/** Coral band, huge headline, centered ink-bordered card with a hard shadow. */
export function ResetShell({ headline, children }: { headline: ReactNode; children: ReactNode }) {
  const desktop = useIsDesktop()
  return (
    <div style={{ minHeight: '100dvh', background: 'var(--surface-0)', position: 'relative', overflow: 'hidden', color: 'var(--text-primary)' }}>
      <div aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, right: 0, height: desktop ? 430 : 330, background: 'var(--accent)' }} />
      <div style={{ position: 'relative', padding: desktop ? '44px 60px 0' : 'calc(24px + env(safe-area-inset-top)) 22px 0' }}>
        <Wordmark size={desktop ? 40 : 30} color="var(--color-ink)" accent="var(--color-ink)" showPulse={false} />
      </div>
      <h1 style={{
        position: 'relative', textAlign: 'center', margin: desktop ? '36px 0 0' : '26px 0 0', padding: '0 16px',
        fontSize: desktop ? 120 : 50, fontWeight: 700, lineHeight: 0.9, letterSpacing: '-0.06em', color: 'var(--color-ink)',
      }}>
        {headline}
      </h1>
      <div style={{
        position: 'relative', boxSizing: 'border-box', width: `min(440px, calc(100% - 32px))`, margin: desktop ? '66px auto 48px' : '40px auto 40px',
        background: 'var(--surface-1)', border: '3px solid var(--text-primary)', boxShadow: '8px 8px 0 var(--text-primary)', borderRadius: 26, padding: 28,
      }}>
        {children}
      </div>
    </div>
  )
}

/** Request-a-reset-link screen (Login > Forgot password). */
export function ForgotPanel({ initialEmail, onBack }: { initialEmail?: string; onBack: () => void }) {
  const [email, setEmail] = useState(initialEmail ?? '')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('Enter a valid email.'); return }
    setError(null)
    setState('sending')
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password?reset=1` })
    if (err) { setError(err.message); setState('idle'); return }
    setState('sent')
  }

  return (
    <ResetShell headline={<>Forgot it?<br />Happens.</>}>
      <h2 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>{state === 'sent' ? 'Check your inbox' : 'Reset your password'}</h2>
      <p style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-secondary)', margin: '4px 0 0' }}>
        {state === 'sent' ? `We sent a link to ${email}. It works for one hour.` : 'We will email you a link. It works for one hour.'}
      </p>
      {state !== 'sent' && (
        <form onSubmit={submit} style={{ marginTop: 12 }}>
          <AuthLabel htmlFor="forgot-email">Email</AuthLabel>
          <input
            id="forgot-email" type="email" autoComplete="email" placeholder="you@email.com" autoFocus
            value={email} onChange={e => setEmail(e.target.value)} style={AUTH_INPUT} onFocus={authFocus} onBlur={authBlur}
          />
          {error && <div style={{ marginTop: 10 }}><AuthError>{error}</AuthError></div>}
          <PrimaryPill type="submit" ink height={54} disabled={state === 'sending'} style={{ marginTop: 16 }}>
            {state === 'sending' ? 'Sending...' : 'Send reset link'}
          </PrimaryPill>
        </form>
      )}
      <div style={{ textAlign: 'center', marginTop: 14 }}>
        <button type="button" onClick={onBack} style={{ minHeight: 44, background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 700, color: BACK_LINK_COLOR }}>
          Back to sign in
        </button>
      </div>
    </ResetShell>
  )
}
