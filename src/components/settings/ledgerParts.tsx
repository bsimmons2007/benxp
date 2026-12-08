import type { CSSProperties, ReactNode } from 'react'
import { Chevron } from './SettingsParts'
import { usePanelForced } from './panelContext'

export const MONO_LABEL: CSSProperties = {
  fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)',
}

export const FIELD_STYLE: CSSProperties = {
  minHeight: 44, padding: '0 12px', borderRadius: 12, fontSize: 14, fontWeight: 700,
  background: 'var(--surface-0)', border: '1.5px solid var(--border-default)',
  color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box',
}

export function LedgerCard({ id, children }: { id?: string; children: ReactNode }) {
  const forced = usePanelForced()
  return (
    <div
      id={id}
      style={{
        background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18,
        padding: forced ? '4px 20px' : '0 16px', marginBottom: forced ? 14 : 8, boxSizing: 'border-box',
        ...(id ? { scrollMarginTop: 84 } : null),
      }}
    >
      {children}
    </div>
  )
}

export function CardHead({ title, sub, open, onClick, last = true }: {
  title: string; sub?: string; open?: boolean; onClick?: () => void; last?: boolean
}) {
  const forced = usePanelForced()
  if (forced) return null
  const body = (
    <>
      <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
        <span style={{ display: 'block', fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</span>
        {sub && <span className="font-mono" style={{ display: 'block', fontSize: 11, fontWeight: 500, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: 2 }}>{sub}</span>}
      </span>
      {open !== undefined && <Chevron open={open} />}
    </>
  )
  const style: CSSProperties = {
    display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 56, background: 'none', border: 'none', padding: 0,
    cursor: onClick ? 'pointer' : 'default', borderBottom: open && !last ? '1px solid var(--border-default)' : 'none',
  }
  return onClick
    ? <button type="button" onClick={onClick} aria-expanded={open} style={style}>{body}</button>
    : <div style={style}>{body}</div>
}

export function Row({ label, sub, right, last, onClick, danger }: {
  label: string; sub?: string; right?: ReactNode; last?: boolean; onClick?: () => void; danger?: boolean
}) {
  const style: CSSProperties = {
    display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, width: '100%', background: 'none', border: 'none',
    borderBottom: last ? 'none' : '1px solid var(--border-default)',
    padding: 0, textAlign: 'left', cursor: onClick ? 'pointer' : 'default',
  }
  const inner = (
    <>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 15, fontWeight: 700, color: danger ? 'var(--red)' : 'var(--text-primary)' }}>{label}</span>
        {sub && <span style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{sub}</span>}
      </span>
      {right}
    </>
  )
  return onClick
    ? <button type="button" onClick={onClick} style={style}>{inner}</button>
    : <div style={style}>{inner}</div>
}

export function SegButton({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className="font-mono"
      style={{
        flex: 1, minHeight: 44, borderRadius: 22, cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.06em',
        fontSize: 12, fontWeight: 700,
        background: on ? 'var(--text-primary)' : 'transparent',
        color: on ? 'var(--surface-0)' : 'var(--text-primary)',
        border: on ? '1.5px solid var(--text-primary)' : '1.5px solid var(--border-default)',
      }}
    >
      {children}
    </button>
  )
}
