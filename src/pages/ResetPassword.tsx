// ResetPassword — handles the Supabase password-recovery redirect link.
// Supabase sends an email link → user clicks → lands here with the session
// already restored via the URL hash. We just show a "choose new password" form.

import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { CheckIcon } from '../components/ui/Icon'
import { AuthPage, AuthWordmark, AuthLabel, AuthError, PrimaryPill, OutlinePill, AUTH_INPUT, authFocus, authBlur } from '../components/auth/AuthKit'

export function ResetPassword() {
  const [password,   setPassword]   = useState('')
  const [confirm,    setConfirm]    = useState('')
  const [showPass,   setShowPass]   = useState(false)
  const [status,     setStatus]     = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [error,      setError]      = useState<string | null>(null)
  const [ready,      setReady]      = useState(false)   // session from recovery link is live
  const navigate = useNavigate()

  // Supabase fires SIGNED_IN + PASSWORD_RECOVERY when the magic link is followed
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setReady(true)
      }
    })
    // Trust an existing session only when arriving via a recovery link (hash contains type=recovery)
    if (window.location.hash.includes('type=recovery')) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) setReady(true)
      })
    }
    return () => subscription.unsubscribe()
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match')
      return
    }

    setStatus('loading')
    const { error: updateErr } = await supabase.auth.updateUser({ password })
    if (updateErr) {
      setError(updateErr.message)
      setStatus('error')
    } else {
      setStatus('done')
      await supabase.auth.signOut({ scope: 'global' })
      setTimeout(() => navigate('/login'), 2000)
    }
  }

  return (
    <AuthPage>
      <div style={{ paddingTop: 30 }}>
        <AuthWordmark size={26} />
      </div>

      {status === 'done' ? (
        <div className="fade-in" style={{ textAlign: 'center', marginTop: 40 }}>
          <span style={{
            width: 96, height: 96, borderRadius: 30, background: 'var(--gold)',
            border: '3px solid var(--text-primary)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <CheckIcon size={44} color="var(--text-primary)" />
          </span>
          <h1 style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.03em', marginTop: 18, color: 'var(--text-primary)' }}>
            Password updated.
          </h1>
          <p style={{ fontSize: 15, lineHeight: 1.4, fontWeight: 500, color: 'var(--text-secondary)', margin: '8px 0 22px' }}>
            Taking you back to sign in.
          </p>
          <OutlinePill type="button" height={50} onClick={() => navigate('/login')}>Back to sign in</OutlinePill>
        </div>
      ) : (
        <>
          <h1 style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.03em', marginTop: 26, color: 'var(--text-primary)' }}>
            Choose a new password
          </h1>

          {!ready && (
            <p className="font-mono" style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 14 }}>
              Verifying reset link…
            </p>
          )}

          {ready && (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
              <div>
                <AuthLabel htmlFor="rp-new">New password</AuthLabel>
                <div style={{ position: 'relative' }}>
                  <input
                    id="rp-new"
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="8 or more characters"
                    autoComplete="new-password"
                    style={{ ...AUTH_INPUT, paddingRight: 64 }}
                    onFocus={authFocus}
                    onBlur={authBlur}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(p => !p)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="font-mono"
                    style={{
                      position: 'absolute', right: 0, top: 0, width: 60, height: 52,
                      background: 'none', border: 'none', cursor: 'pointer',
                      color: showPass ? 'var(--accent)' : 'var(--text-tertiary)', fontSize: 12, fontWeight: 600,
                    }}
                  >
                    {showPass ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <div>
                <AuthLabel htmlFor="rp-confirm">Confirm</AuthLabel>
                <input
                  id="rp-confirm"
                  type={showPass ? 'text' : 'password'}
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  placeholder="Repeat it"
                  autoComplete="new-password"
                  style={AUTH_INPUT}
                  onFocus={authFocus}
                  onBlur={authBlur}
                />
              </div>

              <p style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', margin: 0 }}>8 or more characters.</p>

              {error && <AuthError>{error}</AuthError>}

              <PrimaryPill type="submit" height={48} disabled={status === 'loading'} style={{ marginTop: 6 }}>
                {status === 'loading' ? 'Updating…' : 'Save password'}
              </PrimaryPill>
            </form>
          )}
        </>
      )}
    </AuthPage>
  )
}
