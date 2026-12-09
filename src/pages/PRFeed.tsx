import { liftKey } from '../lib/liftNames'
import { toDisplayWeight, getWeightUnit } from '../lib/units'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EmptyState } from '../components/ui/EmptyState'
import { TrophyIcon, SearchIcon } from '../components/ui/Icon'
import { supabase } from '../lib/supabase'
import { formatDate } from '../lib/utils'
import { toneAt, MONO_LABEL, BIG_NUM } from '../components/stats-pages/ledger'
import { DumbbellIcon } from '../components/ui/Icon'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { XP_RATES } from '../lib/xp'
import { Panel, PanelRow, LineChart, ListRow } from '../components/stats-pages/desktopKit'
import type { PrHistory, LiftType } from '../types'

const LIFT_ORDER: LiftType[] = ['Bench', 'Squat', 'Deadlift', 'OHP', 'PullUps', 'PushUps']
const LIFT_LABEL: Record<string, string> = { Bench: 'Bench press', OHP: 'Overhead press', PullUps: 'Pull-ups', PushUps: 'Push-ups' }
const liftLabel = (l: string) => LIFT_LABEL[l] ?? l
// Row tints for the feed: gold, coral, pastel blue, pastel green (ledger TONES 0, 1, 5, 6)
const FEED_TONES = [0, 1, 5, 6]

function orderedLifts(prs: PrHistory[]): string[] {
  const have = new Set(prs.map(p => p.lift))
  const known = LIFT_ORDER.filter(l => have.has(l))
  const extra = [...have].filter(l => !LIFT_ORDER.includes(l)).sort()
  return [...known, ...extra]
}

/** Gain over the previous PR of the same lift, keyed by PR id. */
function deltaMap(prs: PrHistory[]): Map<string, number> {
  const out = new Map<string, number>()
  const byLift = new Map<string, PrHistory[]>()
  prs.forEach(p => byLift.set(p.lift, [...(byLift.get(p.lift) ?? []), p]))
  byLift.forEach(list => {
    const asc = [...list].sort((a, b) => a.date.localeCompare(b.date) || a.est_1rm - b.est_1rm)
    asc.forEach((p, i) => { if (i > 0) out.set(p.id, Math.round(p.est_1rm - asc[i - 1].est_1rm)) })
  })
  return out
}


// Best lift strength-level tier labels
function strengthTier(lift: string, est1rm: number): { label: string; color: string } | null {
  const tiers: Record<string, { threshold: number; label: string; color: string }[]> = {
    Bench:    [
      { threshold: 315, label: 'Elite',         color: 'var(--cat-mood)' },
      { threshold: 225, label: 'Intermediate',  color: 'var(--accent)' },
      { threshold: 135, label: 'Beginner',       color: 'var(--cat-cardio)' },
    ],
    Squat:    [
      { threshold: 405, label: 'Elite',         color: 'var(--cat-mood)' },
      { threshold: 315, label: 'Intermediate',  color: 'var(--accent)' },
      { threshold: 225, label: 'Beginner',       color: 'var(--cat-cardio)' },
    ],
    Deadlift: [
      { threshold: 500, label: 'Elite',         color: 'var(--cat-mood)' },
      { threshold: 405, label: 'Intermediate',  color: 'var(--accent)' },
      { threshold: 315, label: 'Beginner',       color: 'var(--cat-cardio)' },
    ],
  }
  const lifTiers = tiers[lift]
  if (!lifTiers) return null
  for (const t of lifTiers) {
    if (est1rm >= t.threshold) return { label: t.label, color: t.color }
  }
  return null
}

