import type { CSSProperties, ReactNode } from 'react'
import type { IconComponent } from '../ui/Icon'
import { EditIcon } from '../ui/Icon'
import { MONO_LABEL, BIG_NUM, LedgerCard } from '../stats-pages/ledger'

export { LedgerCard, MONO_LABEL, BIG_NUM }

/** Mono caption above a big number, optional unit suffix. */
export function BigStat({ label, value, unit, color = 'var(--text-primary)', size = 32 }: {
  label: string; value: ReactNode; unit?: string; color?: string; size?: number
}) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ ...MONO_LABEL, color: 'var(--text-tertiary)' }}>{label}</div>
      <div className="font-mono" style={{ ...BIG_NUM, fontFamily: 'var(--font-sans)', fontSize: size, color, marginTop: 4 }}>
        {value}
        {unit && <span className="font-mono" style={{ fontSize: 13, fontWeight: 500, marginLeft: 3, letterSpacing: 0, color: 'var(--text-tertiary)' }}>{unit}</span>}
      </div>
    </div>
  )
}

/** Card holding 2-4 BigStats side by side. */
export function StatBand({ stats, size = 28 }: {
  stats: { label: string; value: ReactNode; unit?: string; color?: string }[]; size?: number
}) {
  return (
    <LedgerCard style={{ padding: '14px 16px', marginBottom: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))`, gap: 12 }}>
        {stats.map(s => <BigStat key={s.label} size={size} {...s} />)}
      </div>
    </LedgerCard>
  )
}

/** Bordered card of divided rows (36px icon tile / title+sub / mono value / edit). */
export function LedgerList({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <div style={{ marginBottom: 16 }}>
      {label && <div style={{ ...MONO_LABEL, color: 'var(--text-tertiary)', margin: '0 2px 8px' }}>{label}</div>}
      <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: '0 16px' }}>
        {children}
      </div>
    </div>
  )
}

export function LedgerRow({ Icon, tone = 'var(--accent)', title, sub, right, onEdit, editLabel = 'Edit', first, children }: {
  Icon: IconComponent
  tone?: string
  title: ReactNode
  sub?: ReactNode
  right?: ReactNode
  onEdit?: () => void
  editLabel?: string
  first?: boolean
  children?: ReactNode
}) {
  const wrap: CSSProperties = { borderTop: first ? 'none' : '1px solid var(--border-default)', padding: '8px 0' }
  return (
    <div style={wrap}>
      <div className="flex items-center gap-3" style={{ minHeight: 48 }}>
        <span style={{ width: 36, height: 36, borderRadius: 12, background: tone, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Icon size={18} color="var(--color-ink)" />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</div>
          {sub && <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', marginTop: 1 }}>{sub}</div>}
        </div>
        {right && <div className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', textAlign: 'right', flexShrink: 0 }}>{right}</div>}
        {onEdit && (
          <button type="button" aria-label={editLabel} onClick={onEdit} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, margin: '0 -10px 0 -4px', background: 'transparent', border: 0, flexShrink: 0 }}>
            <EditIcon size={14} color="var(--text-tertiary)" />
          </button>
        )}
      </div>
      {children}
    </div>
  )
}

export function ShowMore({ left, onClick }: { left: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full font-semibold"
      style={{ minHeight: 44, background: 'transparent', color: 'var(--text-primary)', border: '1.5px solid var(--border-default)', borderRadius: 22, fontSize: 14, marginBottom: 16 }}
    >
      Show more ({left} left)
    </button>
  )
}

/** Round -/+ counter (PTS, kills, ...). 44px hit areas around 30px visuals. */
export function Stepper({ label, value, onChange, min = 0, max = 999 }: {
  label: string; value: number; onChange: (n: number) => void; min?: number; max?: number
}) {
  const btn = (aria: string, delta: number, filled: boolean) => (
    <button
      type="button"
      aria-label={`${aria} ${label}`}
      onClick={() => onChange(Math.min(max, Math.max(min, value + delta)))}
      style={{ width: 44, height: 44, background: 'transparent', border: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
    >
      <span style={{
        width: 30, height: 30, borderRadius: 15, display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 16, fontWeight: 700,
        background: filled ? 'var(--text-primary)' : 'transparent',
        color: filled ? 'var(--surface-0)' : 'var(--text-secondary)',
        border: filled ? 'none' : '1.5px solid var(--border-default)',
      }}>
        {filled ? '+' : '-'}
      </span>
    </button>
  )
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ ...MONO_LABEL, fontSize: 10, letterSpacing: '0.12em', color: 'var(--text-tertiary)' }}>{label}</div>
      <div className="flex items-center justify-center" style={{ marginTop: 2 }}>
        {btn('Decrease', -1, false)}
        <span className="font-mono" style={{ fontSize: 20, fontWeight: 700, minWidth: 28, textAlign: 'center', color: 'var(--text-primary)' }}>{value}</span>
        {btn('Increase', 1, true)}
      </div>
    </div>
  )
}

export const pillBtn = (active: boolean): CSSProperties => ({
  minHeight: 44, borderRadius: 22, fontSize: 14, fontWeight: 700,
  background: active ? 'var(--text-primary)' : 'transparent',
  color: active ? 'var(--surface-0)' : 'var(--text-primary)',
  border: '1.5px solid var(--text-primary)',
})
