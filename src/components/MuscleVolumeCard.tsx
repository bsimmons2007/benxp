import { useMemo, useState } from 'react'
import { Card } from './ui/Card'
import { ChevronIcon } from './ui/Icon'
import { useStore } from '../store/useStore'
import { localDateStr } from '../lib/utils'
import { muscleVolume, groupVolume, weekStart, addDays } from '../lib/muscleVolume'
import type { ActivationRow } from '../lib/muscleScore'

const GROUP_LABEL: Record<string, string> = { chest: 'Chest', shoulders: 'Shoulders', arms: 'Arms', back: 'Back', core: 'Core', legs: 'Legs' }
// Rough weekly working-set range most programs aim for per muscle group.
const TARGET_LOW = 10
const TARGET_HIGH = 20

export function MuscleVolumeCard({ activations }: { activations: ActivationRow[] }) {
  const rows = useStore(s => s.rawRows?.liftingRows)
  const thisWeek = weekStart(localDateStr(new Date()))
  const [start, setStart] = useState(thisWeek)
  const [by, setBy] = useState<'group' | 'muscle'>('group')

  const list = useMemo(() => muscleVolume(rows ?? [], activations, start), [rows, activations, start])
  const grouped = useMemo(() => groupVolume(list), [list])
  const items = by === 'group'
    ? grouped.map(g => ({ key: g.group, name: GROUP_LABEL[g.group] ?? g.group, sets: g.sets, prev: g.prevSets, target: true }))
    : list.filter(m => m.sets > 0 || m.prevSets > 0).sort((a, b) => b.sets - a.sets).map(m => ({ key: m.key, name: m.name, sets: m.sets, prev: m.prevSets, target: false }))
  const total = items.reduce((n, i) => n + i.sets, 0)
  const max = Math.max(TARGET_HIGH, ...items.map(i => i.sets))
  const isNow = start === thisWeek
  const label = isNow ? 'This week' : `${start.slice(5)} to ${addDays(start, 6).slice(5)}`

  const nav: React.CSSProperties = { minHeight: 44, minWidth: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer' }
  const seg = (on: boolean): React.CSSProperties => ({
    minHeight: 44, padding: '0 14px', borderRadius: 22, fontSize: 13, fontWeight: 700, cursor: 'pointer',
    background: on ? 'var(--text-primary)' : 'transparent', color: on ? 'var(--surface-0)' : 'var(--text-primary)',
    border: `1.5px solid ${on ? 'var(--text-primary)' : 'var(--border-default)'}`,
  })

  return (
    <Card style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <p className="font-mono" style={{ fontSize: 11, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Sets per muscle</p>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <button type="button" style={{ ...nav, transform: 'rotate(180deg)' }} aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}><ChevronIcon size={16} color="var(--text-secondary)" /></button>
          <span className="font-mono" style={{ fontSize: 12, fontWeight: 700, minWidth: 84, textAlign: 'center', color: 'var(--text-primary)' }}>{label}</span>
          <button type="button" style={{ ...nav, opacity: isNow ? 0.3 : 1 }} aria-label="Next week" disabled={isNow} onClick={() => setStart(addDays(start, 7))}><ChevronIcon size={16} color="var(--text-secondary)" /></button>
        </div>
      </div>

      <div role="group" aria-label="Group by" style={{ display: 'flex', gap: 8, margin: '6px 0 10px' }}>
        <button type="button" style={seg(by === 'group')} aria-pressed={by === 'group'} onClick={() => setBy('group')}>Groups</button>
        <button type="button" style={seg(by === 'muscle')} aria-pressed={by === 'muscle'} onClick={() => setBy('muscle')}>Muscles</button>
      </div>

      {total === 0 ? (
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          {rows && rows.length > 0 ? 'No working sets logged this week.' : 'Log a workout and your sets per muscle show up here.'}
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map(i => {
            const delta = i.sets - i.prev
            return (
              <div key={i.key}>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>{i.name}</span>
                  <span className="font-mono" style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {Math.round(i.sets * 10) / 10}
                    <span style={{ fontWeight: 500, color: 'var(--text-tertiary)', marginLeft: 6 }}>
                      {delta === 0 ? 'same as last wk' : `${delta > 0 ? '+' : ''}${Math.round(delta * 10) / 10} vs last wk`}
                    </span>
                  </span>
                </div>
                <div style={{ position: 'relative', height: 10, borderRadius: 5, background: 'var(--surface-2)' }}
                  role="img" aria-label={`${i.name}: ${Math.round(i.sets * 10) / 10} sets`}>
                  <div style={{ width: `${(i.sets / max) * 100}%`, height: '100%', borderRadius: 5, background: 'var(--accent)' }} />
                  {i.target && (
                    <>
                      <div aria-hidden style={{ position: 'absolute', top: -2, bottom: -2, left: `${(TARGET_LOW / max) * 100}%`, width: 2, background: 'var(--text-tertiary)' }} />
                      <div aria-hidden style={{ position: 'absolute', top: -2, bottom: -2, left: `${(TARGET_HIGH / max) * 100}%`, width: 2, background: 'var(--text-tertiary)' }} />
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
      <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 10, lineHeight: 1.4 }}>
        Working sets only. A lift that mainly trains a muscle counts 1 set, one that assists counts half.
        {by === 'group' ? ` The two ticks mark ${TARGET_LOW} to ${TARGET_HIGH} sets a week, a common range for growth.` : ''}
      </p>
    </Card>
  )
}
