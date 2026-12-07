import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { AuthWordmark } from '../components/auth/AuthKit'

export function AuthCallback() {
  const navigate = useNavigate()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const code  = params.get('code')
    const error = params.get('error')

    if (error) {
      navigate(`/login?error=${encodeURIComponent(params.get('error_description') ?? error)}`, { replace: true })
      return
    }

    if (code) {
      supabase.auth.exchangeCodeForSession(code)
        .then(({ error: e }) => {
          if (e) navigate('/login?error=signin_failed', { replace: true })
          else    navigate('/', { replace: true })
        })
        .catch(() => navigate('/login?error=signin_failed', { replace: true }))
    } else {
      navigate('/login', { replace: true })
    }
  }, [navigate])

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14,
      height: '100dvh', background: 'var(--surface-0)',
    }}>
      <AuthWordmark size={26} />
      <p className="font-mono" style={{ color: 'var(--text-secondary)', fontSize: 12, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
        Signing you in…
      </p>
    </div>
  )
}
