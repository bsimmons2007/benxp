import { useMemo, type ReactNode } from 'react'
import { useStore } from '../../store/useStore'
import { useXP } from '../../hooks/useXP'
import { seasonLevel, XP_RATES } from '../../lib/xp'
import { DumbbellIcon, RunIcon, SkateIcon, TargetIcon, CheckIcon } from '../ui/Icon'
import { BadgeIcon } from '../ui/Icon'
import { computeRing, loadRingSegments, type RingSegment } from '../../lib/dailyRing'
import { today as appToday } from '../../lib/utils'
import { useAchievements } from '../../hooks/useAchievements'
import { useGoalsList } from '../../hooks/useGoals'
import { MONO_LABEL, LedgerCard, BIG_NUM } from '../stats-pages/ledger'
import { toDisplayDistance, distanceLabel } from '../../lib/units'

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
    raw.liftingRows.filter(r => r.set_type !== 'warmup').forEach(r => byDay.set(r.date, (byDay.get(r.date) ?? 0) + 1))
    byDay.forEach((sets, date) => items.push({ date, title: 'Lifting', sub: `${sets} sets`, xp: sets * XP_RATES.per_set + XP_RATES.workout_day, kind: 'lift' }))
    raw.cardioRows.forEach(r => items.push({ date: r.date, title: `${r.activity} ${toDisplayDistance(r.distance_miles)} ${distanceLabel()}`, sub: '', xp: 0, kind: 'run' }))
    raw.skateRows.forEach(r => items.push({ date: r.date, title: `Skate ${toDisplayDistance(r.miles)} ${distanceLabel()}`, sub: '', xp: Math.round(r.miles * XP_RATES.skate_per_mile), kind: 'skate' }))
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

const RING_COLOR: Record<RingSegment, string> = { sleep: 'var(--cat-sleep)', water: 'var(--cat-wellness)', mood: 'var(--cat-mood)', move: 'var(--accent)', fuel: 'var(--cat-nutrition, var(--cat-mood))' }

function DailyRingPanel() {
  const raw = useStore(s => s.rawRows)
  const ring = useMemo(() => (raw ? computeRing(raw, appToday(), loadRingSegments()) : null), [raw])
  const segs = ring?.segments ?? []
  const n = Math.max(1, segs.length)
  const R = 47, C = 2 * Math.PI * R
  const gap = n > 1 ? 8 : 0
  const len = C / n - gap
  const done = ring ? segs.filter(sg => ring.today[sg] >= 1).length : 0
  return (
    <Panel label="Daily ring">
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 10 }}>
        <svg width={120} height={120} viewBox="0 0 120 120" aria-hidden="true">
          {segs.map((sg, i) => {
            const common = { cx: 60, cy: 60, r: R, fill: 'none', strokeWidth: 13, strokeLinecap: 'round' as const, transform: 'rotate(-90 60 60)', strokeDashoffset: -(i * (C / n)) }
            const frac = ring ? Math.min(1, ring.today[sg]) : 0
            return (
              <g key={sg}>
                <circle {...common} stroke="var(--border-default)" strokeDasharray={`${len} ${C - len}`} />
                {frac > 0 && <circle {...common} stroke={RING_COLOR[sg]} strokeDasharray={`${len * frac} ${C - len * frac}`} />}
              </g>
            )
          })}
        </svg>
        <div>
          <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)' }}>{ring?.today.closed ? 'Day closed' : `${done} of ${n} closed`}</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            {ring?.today.closed ? `+${XP_RATES.ring_day} XP bonus earned` : `Close all for +${XP_RATES.ring_day} XP`}
          </div>
        </div>
      </div>
    </Panel>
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
    <div style={{ display: 'flex', gap: 14, marginTop: 14 }}>
      <DailyRingPanel />
      <Panel label="Sleep, 7 days" flex={1.4}>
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
  const { earned } = useAchievements()
  const { goals } = useGoalsList()
  const recent = useMemo(() => {
    const out: { key: string; icon: ReactNode; bg: string; title: string; sub: string; right?: string; sort: string }[] = []
    earned.filter(b => b.earnedDate).sort((a, b) => (b.earnedDate ?? '').localeCompare(a.earnedDate ?? '')).slice(0, 2).forEach(b => {
      out.push({ key: `b-${b.id}`, icon: <BadgeIcon icon={b.icon} size={18} color="var(--color-ink)" />, bg: 'var(--gold)', title: `Badge: ${b.name}`, sub: b.description, sort: b.earnedDate ?? '' })
    })
    goals.filter(g => g.status === 'active').slice(0, 2).forEach(g => {
      out.push({ key: `g-${g.id}`, icon: <TargetIcon size={18} color="var(--color-ink)" />, bg: 'var(--accent)', title: g.title, sub: `Target ${g.target_value} ${g.target_unit}`.trim(), sort: '0' })
    })
    goals.filter(g => g.status === 'completed').slice(0, 1).forEach(g => {
      out.push({ key: `gc-${g.id}`, icon: <CheckIcon size={18} color="var(--surface-1)" />, bg: 'var(--green)', title: `Goal done: ${g.title}`, sub: 'Completed', right: g.xp_reward ? `+${g.xp_reward}` : undefined, sort: '1' })
    })
    return out.slice(0, 4)
  }, [earned, goals])
  return (
    <div style={{ display: 'flex', gap: 14, marginTop: 14 }}>
      <Panel label="Recent">
        {recent.length === 0 && <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 10 }}>Earn a badge or start a goal and it lands here.</div>}
        {recent.map((r, i) => (
          <Row key={r.key} icon={r.icon} bg={r.bg} title={r.title} sub={r.sub} right={r.right} last={i === recent.length - 1} />
        ))}
      </Panel>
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
