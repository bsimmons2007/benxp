import { clearUserLocalState } from '../lib/session'
import { useState, useRef, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useStore } from '../store/useStore'
import { logAuditEvent } from '../lib/audit'
import { ForgotPanel, BACK_LINK_COLOR } from '../components/auth/ResetShell'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { Wordmark } from '../components/brand/Wordmark'
import { CheckIcon } from '../components/ui/Icon'
import {
  AuthPage, SignupLedgerAside, LoginBackdrop, AuthWordmark, AuthLabel, AuthError, HeroTiles, PrimaryPill, OutlinePill,
  AUTH_INPUT, authFocus, authBlur, INK_ON_ACCENT,
} from '../components/auth/AuthKit'

interface AuthForm {
  name:     string
  email:    string
  password: string
  confirm:  string
}

// ── Friendly Supabase error map (login only — signup always generic) ─────────
const ERROR_MAP: Record<string, string> = {
  'Invalid login credentials':             'Wrong email or password.',
  'Email not confirmed':                   'Check your inbox to confirm your email first.',
  'Password should be at least 6 characters': 'Password must be at least 8 characters.',
  'signup_disabled':                       'Sign-ups are currently disabled.',
  'invalid_credentials':                   'Wrong email or password.',
  'email_not_confirmed':                   'Check your inbox to confirm your email first.',
}

// ── Login rate limiting ────────────────────────────────────────
const RATE_KEY        = 'youxp-login-attempts'
const LOCKOUT_KEY     = 'youxp-login-lockout'
const MAX_ATTEMPTS    = 5
const BASE_LOCKOUT_MS = 30_000

function getAttempts(): number { return parseInt(localStorage.getItem(RATE_KEY) ?? '0', 10) }
function getLockout():  number { return parseInt(localStorage.getItem(LOCKOUT_KEY) ?? '0', 10) }
function recordFailure() {
  const attempts = getAttempts() + 1
  localStorage.setItem(RATE_KEY, String(attempts))
  if (attempts >= MAX_ATTEMPTS) {
    const lockoutMs = BASE_LOCKOUT_MS * Math.pow(2, Math.max(0, attempts - MAX_ATTEMPTS))
    localStorage.setItem(LOCKOUT_KEY, String(Date.now() + lockoutMs))
  }
}
function clearRateLimit() {
  localStorage.removeItem(RATE_KEY)
  localStorage.removeItem(LOCKOUT_KEY)
}

function friendlyError(msg: string): string {
  for (const [key, friendly] of Object.entries(ERROR_MAP)) {
    if (msg.toLowerCase().includes(key.toLowerCase())) return friendly
  }
  return msg
}

