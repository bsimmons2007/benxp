import { Wordmark } from '../components/brand/Wordmark'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AuthPage, AuthWordmark, PrimaryPill, OutlinePill } from '../components/auth/AuthKit'
import { SearchIcon } from '../components/ui/Icon'

const VARIANTS = ['hero', 'plain', 'badge'] as const

export function NotFound() {
  const navigate = useNavigate()
  const [variant] = useState(() => VARIANTS[Math.floor(Math.random() * VARIANTS.length)])
  const goHome = () => navigate('/')

  if (variant === 'hero') {
    return (
      <div style={{ minHeight: '100dvh', background: 'var(--surface-0)' }}>
        <div style={{
          background: 'var(--accent)', color: 'var(--text-primary)', minHeight: 300, boxSizing: 'border-box',
          padding: 'calc(48px + env(safe-area-inset-top)) 28px 0', borderRadius: '0 0 40px 40px',
        }}>
          <Wordmark size={26} showPulse={false} />
          <h1 className="font-mono" style={{ fontSize: 50, fontWeight: 700, lineHeight: 0.95, letterSpacing: '-0.05em', marginTop: 30 }}>
            404.<br />Lost?
          </h1>
        </div>
        <div style={{ maxWidth: 420, margin: '0 auto', padding: '18px 28px 40px' }}>
          <p style={{ fontSize: 15, fontWeight: 500, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
            This page does not exist or was moved.
          </p>
          <div style={{ marginTop: 16 }}>
            <PrimaryPill type="button" height={56} ink onClick={goHome}>Go home</PrimaryPill>
          </div>
        </div>
      </div>
    )
  }

  if (variant === 'plain') {
    return (
      <AuthPage>
        <div style={{ paddingTop: 30 }}><AuthWordmark size={26} /></div>
        <h1 style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.03em', marginTop: 26, color: 'var(--text-primary)' }}>
          Page not found
        </h1>
        <p style={{ fontSize: 15, fontWeight: 500, color: 'var(--text-secondary)', margin: '8px 0 18px' }}>
          This page does not exist or was moved.
        </p>
        <PrimaryPill type="button" height={48} onClick={goHome}>Go home</PrimaryPill>
      </AuthPage>
    )
  }

  return (
    <AuthPage>
      <div style={{ textAlign: 'center', paddingTop: 40 }}>
        <span style={{
          width: 96, height: 96, borderRadius: 30, background: 'var(--gold)',
          border: '3px solid var(--text-primary)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <SearchIcon size={44} color="var(--text-primary)" />
        </span>
        <h1 style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.03em', marginTop: 18, color: 'var(--text-primary)' }}>
          Nothing here.
        </h1>
        <p style={{ fontSize: 15, lineHeight: 1.4, fontWeight: 500, color: 'var(--text-secondary)', margin: '8px 0 22px' }}>
          This page does not exist or was moved.
        </p>
        <OutlinePill type="button" height={50} onClick={goHome}>Go home</OutlinePill>
      </div>
    </AuthPage>
  )
}