function BestLiftRanking({ prs }: { prs: PrHistory[] }) {
  const deltas = deltaMap(prs)
  const ranked = orderedLifts(prs).map(l => {
    const top = prs.filter(p => p.lift === l).reduce((a, b) => (b.est_1rm > a.est_1rm ? b : a))
    return { lift: l, est1rm: top.est_1rm, date: top.date, delta: deltas.get(top.id) }
  })
  if (!ranked.length) return null

  return (
    <div className="grid grid-cols-1 gap-2.5 mb-4">
      {ranked.map((r, i) => {
        const t = toneAt(i)
        const tier = strengthTier(r.lift, r.est1rm)
        return (
          <div
            key={r.lift}
            style={{ background: t.bg, color: t.fg, borderRadius: 22, padding: 14, minHeight: 130, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
          >
            <p style={MONO_LABEL}>{liftLabel(r.lift)}</p>
            <p className="font-mono" style={{ ...BIG_NUM, fontSize: 44 }}>{r.est1rm.toFixed(0)}</p>
            <p className="font-mono" style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase' }}>
              {formatDate(r.date)}{r.delta ? ` / +${toDisplayWeight(r.delta)} ${getWeightUnit()}` : tier ? ` / ${tier.label}` : ''}
            </p>
          </div>
        )
      })}
    </div>
  )
}

const DESK_TONES = [
  { bg: 'var(--accent)', fg: 'var(--color-ink)' },
  { bg: 'var(--green)', fg: 'var(--surface-1)' },
  { bg: 'var(--cat-cardio)', fg: 'var(--surface-1)' },
  { bg: 'var(--gold)', fg: 'var(--color-ink)' },
]

function PRsDesktop({ prs }: { prs: PrHistory[] }) {
  const lifts = orderedLifts(prs)
  const [sel, setSel] = useState<string>(lifts[0])
  const [visible, setVisible] = useState(10)
  const best = lifts.map(l => prs.filter(p => p.lift === l).reduce((a, b) => (b.est_1rm > a.est_1rm ? b : a)))
  const trend = prs.filter(p => p.lift === (lifts.includes(sel) ? sel : lifts[0])).sort((a, b) => a.date.localeCompare(b.date)).map(p => p.est_1rm)
  const feed = prs
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 14, marginTop: 20 }}>
        {best.slice(0, 4).map((p, i) => {
          const t = DESK_TONES[i % DESK_TONES.length]
          return (
            <div key={p.lift} style={{ background: t.bg, color: t.fg, borderRadius: 22, padding: 18, height: 150, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <DumbbellIcon size={30} color={t.fg} />
              <div>
                <div style={{ fontSize: 22, fontWeight: 700 }}>{p.lift} {Math.round(p.est_1rm)}</div>
                <div className="font-mono" style={{ fontSize: 13, fontWeight: 500, opacity: 0.85 }}>{formatDate(p.date)}</div>
              </div>
            </div>
          )
        })}
      </div>
      <PanelRow cols="1fr 1fr">
        <Panel
          label={`${liftLabel(lifts.includes(sel) ? sel : lifts[0])} est. 1RM`}
          right={lifts.length > 1 ? (
            <div className="flex gap-1.5 flex-wrap justify-end">
              {lifts.slice(0, 6).map(l => (
                <button key={l} type="button" onClick={() => setSel(l)} aria-pressed={sel === l}
                  style={{ height: 28, padding: '0 10px', borderRadius: 14, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                    background: sel === l ? 'var(--text-primary)' : 'transparent', color: sel === l ? 'var(--surface-0)' : 'var(--text-primary)',
                    border: `1.5px solid ${sel === l ? 'var(--text-primary)' : 'var(--border-default)'}` }}>{l}</button>
              ))}
            </div>
          ) : undefined}
        >
          {trend.length > 1 ? <LineChart points={trend} /> : <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 12 }}>Set a second PR to see a trend.</p>}
        </Panel>
        <Panel label="PR feed" style={{ paddingBottom: 8 }}>
          <div style={{ marginTop: 6 }}>
            {feed.slice(0, visible).map((p, i, arr) => (
              <ListRow
                key={p.id}
                icon={<DumbbellIcon size={18} color="var(--color-ink)" />}
                iconBg="var(--accent)"
                title={`${p.lift} ${Math.round(p.est_1rm)}`}
                sub={formatDate(p.date)}
                right={`+${XP_RATES.new_pr}`}
                last={i === arr.length - 1}
              />
            ))}
          </div>
          {feed.length > visible && (
            <button type="button" onClick={() => setVisible(v => v + 20)} className="w-full font-semibold"
              style={{ minHeight: 40, borderRadius: 20, background: 'transparent', color: 'var(--text-primary)', border: '1.5px solid var(--border-default)', fontSize: 13, margin: '6px 0 8px', cursor: 'pointer' }}>
              Show more ({feed.length - visible} left)
            </button>
          )}
        </Panel>
      </PanelRow>
    </>
  )
}

