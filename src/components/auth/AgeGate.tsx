import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

// Shown once to accounts created through Google/Apple sign-in: they skip the signup form, so the 13+ and
// terms confirmation is recorded on the account itself (user_metadata.terms_accepted_at) instead.
export function AgeGate({ onDone }: { onDone: () => void }) {
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function accept() {
    setBusy(true); setErr('')
    const { error } = await supabase.auth.updateUser({ data: { terms_accepted_at: new Date().toISOString(), age_confirmed: true } })
    setBusy(false)
    if (error) { setErr('Could not save that. Try again.'); return }
    onDone()
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="agegate-title" style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'var(--surface-0)' }}>
      <div style={{ maxWidth: 380, width: '100%' }}>
        <h1 id="agegate-title" style={{ fontSize: 26, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>One quick thing</h1>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: '8px 0 16px' }}>
          Before you start, confirm the basics. We record this on your account.
        </p>
        <label className="flex items-start gap-3" style={{ cursor: 'pointer', minHeight: 44 }}>
          <input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} style={{ width: 22, height: 22, marginTop: 2 }} />
          <span style={{ fontSize: 14, color: 'var(--text-primary)' }}>
            I am 13 or older and I agree to the <Link to="/terms" target="_blank" style={{ color: 'var(--accent)' }}>Terms</Link> and <Link to="/privacy" target="_blank" style={{ color: 'var(--accent)' }}>Privacy Policy</Link>.
          </span>
        </label>
        {err && <p role="alert" style={{ color: 'var(--red)', fontSize: 13, marginTop: 8 }}>{err}</p>}
        <div className="flex gap-2" style={{ marginTop: 16 }}>
          <button type="button" disabled={!ok || busy} onClick={() => void accept()}
            style={{ minHeight: 48, padding: '0 20px', borderRadius: 12, border: 'none', background: 'var(--accent)', color: 'var(--base-bg)', fontWeight: 700, fontSize: 15, opacity: ok && !busy ? 1 : 0.5, cursor: ok ? 'pointer' : 'default' }}>
            {busy ? 'Saving...' : 'Continue'}
          </button>
          <button type="button" onClick={() => void supabase.auth.signOut()}
            style={{ minHeight: 48, padding: '0 20px', borderRadius: 12, border: '1.5px solid var(--text-primary)', background: 'transparent', color: 'var(--text-primary)', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>
            Sign out
          </button>
        </div>
      </div>
    </div>
  )
}
