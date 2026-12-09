import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { Wordmark } from '../brand/Wordmark'
import { useModal } from '../../hooks/useModal'

// Shown once to accounts created through Google/Apple sign-in: they skip the signup form, so the 13+ and
// terms confirmation is recorded on the account itself (user_metadata.terms_accepted_at) instead.
export function AgeGate({ onDone, provider }: { onDone: () => void; provider?: string }) {
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  useModal(true, rootRef, () => {}, { history: false })
  const via = provider === 'google' ? 'Google' : provider === 'apple' ? 'Apple' : null

  async function accept() {
    setBusy(true); setErr('')
    const { error } = await supabase.auth.updateUser({ data: { terms_accepted_at: new Date().toISOString(), age_confirmed: true } })
    setBusy(false)
    if (error) { setErr('Could not save that. Try again.'); return }
    onDone()
  }

  const link: React.CSSProperties = { color: 'var(--text-primary)', textDecoration: 'underline', textUnderlineOffset: 3 }

  return (
    <div ref={rootRef} role="dialog" aria-modal="true" aria-labelledby="agegate-title"
      style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', padding: '28px 24px 24px', background: 'var(--surface-0)', boxSizing: 'border-box' }}>
      <Wordmark size={26} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: 420, width: '100%', margin: '0 auto' }}>
        <h1 id="agegate-title" style={{ fontFamily: '"Space Grotesk", system-ui, sans-serif', fontWeight: 800, fontSize: 46, lineHeight: 1, letterSpacing: '-0.03em', color: 'var(--text-primary)', margin: 0 }}>
          One quick thing<span style={{ color: 'var(--accent)' }}>.</span>
        </h1>
        <p style={{ fontSize: 15, color: 'var(--text-secondary)', margin: '14px 0 22px' }}>
          {via ? `Signed in with ${via}. ` : ''}Before your first log, confirm this and you are in.
        </p>

        <label style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 64, padding: '12px 16px', cursor: 'pointer', background: 'var(--card-bg)', border: '1.5px solid var(--border-default)', borderRadius: 18 }}>
          <input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)}
            style={{ position: 'absolute', opacity: 0, width: 26, height: 26, margin: 0 }} aria-label="I am 13 or older and agree to the Terms and Privacy Policy" />
          <span aria-hidden="true" style={{
            width: 26, height: 26, flexShrink: 0, borderRadius: 7, boxSizing: 'border-box',
            border: '2.5px solid var(--text-primary)', background: ok ? 'var(--accent)' : 'transparent',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {ok && (
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M3 8.5l3.2 3L13 4.5" stroke="var(--card-bg)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            )}
          </span>
          <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.35 }}>
            I am 13 or older and agree to the{' '}
            <Link to="/terms" target="_blank" onClick={e => e.stopPropagation()} style={link}>Terms</Link> and{' '}
            <Link to="/privacy" target="_blank" onClick={e => e.stopPropagation()} style={link}>Privacy Policy</Link>
          </span>
        </label>
        {err && <p role="alert" style={{ color: 'var(--red)', fontSize: 13, marginTop: 10 }}>{err}</p>}

        <button type="button" disabled={!ok || busy} onClick={() => void accept()}
          style={{ marginTop: 20, width: '100%', height: 52, borderRadius: 26, border: 'none', background: 'var(--accent)', color: 'var(--text-primary)', fontFamily: '"Space Grotesk", system-ui, sans-serif', fontWeight: 700, fontSize: 16, opacity: ok && !busy ? 1 : 0.4, cursor: ok && !busy ? 'pointer' : 'default' }}>
          {busy ? 'Saving...' : 'Continue'}
        </button>
        <button type="button" onClick={() => void supabase.auth.signOut()}
          style={{ alignSelf: 'center', minHeight: 44, padding: '0 16px', marginTop: 8, background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: 14, textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}>
          Sign out
        </button>
      </div>
    </div>
  )
}