export function PRFeedContent() {
  const desktop = useIsDesktop()
  const navigate = useNavigate()
  const [prs,     setPrs]     = useState<PrHistory[]>([])
  const [loading, setLoading] = useState(true)
  const [filter,  setFilter]  = useState<LiftType | 'All'>('All')
  const [visible, setVisible] = useState(10)

  useEffect(() => {
    supabase
      .from('pr_history')
      .select('*')
      .order('date', { ascending: false })
      .then(({ data }) => {
        setPrs((data ?? []).map((r: PrHistory) => ({ ...r, lift: liftKey(r.lift) as PrHistory['lift'] })))
        setLoading(false)
      })
  }, [])

  const filtered = filter === 'All' ? prs : prs.filter(r => r.lift === filter)
  useEffect(() => { setVisible(10) }, [filter])

  // Best PR per lift
  const bestPerLift: Record<string, number> = {}
  prs.forEach(r => {
    if (!bestPerLift[r.lift] || r.est_1rm > bestPerLift[r.lift]) bestPerLift[r.lift] = r.est_1rm
  })

  const liftsWithData = orderedLifts(prs)
  const deltas = deltaMap(prs)

  if (desktop && !loading && prs.length > 0) return <PRsDesktop prs={prs} />

  return (
    <>
        {/* Best lift ranking */}
        {!loading && prs.length > 0 && <BestLiftRanking prs={prs} />}

        {/* Filter tabs */}
        {liftsWithData.length > 0 && (
          <div className="flex gap-2 mb-4 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
            {(['All', ...liftsWithData] as (LiftType | 'All')[]).map(l => (
              <button
                key={l}
                onClick={() => setFilter(l)}
                style={{
                  height: 44, padding: '0 14px', borderRadius: 22, fontSize: 13, fontWeight: 700,
                  whiteSpace: 'nowrap', flexShrink: 0,
                  background: filter === l ? 'var(--text-primary)' : 'transparent',
                  color:      filter === l ? 'var(--surface-0)' : 'var(--text-primary)',
                  border: `1.5px solid ${filter === l ? 'var(--text-primary)' : 'var(--border-default)'}`,
                  cursor: 'pointer', transition: 'all 0.15s ease',
                }}
              >
                {l === 'All' ? 'All Lifts' : l}
              </button>
            ))}
          </div>
        )}

        {/* PR count */}
        {!loading && filtered.length > 0 && (
          <p className="section-label mb-3">
            {filtered.length} PR{filtered.length !== 1 ? 's' : ''}{filter !== 'All' ? ` · ${filter}` : ''}
          </p>
        )}

        {loading ? null : prs.length === 0 ? (
          <EmptyState
            icon={<TrophyIcon size={64} color="var(--text-muted)" />}
            title="No PRs yet"
            sub="Log a lift and beat your last weight to set your first personal record."
            action={{ label: 'Go to Lifting', onClick: () => navigate('/lifting') }}
          />
        ) : filtered.length === 0 ? (
          <EmptyState icon={<SearchIcon size={64} color="var(--text-muted)" />} title="No PRs for this lift" sub="Try a different filter above." />
        ) : (
          <div className="flex flex-col gap-2.5">
            {filtered.slice(0, visible).map(pr => {
              const isBest = bestPerLift[pr.lift] === pr.est_1rm
              const idx = Math.max(0, liftsWithData.indexOf(pr.lift))
              const t = toneAt(FEED_TONES[idx % FEED_TONES.length])
              const gain = deltas.get(pr.id)
              return (
                <div
                  key={pr.id}
                  className="flex items-center gap-3.5"
                  style={{ background: t.bg, color: t.fg, border: '1px solid var(--border-default)', borderRadius: 22, padding: 14 }}
                >
                  <p className="font-mono" style={{ ...BIG_NUM, fontSize: 44, minWidth: 84 }}>{pr.est_1rm.toFixed(0)}</p>
                  <div className="flex-1 min-w-0">
                    <p style={{ fontWeight: 700, fontSize: 15 }}>{liftLabel(pr.lift)}</p>
                    <p className="font-mono" style={{ fontSize: 11, fontWeight: 500, opacity: 0.85 }}>{formatDate(pr.date)}{gain ? ` / +${toDisplayWeight(gain)} ${getWeightUnit()}` : ` / ${getWeightUnit()}`}</p>
                  </div>
                  {isBest && (
                    <span className="font-mono" style={{ display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 10px', borderRadius: 13, background: 'var(--color-ink)', color: 'var(--color-paper)', fontSize: 12, fontWeight: 700 }}>
                      PR
                    </span>
                  )}
                </div>
              )
            })}
            {filtered.length > visible && (
              <button
                type="button"
                onClick={() => setVisible(v => v + 20)}
                className="w-full font-semibold mt-1"
                style={{ minHeight: 48, borderRadius: 24, background: 'transparent', color: 'var(--text-primary)', border: '1.5px solid var(--border-default)', fontSize: 14 }}
              >
                Show more ({filtered.length - visible} left)
              </button>
            )}
          </div>
        )}
    </>
  )
}
