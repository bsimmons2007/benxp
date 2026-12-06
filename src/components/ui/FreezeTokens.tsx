import { useState } from 'react'
import { SnowflakeIcon } from './Icon'

/** Compact freeze-token indicator: snowflake + available count. Shown next to
 *  the streak on Home. Tap for what it does. */
export function FreezeTokens({ count, saving = false }: { count: number; saving?: boolean }) {
  const [open, setOpen] = useState(false)
  if (count <= 0 && !saving) return null
  const color = saving ? 'var(--accent)' : 'var(--text-muted)'
  return (
    <div style={{ position: 'relative', display: 'flex', justifyContent: 'flex-end', marginTop: 3 }}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        aria-label={saving ? 'A freeze token is protecting your streak. What is this?' : `${count} streak freeze token${count === 1 ? '' : 's'}. What is this?`}
        style={{ display: 'flex', alignItems: 'center', gap: 2, minHeight: 28, padding: '0 2px', background: 'none', border: 'none', cursor: 'pointer' }}
      >
        <SnowflakeIcon size={12} color={color} />
        <span className="font-mono" style={{ fontSize: 11, fontWeight: 600, color }}>{count}</span>
      </button>
      {open && (
        <div
          role="note"
          style={{
            position: 'absolute', right: 0, top: '100%', zIndex: 5, width: 210, textAlign: 'left',
            padding: '10px 12px', borderRadius: 10, fontSize: 12, lineHeight: 1.45,
            background: 'var(--surface-3)', border: '1px solid var(--border-default)',
            boxShadow: 'var(--shadow-md)', color: 'var(--text-secondary)',
          }}
        >
          A freeze token covers one missed day so your streak survives. You earn one a month by logging in 3 or more different weeks.
        </div>
      )}
    </div>
  )
}
