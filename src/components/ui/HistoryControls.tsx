import { useMemo, useState } from 'react'
import { SearchIcon } from './Icon'
import { localDateStr } from '../../lib/utils'

export const HISTORY_RANGES = [
  { key: '30d',  label: '30d',  days: 30 },
  { key: '90d',  label: '90d',  days: 90 },
  { key: 'year', label: 'Year', days: 365 },
  { key: 'all',  label: 'All',  days: 0 },
] as const
export type HistoryRangeKey = typeof HISTORY_RANGES[number]['key']

/** Client-side search + date-range filter shared by history lists.
 *  `fields` are the row keys searched (opponent/notes/title/etc.). */
export function useHistoryFilter<T extends { date: string }>(rows: T[], fields: (keyof T)[]) {
  const [search, setSearch] = useState('')
  const [range,  setRange]  = useState<HistoryRangeKey>('all')

  const cutoff = useMemo(() => {
    const days = HISTORY_RANGES.find(r => r.key === range)?.days ?? 0
    if (!days) return ''
    const d = new Date(); d.setDate(d.getDate() - days)
    return localDateStr(d)
  }, [range])

  const filtered = useMemo(() => {
    let out = rows
    if (cutoff) out = out.filter(r => r.date >= cutoff)
    const q = search.trim().toLowerCase()
    if (q) out = out.filter(r => fields.some(f => String(r[f] ?? '').toLowerCase().includes(q)))
    return out
  }, [rows, cutoff, search, fields])

  return { search, setSearch, range, setRange, filtered }
}

export function HistoryControls({
  search, onSearch, range, onRange, placeholder = 'Search...',
}: {
  search: string
  onSearch: (v: string) => void
  range: HistoryRangeKey
  onRange: (r: HistoryRangeKey) => void
  placeholder?: string
}) {
  return (
    <div className="mb-3">
      <div style={{ position: 'relative', marginBottom: 8 }}>
        <span style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
          <SearchIcon size={16} color="var(--text-tertiary)" />
        </span>
        <input
          type="search"
          value={search}
          onChange={e => onSearch(e.target.value)}
          placeholder={placeholder}
          aria-label="Search history"
          style={{ width: '100%', minHeight: 48, padding: '0 16px 0 40px', borderRadius: 24, fontSize: 15, fontWeight: 500, background: 'var(--surface-1)', border: '1.5px solid var(--border-default)', color: 'var(--text-primary)', outline: 'none' }}
        />
      </div>
      <div className="flex gap-2" style={{ overflowX: 'auto', scrollbarWidth: 'none' }}>
        {HISTORY_RANGES.map(r => {
          const on = range === r.key
          return (
            <button
              key={r.key}
              type="button"
              aria-pressed={on}
              onClick={() => onRange(r.key)}
              className="font-mono"
              style={{
                flexShrink: 0, minHeight: 44, padding: '0 16px', borderRadius: 22, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                background: on ? 'var(--text-primary)' : 'transparent',
                color: on ? 'var(--surface-0)' : 'var(--text-primary)',
                border: `1.5px solid ${on ? 'var(--text-primary)' : 'var(--border-default)'}`,
              }}
            >
              {r.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Quiet outlined "Show N more" pill used under history lists. */
export function HistoryShowMore({ left, step = 20, onClick }: { left: number; step?: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full font-semibold"
      style={{ minHeight: 48, marginTop: 8, background: 'transparent', color: 'var(--text-primary)', border: '1.5px solid var(--border-default)', borderRadius: 24, fontSize: 14, cursor: 'pointer' }}
    >
      Show {Math.min(step, left)} more
      <span className="font-mono" style={{ marginLeft: 8, fontSize: 12, color: 'var(--text-tertiary)' }}>{left} left</span>
    </button>
  )
}
