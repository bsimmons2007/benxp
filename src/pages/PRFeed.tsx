import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EmptyState } from '../components/ui/EmptyState'
import { TrophyIcon, SearchIcon } from '../components/ui/Icon'
import { supabase } from '../lib/supabase'
import { formatDate } from '../lib/utils'
import { toneAt, MONO_LABEL, BIG_NUM } from '../components/stats-pages/ledger'
import type { PrHistory, LiftType } from '../types'

const LIFT_ORDER: LiftType[] = ['Bench', 'Squat', 'Deadlift', 'PullUps', 'PushUps']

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
  const best: Record<string, number> = {}
  prs.forEach(r => {
    if (!best[r.lift] || r.est_1rm > best[r.lift]) best[r.lift] = r.est_1rm
  })

  const ranked = LIFT_ORDER
    .filter(l => best[l])
    .map(l => ({ lift: l, est1rm: best[l] }))
    .sort((a, b) => b.est1rm - a.est1rm)

  if (!ranked.length) return null

  return (
    <div className="grid grid-cols-2 gap-2.5 mb-4">
      {ranked.map((r, i) => {
        const t = toneAt(i)
        const tier = strengthTier(r.lift, r.est1rm)
        return (
          <div
            key={r.lift}
            style={{ background: t.bg, color: t.fg, borderRadius: 22, padding: 14, minHeight: 130, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
          >
            <p style={MONO_LABEL}>{r.lift}</p>
            <p className="font-mono" style={{ ...BIG_NUM, fontSize: 44 }}>{r.est1rm.toFixed(0)}</p>
            <p className="font-mono" style={{ fontSize: 11, fontWeight: 600 }}>{tier ? tier.label : 'est. 1RM, lb'}</p>
          </div>
        )
      })}
    </div>
  )
}

export function PRFeedContent() {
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
        setPrs(data ?? [])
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

  const liftsWithData = LIFT_ORDER.filter(l => bestPerLift[l])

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
              const idx = Math.max(0, LIFT_ORDER.indexOf(pr.lift as LiftType))
              const t = isBest ? toneAt(idx) : { bg: 'var(--surface-1)', fg: 'var(--text-primary)' }
              return (
                <div
                  key={pr.id}
                  className="flex items-center gap-3.5"
                  style={{ background: t.bg, color: t.fg, border: '1px solid var(--border-default)', borderRadius: 22, padding: 14 }}
                >
                  <p className="font-mono" style={{ ...BIG_NUM, fontSize: 36, minWidth: 84 }}>{pr.est_1rm.toFixed(0)}</p>
                  <div className="flex-1 min-w-0">
                    <p style={{ fontWeight: 700, fontSize: 15 }}>{pr.lift}</p>
                    <p className="font-mono" style={{ fontSize: 11, fontWeight: 500, opacity: 0.85 }}>{formatDate(pr.date)} / lb</p>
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
