import type { ReactNode } from 'react'
import '../overlays/desktopOverlays.css'
import { useId, useRef, useState } from 'react'
import { CloseIcon } from './Icon'
import { UnusualConfirm } from './UnusualConfirm'
import { useModal } from '../../hooks/useModal'

interface EditModalProps {
  title:     string
  onClose:   () => void
  onDelete?: () => void | Promise<unknown>
  onSave?:   () => void
  saving?:   boolean
  /** When set, Save first asks "That looks unusual" with this sentence (e.g. "14 hours of sleep"). */
  unusual?:  string | null
  children:  ReactNode
}

export function EditModal({ title, onClose, onDelete, onSave, saving, unusual, children }: EditModalProps) {
  const [deleting, setDeleting] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useModal(true, dialogRef, onClose)

  // Delete is immediate; callers use deleteWithUndo, which shows an Undo toast.
  async function handleDelete() {
    if (!onDelete || deleting) return
    setDeleting(true)
    try { await onDelete() } finally { setDeleting(false) }
  }

  return (
    <div
      className="dx-scrim fixed inset-0 z-50 flex flex-col items-center justify-center px-4"
      style={{ background: 'var(--overlay)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="dx-modal w-full pop-in"
        style={{
          background:   'var(--surface-0)',
          border:       '1px solid var(--border-default)',
          borderRadius: 24,
          padding:      20,
          maxHeight:    'min(80vh, 85dvh)',
          overflowY:    'auto',
          maxWidth:     480,
          outline:      'none',
          boxShadow:    'var(--shadow-lg)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <p id={titleId} style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
            {title}
          </p>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{
              width: 44, height: 44, borderRadius: 12, border: 'none',
              background: 'var(--surface-2)', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--text-primary)',
            }}
          >
            <CloseIcon size={16} />
          </button>
        </div>

        {children}

        {/* Actions */}
        {(onDelete || onSave) && (
          <div className="flex gap-3 mt-5">
            {onDelete && (
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 font-bold transition-all"
                style={{
                  minHeight:    48,
                  borderRadius: 24,
                  background:   'transparent',
                  color:        'var(--text-primary)',
                  border:       '1.5px solid var(--text-primary)',
                  opacity:      deleting ? 0.6 : 1,
                  fontSize:     15,
                  cursor:       'pointer',
                }}
              >
                Delete
              </button>
            )}
            {onSave && (
              <button
                onClick={() => { if (unusual) setConfirming(true); else onSave() }}
                disabled={saving}
                className="flex-1 font-bold transition-all inline-flex items-center justify-center gap-2"
                style={{
                  minHeight:    48,
                  borderRadius: 24,
                  background: 'var(--accent)',
                  color:      'var(--text-primary)',
                  opacity:    saving ? 0.65 : 1,
                  fontSize:   15,
                  border:     'none',
                  cursor:     saving ? 'default' : 'pointer',
                }}
              >
                {saving && (
                  <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.3" />
                    <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                )}
                {saving ? 'Saving…' : 'Save'}
              </button>
            )}
          </div>
        )}
      </div>
      {confirming && unusual && (
        <UnusualConfirm message={unusual} onFix={() => setConfirming(false)} onConfirm={() => { setConfirming(false); onSave?.() }} />
      )}
    </div>
  )
}
