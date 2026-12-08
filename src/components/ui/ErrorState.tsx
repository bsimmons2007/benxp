import type { ReactNode } from 'react'

interface ErrorStateProps {
  icon?:  ReactNode
  title?: string
  sub?:   string
  onRetry: () => void
}

/** Mirrors EmptyState's shape but signals a failed fetch with a Retry action,
 *  so a network error no longer looks like "no data yet". */
export function ErrorState({ icon, title = 'Could not load', sub, onRetry }: ErrorStateProps) {
  const offline = typeof navigator !== 'undefined' && !navigator.onLine
  const message = sub ?? (offline ? "You're offline. Reconnect, then retry." : 'Something went wrong fetching your data.')
  return (
    <div
      role="alert"
      className="dx-empty fade-in"
      style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, boxSizing: 'border-box', textAlign: 'center', padding: '36px 20px' }}
    >
      {icon && <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{icon}</div>}
      <p className="dx-empty-title" style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', marginTop: 10, letterSpacing: '-0.01em' }}>{title}</p>
      <p className="dx-empty-sub" style={{ fontSize: 14, fontWeight: 500, lineHeight: 1.4, color: 'var(--text-secondary)', maxWidth: 320, margin: '4px auto 0' }}>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        style={{ minWidth: 140, minHeight: 46, height: 46, marginTop: 16, padding: '0 28px', borderRadius: 23, border: '1.5px solid var(--text-primary)', background: 'transparent', color: 'var(--text-primary)', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}
      >
        Retry
      </button>
    </div>
  )
}
