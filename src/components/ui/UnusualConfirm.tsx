import { useId, useRef } from 'react'
import { AlertIcon } from './Icon'
import { useModal } from '../../hooks/useModal'

/** "That looks unusual" confirm: gold alert tile, Fix it / Save anyway. */
export function UnusualConfirm({ message, onFix, onConfirm }: { message: string; onFix: () => void; onConfirm: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useModal(true, ref, onFix, { history: false })
  return (
    <div
      onClick={e => { if (e.target === e.currentTarget) onFix() }}
      style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'var(--overlay)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
    >
      <div
        ref={ref} role="alertdialog" aria-modal="true" aria-labelledby={titleId}
        className="pop-in"
        style={{ width: '100%', maxWidth: 400, background: 'var(--surface-0)', border: '1px solid var(--border-default)', borderRadius: 24, padding: 20, boxShadow: 'var(--shadow-lg)', outline: 'none' }}
      >
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <span style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--gold)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <AlertIcon size={22} color="var(--text-primary)" />
          </span>
          <div>
            <p id={titleId} style={{ fontSize: 19, fontWeight: 700, color: 'var(--text-primary)' }}>That looks unusual</p>
            <p style={{ fontSize: 14, fontWeight: 500, lineHeight: 1.4, color: 'var(--text-secondary)', marginTop: 4 }}>{message}. Save it anyway?</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
          <button type="button" onClick={onFix} style={{ flex: 1, minHeight: 48, borderRadius: 24, border: '1.5px solid var(--text-primary)', background: 'transparent', color: 'var(--text-primary)', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>Fix it</button>
          <button type="button" onClick={onConfirm} style={{ flex: 1, minHeight: 48, borderRadius: 24, border: 'none', background: 'var(--accent)', color: 'var(--text-primary)', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>Save anyway</button>
        </div>
      </div>
    </div>
  )
}
