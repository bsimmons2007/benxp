import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { SnowflakeIcon } from './Icon'

/** Compact freeze-token chip: snowflake + available count. Shown next to the
 *  streak on Home. Tap opens the explainer sheet. */
export function FreezeTokens({ count, saving = false }: { count: number; saving?: boolean }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (count <= 0 && !saving) return null
  const color = saving ? 'var(--accent)' : 'var(--text-muted)'
  return (
    <div style={{ position: 'relative', display: 'flex', justifyContent: 'flex-end', marginTop: 3 }}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={saving ? 'A freeze token is protecting your streak. What is this?' : `${count} streak freeze token${count === 1 ? '' : 's'}. What is this?`}
        style={{ display: 'flex', alignItems: 'center', gap: 2, minHeight: 44, minWidth: 44, justifyContent: 'flex-end', padding: '0 2px', background: 'none', border: 'none', cursor: 'pointer' }}
      >
        <SnowflakeIcon size={12} color={color} />
        <span className="font-mono" style={{ fontSize: 11, fontWeight: 600, color }}>{count}</span>
      </button>
      {open && createPortal(
        <div style={{ position: 'fixed', inset: 0, zIndex: 'var(--z-modal)' as unknown as number, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
          <div onClick={() => setOpen(false)} style={{ position: 'absolute', inset: 0, background: 'var(--overlay)' }} />
          <div
            role="dialog" aria-modal="true" aria-label="Streak freeze"
            style={{
              position: 'relative', width: '100%', maxWidth: 480, boxSizing: 'border-box', textAlign: 'center',
              background: 'var(--surface-0)', borderTop: '1px solid var(--border-default)', borderRadius: '24px 24px 0 0',
              padding: '0 20px calc(28px + env(safe-area-inset-bottom, 0px))', boxShadow: 'var(--shadow-md)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 8px' }}>
              <span style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--border-strong)' }} />
            </div>
            <div style={{
              display: 'inline-flex', width: 104, height: 104, borderRadius: 32, alignItems: 'center', justifyContent: 'center',
              background: 'var(--chart-alt)', border: '3px solid var(--text-primary)', boxShadow: '5px 5px 0 var(--text-primary)',
            }}>
              <SnowflakeIcon size={56} color="var(--surface-1)" />
            </div>
            <div style={{ fontSize: 44, lineHeight: 1, fontWeight: 700, letterSpacing: '-0.03em', marginTop: 14, color: 'var(--text-primary)' }}>
              {count} freeze{count === 1 ? '' : 's'}<span style={{ color: 'var(--accent)' }}>.</span>
            </div>
            <p style={{ fontSize: 14, lineHeight: 1.4, fontWeight: 500, color: 'var(--text-secondary)', margin: '8px 0 14px' }}>
              {saving ? 'A freeze is covering a missed day right now. ' : 'A freeze covers one missed day so your streak survives. '}
              Earn one a month by logging in 3 different weeks (max 1 per month).
            </p>
            <button
              type="button" onClick={() => setOpen(false)}
              style={{ width: '100%', height: 52, borderRadius: 26, border: 0, cursor: 'pointer', background: 'var(--text-primary)', color: 'var(--surface-0)', fontSize: 15, fontWeight: 700 }}
            >
              Nice
            </button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}