export function Login() {
  const [mode,        setMode]        = useState<'login' | 'signup'>('login')
  const [forgot,      setForgot]      = useState(false)
  const desktop = useIsDesktop()
  const lastLevel = parseInt(localStorage.getItem('youxp-last-seen-level') ?? '0', 10) || 0
  const [error,       setError]       = useState<string | null>(null)
  const [resetMsg,    setResetMsg]    = useState<string | null>(null)
  const [showPass,    setShowPass]    = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [capsLock,    setCapsLock]    = useState(false)
  const [rememberMe,  setRememberMe]  = useState(() => localStorage.getItem('youxp-remember-me') !== 'false')
  const [success,     setSuccess]     = useState(false)
  const [modeKey,     setModeKey]     = useState(0)
  const [agreedToAge, setAgreedToAge] = useState(false)
  const [lockedUntil, setLockedUntil] = useState<number>(() => getLockout())
  const [lockTick,    setLockTick]    = useState(0)

  const emailRef    = useRef<HTMLInputElement | null>(null)
  const passwordRef = useRef<HTMLInputElement | null>(null)

  const { register, handleSubmit, watch, setValue, setFocus, formState: { isSubmitting, errors } } = useForm<AuthForm>()
  const navigate   = useNavigate()
  const location   = useLocation()
  const resetStore = useStore(s => s.reset)

  // Pre-fill "password updated" message if redirected from reset flow
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (params.get('reset') === '1') setResetMsg('Password updated — sign back in.')
  }, [location.search])

  // Auto-focus email on desktop
  useEffect(() => {
    if (window.innerWidth >= 768) setTimeout(() => setFocus('email'), 100)
  }, [setFocus])

  // Lockout countdown ticker
  useEffect(() => {
    if (lockedUntil <= Date.now()) return
    const id = setInterval(() => setLockTick(t => t + 1), 1000)
    return () => clearInterval(id)
  }, [lockedUntil])

  const onSubmit = async (data: AuthForm) => {
    setError(null)
    setResetMsg(null)

    // Check lockout before doing anything
    const lockRemaining = getLockout() - Date.now()
    if (lockRemaining > 0) {
      setLockedUntil(getLockout())
      return
    }

    if (mode === 'signup') {
      if (data.password !== data.confirm) { setError('Passwords do not match.'); return }
      if (!agreedToAge) { setError('You must confirm you are 13 or older to create an account.'); return }
    }

    await supabase.auth.signOut()
    await clearUserLocalState()
    resetStore()

    if (mode === 'signup') {
      const { data: signUpData } = await supabase.auth.signUp({
        email: data.email, password: data.password,
        options: { data: { name: (data.name ?? '').trim(), terms_accepted_at: new Date().toISOString(), age_confirmed: true } },
      })
      // If Supabase email confirmation is disabled, signUp returns a live session — redirect straight in
      if (signUpData?.session) {
        clearRateLimit()
        setSuccess(true)
        setTimeout(() => navigate('/'), 420)
        return
      }
      // Confirmation required (or generic fallback — never reveal whether email exists)
      setSuccess(true)
      setResetMsg('Check your email to confirm your account and get started.')
      return
    }

    const { error: authErr } = await supabase.auth.signInWithPassword({
      email: data.email, password: data.password,
    })

    if (authErr) {
      recordFailure()
      logAuditEvent('login_failed', { email: data.email })
      const newLockout = getLockout()
      setLockedUntil(newLockout)
      const attempts = getAttempts()
      if (attempts >= MAX_ATTEMPTS) {
        const secs = Math.ceil((newLockout - Date.now()) / 1000)
        setError(`Too many failed attempts. Try again in ${secs}s.`)
      } else {
        setError(friendlyError(authErr.message))
        setValue('password', '')
        setTimeout(() => passwordRef.current?.focus(), 50)
      }
    } else {
      clearRateLimit()
      logAuditEvent('login_success')
      localStorage.setItem('youxp-remember-me', String(rememberMe))
      if (!rememberMe) {
        // Move session token to sessionStorage so it doesn't survive browser restart
        const tokenKey = Object.keys(localStorage).find(k => k.startsWith('sb-') && k.endsWith('-auth-token'))
        if (tokenKey) {
          sessionStorage.setItem(tokenKey, localStorage.getItem(tokenKey)!)
          localStorage.removeItem(tokenKey)
        }
      }
      setSuccess(true)
      const from = (location.state as { from?: string })?.from ?? '/'
      setTimeout(() => navigate(from), 420)
    }
  }

  function switchMode(next: 'login' | 'signup') {
    setMode(next)
    setModeKey(k => k + 1)
    setError(null)
    setResetMsg(null)
    setShowPass(false)
    setShowConfirm(false)
  }

  const emailReg     = register('email',    { required: 'Email is required.' })
  const passwordReg  = register('password', { required: 'Password is required.', minLength: { value: 8, message: 'Password must be at least 8 characters' } })

  // Password strength
  const pw = watch('password') ?? ''
  const pwStrength = pw.length === 0 ? 0 : pw.length < 8 ? 1 : /[^a-zA-Z0-9]/.test(pw) && pw.length >= 12 ? 3 : 2
  const pwLabels   = ['', 'Weak', 'Fair', 'Strong']

  // Email inline validation
  const emailVal = watch('email') ?? ''
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)

  const strengthColors = ['transparent', 'var(--accent)', 'var(--gold)', 'var(--green)']
  const locked = lockedUntil > Date.now()
  const errText = errors.password?.message ?? error

  if (forgot) return <ForgotPanel initialEmail={emailVal} onBack={() => setForgot(false)} />

  const leftOff = !desktop && mode === 'login' && lastLevel > 1

  return (
    <AuthPage variant={mode} aside={mode === 'signup' ? <SignupLedgerAside /> : <LoginBackdrop />}>
      <div className="auth-mobile-only" style={{ padding: '0 0 0' }}>
        {leftOff ? (
          <div>
            <Wordmark size={24} showPulse={false} />
            <div aria-hidden="true" style={{ fontSize: 150, fontWeight: 700, lineHeight: 0.85, letterSpacing: '-0.07em', color: 'var(--accent)', marginTop: 16 }}>{lastLevel}</div>
            <h1 className="font-mono" aria-label={`Level ${lastLevel}. Where you left off`} style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', letterSpacing: '0.14em', margin: '4px 0 0' }}>
              WHERE YOU LEFT OFF
            </h1>
          </div>
        ) : (
          <>
            <AuthWordmark />
            <HeroTiles />
            <h1 style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.03em', margin: '18px 0 0', color: 'var(--text-primary)' }}>
              {mode === 'login' ? 'Everything you do earns XP.' : 'Pick what you want to level up.'}
            </h1>
          </>
        )}
      </div>

      <div className="auth-desktop-only">
        <h1 style={{ fontSize: 40, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.03em', margin: 0, color: 'var(--text-primary)' }}>{mode === 'signup' ? 'Create your account' : 'Sign in'}</h1>
        <p style={{ fontSize: 16, fontWeight: 500, color: 'var(--text-secondary)', margin: '8px 0 4px' }}>{mode === 'signup' ? 'Free. Takes a minute.' : 'Welcome back.'}</p>
      </div>

      {resetMsg && (
        <div role="status" style={{
          marginTop: 14, padding: '10px 14px', borderRadius: 12, fontSize: 13, fontWeight: 600, textAlign: 'center',
          background: 'color-mix(in srgb, var(--green) 12%, transparent)',
          border: '1px solid color-mix(in srgb, var(--green) 30%, transparent)',
          color: 'var(--text-primary)',
        }}>
          {resetMsg}
        </div>
      )}

      <form
        key={`form-${modeKey}`}
        onSubmit={handleSubmit(onSubmit)}
        className={success ? 'login-success-out' : modeKey > 0 ? 'mode-switch-pulse' : 'fade-in'}
        style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 14 }}
      >
        {mode === 'signup' && (
          <div>
            <AuthLabel htmlFor="auth-name">Name</AuthLabel>
            <input
              id="auth-name"
              type="text"
              autoComplete="given-name"
              placeholder="First name"
              {...register('name', { required: 'Name is required.', maxLength: 64 })}
              style={AUTH_INPUT}
              onFocus={authFocus}
              onBlur={authBlur}
            />
          </div>
        )}

        <div>
          <AuthLabel htmlFor="auth-email">Email</AuthLabel>
          <div style={{ position: 'relative' }}>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              placeholder="you@email.com"
              {...emailReg}
              ref={e => { emailReg.ref(e); (emailRef as React.MutableRefObject<HTMLInputElement | null>).current = e }}
              style={{ ...AUTH_INPUT, paddingRight: 42 }}
              onFocus={authFocus}
              onBlur={authBlur}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); passwordRef.current?.focus() } }}
            />
            {emailValid && emailVal.length > 0 && (
              <span style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', display: 'flex' }}>
                <CheckIcon size={16} color="var(--green)" />
              </span>
            )}
          </div>
        </div>

        <div>
          <AuthLabel htmlFor="auth-password">Password</AuthLabel>
          <div style={{ position: 'relative' }}>
            <input
              id="auth-password"
              type={showPass ? 'text' : 'password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder={mode === 'login' ? 'Password' : '8 or more characters'}
              {...passwordReg}
              ref={e => { passwordReg.ref(e); (passwordRef as React.MutableRefObject<HTMLInputElement | null>).current = e }}
              style={{ ...AUTH_INPUT, paddingRight: 50 }}
              onFocus={authFocus}
              onBlur={authBlur}
              onKeyDown={e => {
                setCapsLock(e.getModifierState('CapsLock'))
                if (e.key === 'Enter' && mode === 'login') handleSubmit(onSubmit)()
              }}
              onKeyUp={e => setCapsLock(e.getModifierState('CapsLock'))}
            />
            <button
              type="button"
              onClick={() => setShowPass(p => !p)}
              aria-label={showPass ? 'Hide password' : 'Show password'}
              style={{
                position: 'absolute', right: 0, top: 0, width: 48, height: 52,
                background: 'none', border: 'none', cursor: 'pointer',
                color: showPass ? 'var(--accent)' : 'var(--text-tertiary)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <EyeIcon open={showPass} />
            </button>
          </div>

          {capsLock && (
            <p className="font-mono" style={{ color: 'var(--text-secondary)', fontSize: 11, marginTop: 4 }}>Caps Lock is on</p>
          )}

          {mode === 'signup' && pw.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <div style={{ display: 'flex', gap: 4 }}>
                {[1, 2, 3].map(lvl => (
                  <div key={lvl} style={{
                    flex: 1, height: 3, borderRadius: 2,
                    background: pwStrength >= lvl ? strengthColors[pwStrength] : 'var(--border-default)',
                    transition: 'background 0.2s ease',
                  }} />
                ))}
              </div>
              <p className="font-mono" style={{ color: 'var(--text-secondary)', fontSize: 11, marginTop: 3 }}>{pwLabels[pwStrength]}</p>
            </div>
          )}

          {mode === 'login' && (
            <button
              type="button"
              onClick={() => { setError(null); setForgot(true) }}
              style={{
                background: 'none', border: 'none', cursor: 'pointer', padding: '10px 0 0', minHeight: 44,
                color: 'var(--text-secondary)', fontSize: 13, fontWeight: 600, textDecoration: 'underline',
              }}
            >
              Forgot password?
            </button>
          )}
        </div>

        {mode === 'signup' && (
          <div>
            <AuthLabel htmlFor="auth-confirm">Confirm</AuthLabel>
            <div style={{ position: 'relative' }}>
              <input
                id="auth-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Repeat it"
                {...register('confirm', { required: mode === 'signup' })}
                style={{ ...AUTH_INPUT, paddingRight: 50 }}
                onFocus={authFocus}
                onBlur={authBlur}
              />
              <button
                type="button"
                onClick={() => setShowConfirm(p => !p)}
                aria-label={showConfirm ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute', right: 0, top: 0, width: 48, height: 52,
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: showConfirm ? 'var(--accent)' : 'var(--text-tertiary)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                <EyeIcon open={showConfirm} />
              </button>
            </div>
          </div>
        )}

        {mode === 'signup' && (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginTop: 2 }}>
            <button
              type="button"
              role="checkbox"
              aria-checked={agreedToAge}
              aria-label="I am 13 or older and agree to the Terms and Privacy Policy"
              onClick={() => setAgreedToAge(v => !v)}
              style={{
                width: 44, height: 44, margin: '-11px -11px -11px -11px', flexShrink: 0, background: 'none', border: 'none', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <span style={{
                width: 22, height: 22, borderRadius: 7,
                border: `1.5px solid ${agreedToAge ? 'var(--accent)' : 'var(--border-default)'}`,
                background: agreedToAge ? 'var(--accent)' : 'var(--surface-1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {agreedToAge && <CheckIcon size={14} color={INK_ON_ACCENT} />}
              </span>
            </button>
            <span style={{ fontSize: 12, lineHeight: 1.4, fontWeight: 500, color: 'var(--text-secondary)', paddingTop: 1 }}>
              I am 13 or older and agree to the{' '}
              <button type="button" onClick={() => window.open('/terms', '_blank')}
                style={{ background: 'none', border: 'none', color: 'inherit', textDecoration: 'underline', cursor: 'pointer', padding: 0, font: 'inherit' }}>
                Terms
              </button>{' '}and{' '}
              <button type="button" onClick={() => window.open('/privacy', '_blank')}
                style={{ background: 'none', border: 'none', color: 'inherit', textDecoration: 'underline', cursor: 'pointer', padding: 0, font: 'inherit' }}>
                Privacy Policy
              </button>.
            </span>
          </div>
        )}

        {mode === 'login' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              role="checkbox"
              aria-checked={rememberMe}
              aria-label="Remember me"
              onClick={() => setRememberMe(v => !v)}
              style={{
                width: 44, height: 44, margin: '-11px', flexShrink: 0, background: 'none', border: 'none', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <span style={{
                width: 22, height: 22, borderRadius: 7,
                border: `1.5px solid ${rememberMe ? 'var(--accent)' : 'var(--border-default)'}`,
                background: rememberMe ? 'var(--accent)' : 'var(--surface-1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {rememberMe && <CheckIcon size={14} color={INK_ON_ACCENT} />}
              </span>
            </button>
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Remember me</span>
          </div>
        )}

        {locked && (
          <AuthError>
            Too many attempts. Try again in {Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000))}s.
            <span style={{ display: 'none' }}>{lockTick}</span>
          </AuthError>
        )}

        {errText && !locked && <AuthError>{errText}</AuthError>}

        <PrimaryPill type="submit" disabled={isSubmitting || locked} style={{ marginTop: 2 }}>
          {isSubmitting
            ? <><SpinnerIcon /> Loading…</>
            : mode === 'login' ? 'Sign in' : 'Create account'}
        </PrimaryPill>
      </form>

      <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
        <OutlinePill
          type="button"
          onClick={() => supabase.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: `${window.location.origin}/auth/callback` },
          })}
        >
          <GoogleIcon /> Google
        </OutlinePill>
        <OutlinePill
          type="button"
          onClick={() => supabase.auth.signInWithOAuth({
            provider: 'apple',
            options: { redirectTo: `${window.location.origin}/auth/callback` },
          })}
        >
          <AppleIcon /> Apple
        </OutlinePill>
      </div>

      <p style={{ textAlign: 'center', marginTop: 8, fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
        {mode === 'login' ? 'New here? ' : 'Have an account? '}
        <button
          type="button"
          onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
          style={{
            background: 'none', border: 'none', padding: '12px 0', minHeight: 44, cursor: 'pointer',
            color: BACK_LINK_COLOR, font: 'inherit', textDecoration: 'underline',
          }}
        >
          {mode === 'login' ? 'Create an account' : 'Sign in'}
        </button>
      </p>
    </AuthPage>
  )
}
// ── Small helpers ─────────────────────────────────────────────

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {open ? (
        <>
          <path d="M17 10s-3.134 4-7 4-7-4-7-4 3.134-4 7-4 7 4 7 4Z" />
          <circle cx="10" cy="10" r="2" />
          <path d="M3 3l14 14" />
        </>
      ) : (
        <>
          <path d="M17 10s-3.134 4-7 4-7-4-7-4 3.134-4 7-4 7 4 7 4Z" />
          <circle cx="10" cy="10" r="2" />
        </>
      )}
    </svg>
  )
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" fill="none">
      <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z" fill="#4285F4"/>
      <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z" fill="#34A853"/>
      <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z" fill="#FBBC05"/>
      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z" fill="#EA4335"/>
    </svg>
  )
}

