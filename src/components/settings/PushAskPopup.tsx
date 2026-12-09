import { useRef } from 'react'
import { BellIcon } from '../ui/Icon'
import { useModal } from '../../hooks/useModal'

export function PushAskPopup({ busy, onAccept, onDismiss }: { busy?: boolean; onAccept: () => void; onDismiss: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useModal(true, ref, onDismiss)
  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby="push-ask-title"
      onClick={onDismiss}
      style={{ position: 'fixed', inset: 0, zIndex: 120, background: 'var(--overlay)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
    >
      <div
        className="pop-in"
        onClick={e => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 360, background: 'var(--surface-0)', border: '1px solid var(--border-default)', borderRadius: 24, padding: 20, textAlign: 'center', boxShadow: 'var(--shadow-lg, 0 20px 60px rgba(0,0,0,.3))' }}
      >
        <span style={{ display: 'inline-flex', width: 64, height: 64, borderRadius: 20, background: 'var(--accent)', alignItems: 'center', justifyContent: 'center' }}>
          <BellIcon size={32} color="var(--text-primary)" />
        </span>
        <p id="push-ask-title" style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', marginTop: 10 }}>Want a nudge?</p>
        <p style={{ fontSize: 14, lineHeight: 1.4, fontWeight: 500, color: 'var(--text-secondary)', margin: '4px 0 14px' }}>
          A reminder in the evening if nothing is logged and a warning before a streak breaks. You choose the times.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={onAccept}
          style={{ width: '100%', minHeight: 50, borderRadius: 25, border: 0, background: 'var(--accent)', color: 'var(--text-primary)', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}
        >
          Turn on reminders
        </button>
        <button
          type="button"
          onClick={onDismiss}
          style={{ width: '100%', minHeight: 44, marginTop: 6, background: 'none', border: 0, color: 'var(--text-secondary)', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}
        >
          Not now
        </button>
      </div>
    </div>
  )
}
