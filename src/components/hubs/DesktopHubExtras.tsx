import { useMemo, type ReactNode } from 'react'
import { useStore } from '../../store/useStore'
import { useXP } from '../../hooks/useXP'
import { seasonLevel, XP_RATES } from '../../lib/xp'
import { DumbbellIcon, RunIcon, SkateIcon } from '../ui/Icon'
import { MONO_LABEL, LedgerCard, BIG_NUM } from '../stats-pages/ledger'

function Panel({ label, children, flex = 1 }: { label: string; children: ReactNode; flex?: number }) {
  return (
    <LedgerCard style={{ flex, minWidth: 0, padding: 20 }}>
      <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)', letterSpacing: '0.12em' }}>{label}</div>
      {children}
    </LedgerCard>
  )
}

function Row({ icon, bg, title, sub, right, last }: { icon?: ReactNode; bg?: string; title: string; sub?: string; right?: string; last?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, borderBottom: last ? 'none' : '1px solid var(--border-default)' }}>
      {icon && <span style={{ width: 36, height: 36, borderRadius: 12, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{icon}</span>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</div>
        {sub && <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{sub}</div>}
      </div>
      {right && <div className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{right}</div>}
    </div>
  )
}

const dayName = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })

export function TrainExtras() {
  const raw = useStore(s => s.rawRows)
  const { recent, prs } = useMemo(() => {
    if (!raw) return { recent: [], prs: [] }
    const items: { date: string; title: string; sub: string; xp: number; kind: 'lift' | 'run' | 'skate' }[] = []
    const byDay = new Map<string, number>()
    raw.liftingRows.forEach(r => byDay.set(r.date, (byDay.get(r.date) ?? 0) + 1))
    byDay.forEach((sets, date) => items.push({ date, title: 'Lifting', sub: `${sets} sets`, xp: sets * XP_RATES.per_set + XP_RATES.workout_day, kind: 'lift' }))
    raw.cardioRows.forEach(r => items.push({ date: r.date, title: `${r.activity} ${r.distance_miles} mi`, sub: '', xp: 0, kind: 'run' }))
    raw.skateRows.forEach(r => items.push({ date: r.date, title: `Skate ${r.miles} mi`, sub: '', xp: Math.round(r.miles * XP_RATES.skate_per_mile), kind: 'skate' }))
    items.sort((a, b) => b.date.localeCompare(a.date))
    const month = new Date().toISOString().slice(0, 7)
    const best = new Map<string, number>()
    raw.prRows.filter(p => p.date.startsWith(month)).forEach(p => best.set(p.lift, Math.max(best.get(p.lift) ?? 0, p.est_1rm)))
    return { recent: items.slice(0, 4), prs: [...best.entries()].slice(0, 4) }
  }, [raw])

  const icons = { lift: [DumbbellIcon, 'var(--accent)'], run: [RunIcon, 'var(--chart-alt)'], skate: [SkateIcon, 'var(--green)'] } as const
  return (
    <div style={{ display: 'flex', gap: 14, marginTop: 14 }}>
      <Panel label="Recent" flex={1.4}>
        {recent.length === 0 && <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 10 }}>Nothing logged yet.</div>}
        {recent.map((r, i) => {
          const [I, bg] = icons[r.kind]
          return <Row key={i} icon={<I size={18} color="var(--surface-1)" />} bg={bg} title={r.title} sub={[dayName(r.date), r.sub].filter(Boolean).join(', ')} right={r.xp ? `+${r.xp}` : undefined} last={i === recent.length - 1} />
        })}
      </Panel>
      <Panel label="PRs this month">
        {prs.length === 0 && <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 10 }}>No PRs yet this month.</div>}
        {prs.map(([lift, v], i) => <Row key={lift} title={lift} right={String(Math.round(v))} last={i === prs.length - 1} />)}
      </Panel>
    </div>
  )
}

export function LifeExtras() {
  const raw = useStore(s => s.rawRows)
  const days = useMemo(() => {
    const out: { label: string; h: number; today: boolean }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      const h = (raw?.sleepRows ?? []).filter(r => r.date === key).reduce((s, r) => s + (r.hours_slept ?? 0), 0)
      out.push({ label: d.toLocaleDateString(undefined, { weekday: 'narrow' }), h, today: i === 0 })
    }
    return out
  }, [raw])
  const max = Math.max(9, ...days.map(d => d.h))
  return (
    <div style={{ marginTop: 14 }}>
      <Panel label="Sleep, 7 days">
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, height: 130, marginTop: 14 }}>
          {days.map((d, i) => (
            <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
              <div title={`${d.h.toFixed(1)} h`} style={{ width: '100%', height: `${(d.h / max) * 100}%`, minHeight: d.h ? 3 : 0, borderRadius: 4, background: d.today ? 'var(--text-primary)' : 'var(--chart-alt)' }} />
              <span className="font-mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{d.label}</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  )
}

export function YouExtras() {
  const { seasonXP } = useXP()
  return (
    <div style={{ marginTop: 14 }}>
      <Panel label={`Season ${new Date().getFullYear()}`}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 8 }}>
          <div style={{ ...BIG_NUM, fontSize: 80, lineHeight: 0.9, letterSpacing: '-0.05em', color: 'var(--accent)' }}>{seasonLevel(seasonXP)}</div>
          <div style={{ fontSize: 14, lineHeight: 1.4, color: 'var(--text-secondary)' }}>
            Season level. {Math.round(seasonXP).toLocaleString()} XP this year. Resets Jan 1.
          </div>
        </div>
      </Panel>
    </div>
  )
}