function AppleIcon() {
  return (
    <svg width="15" height="16" viewBox="0 0 15 18" fill="currentColor">
      <path d="M14.25 13.65c-.27.62-.59 1.19-.97 1.72-.51.72-.93 1.22-1.26 1.49-.5.46-1.04.7-1.62.71-.41 0-.91-.12-1.49-.35-.58-.24-1.11-.35-1.6-.35-.52 0-1.06.12-1.64.35-.58.24-1.05.36-1.41.37-.56.02-1.11-.23-1.65-.73-.36-.29-.8-.81-1.32-1.55-.57-.79-1.03-1.71-1.4-2.75C.28 11.5 0 10.44 0 9.41c0-1.19.26-2.21.77-3.06.41-.68.94-1.22 1.61-1.62.67-.4 1.39-.61 2.18-.62.43 0 .99.13 1.69.39.7.26 1.15.39 1.35.39.15 0 .65-.15 1.5-.46.81-.29 1.49-.41 2.05-.37 1.52.12 2.66.72 3.42 1.8-1.36.82-2.03 1.98-2.02 3.46.01 1.15.43 2.11 1.26 2.87.37.35.79.62 1.26.82-.1.29-.21.57-.32.84Zm-3.68-13.2c0 .9-.33 1.74-.99 2.51-.8.93-1.76 1.47-2.8 1.38a2.9 2.9 0 0 1-.02-.34c0-.87.38-1.79 1.05-2.55.33-.38.76-.7 1.27-.95.51-.25.99-.38 1.45-.39.01.11.02.23.02.34Z"/>
    </svg>
  )
}

function SpinnerIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ animation: 'spin 0.8s linear infinite', flexShrink: 0 }}>
      <path d="M10 2a8 8 0 1 0 8 8" />
    </svg>
  )
}
