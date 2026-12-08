import { useState } from 'react'
import '../overlays/desktopOverlays.css'
import type { ReactNode } from 'react'
import { CloseIcon } from './Icon'

interface EmptyStateProps {
  icon:    ReactNode
  title:   string
  sub:     string
  action?: { label: string; onClick: () => void }
  dashed?: boolean // legacy, ignored: the Ledger card is always solid
}

const CARD: React.CSSProperties = {
  background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, boxSizing: 'border-box',
}

export function EmptyState({ icon, title, sub, action }: EmptyStateProps) {
  return (
    <div className="dx-empty fade-in" style={{ ...CARD, textAlign: 'center', padding: '36px 20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{icon}</div>
      <p className="dx-empty-title" style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', marginTop: 10, letterSpacing: '-0.01em' }}>
        {title}
      </p>
      <p className="dx-empty-sub" style={{ fontSize: 14, fontWeight: 500, lineHeight: 1.4, color: 'var(--text-secondary)', maxWidth: 320, margin: '4px auto 0' }}>
        {sub}
      </p>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          style={{ minWidth: 180, minHeight: 46, height: 46, marginTop: 16, padding: '0 28px', borderRadius: 23, border: 'none', background: 'var(--accent)', color: 'var(--text-primary)', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}
        >
          {action.label}
        </button>
      )}
    </div>
  )
}

/** Offline variant: no action, the queue syncs on its own. */
export function OfflineState({ icon, sub = 'Logs save on this device and sync later.' }: { icon: ReactNode; sub?: string }) {
  return <EmptyState icon={icon} title="You are offline" sub={sub} />
}

const FIRST_USE_KEY_PREFIX = 'youxp-first-use-'

export function FirstUseTip({ formKey, tip }: { formKey: string; tip: string }) {
  const lsKey = FIRST_USE_KEY_PREFIX + formKey
  const [visible, setVisible] = useState(() => !localStorage.getItem(lsKey))

  if (!visible) return null

  function dismiss() {
    localStorage.setItem(lsKey, '1')
    setVisible(false)
  }

  return (
    <div className="fade-in" style={{ ...CARD, padding: '14px 16px', marginBottom: 4, display: 'flex', alignItems: 'flex-start', gap: 12 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Tip</div>
        <p style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.4, color: 'var(--text-primary)', marginTop: 4 }}>{tip}</p>
      </div>
      <button
        type="button"
        aria-label="Dismiss tip"
        onClick={dismiss}
        style={{ minWidth: 44, minHeight: 44, margin: '-10px -10px 0 0', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      ><CloseIcon size={14} /></button>
    </div>
  )
}
