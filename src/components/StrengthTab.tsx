// StrengthTab — full muscle ranking panel, embeddable inside Records or standalone.
// triggerLoad: set to true the first time the tab is shown to lazy-fetch data.

import { useEffect, useState, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { fmtWeight } from '../lib/units'
import { useModal } from '../hooks/useModal'
import { supabase } from '../lib/supabase'
import { useStore } from '../store/useStore'
import { Card } from './ui/Card'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { BodyMap, MapLegend, tileFill, type MapMode } from './BodyMap'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { playRankUp } from '../lib/sounds'
import { loadStrengthData } from '../lib/strengthData'
import { ChevronIcon } from './ui/Icon'
import { MuscleVolumeCard } from './MuscleVolumeCard'
import {
  computeMuscleScores, computeStrengthQuotient, overallRank, detectImbalances,
  MUSCLES, RANKS, IMBALANCE_PAIRS, OPTIONAL_MUSCLES, getRankForScore,
  type MuscleScoreResult, type LiftRow, type ExerciseDef, type ActivationRow, type RankMeta,
} from '../lib/muscleScore'

const CHIP_ORDER = [
  'chest_upper', 'chest_mid', 'chest_lower', 'serratus', 'delt_front', 'delt_side', 'delt_rear',
  'biceps', 'triceps', 'forearms', 'traps', 'rhomboids', 'lats', 'lower_back',
  'upper_abs', 'lower_abs', 'obliques', 'glutes', 'glute_med', 'quads', 'adductors',
  'hamstrings', 'calves_gastro', 'calves_soleus', 'tibialis',
]
const CHIP_LABEL: Record<string, string> = { calves_gastro: 'Calves', calves_soleus: 'Soleus', glute_med: 'Glute med' }

// ── Rank badge ────────────────────────────────────────────────────────────────

export function RankBadge({ rank, size = 'md' }: { rank: RankMeta; size?: 'sm' | 'md' | 'lg' }) {
  const sz  = size === 'lg' ? 18 : size === 'md' ? 13 : 11
  const pad = size === 'lg' ? '6px 14px' : size === 'md' ? '3px 8px' : '2px 5px'
  const color = rank.glow !== 'none' ? rank.glow : 'var(--text-tertiary)'
  return (
    <span style={{
      display: 'inline-block', padding: pad, borderRadius: 6,
      background: 'var(--surface-2)', border: `1px solid var(--border-default)`,
      color, fontSize: sz, fontWeight: 700, letterSpacing: '0.04em',
    }}>
      {rank.icon} {rank.label}
    </span>
  )
}

// ── Progress bar ──────────────────────────────────────────────────────────────

function RankProgressBar({ result }: { result: MuscleScoreResult }) {
  const pct   = Math.round(result.progressToNext * 100)
  const color = result.rank.glow !== 'none' ? result.rank.glow : 'var(--accent)'
  return (
    <div style={{ marginTop: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
        <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Progress to next rank</span>
        <span style={{ fontSize: 11, color, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{pct}%</span>
      </div>
      <div style={{ height: 5, borderRadius: 3, background: 'var(--surface-2)', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, borderRadius: 3, background: color, transition: 'width 0.6s ease' }} />
      </div>
    </div>
  )
}

// ── Muscle detail panel ───────────────────────────────────────────────────────

function MuscleDetail({ result }: { result: MuscleScoreResult }) {
  const muscle   = MUSCLES.find(m => m.key === result.muscleKey)
  const nextRank = RANKS.find(r => r.tier === result.rank.tier + 1)
  const color    = result.rank.glow !== 'none' ? result.rank.glow : 'var(--text-tertiary)'

  return (
    <div className="pop-in" style={{ padding: '14px 0 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div>
          <p style={{ color: 'var(--text-tertiary)', fontSize: 11, textTransform: 'uppercase', fontFamily: 'var(--font-mono)', letterSpacing: '0.1em', marginBottom: 2 }}>
            {muscle?.group}
          </p>
          <p style={{ color: 'var(--text-primary)', fontWeight: 700, fontSize: 16 }}>
            {muscle?.name ?? result.muscleKey}
          </p>
        </div>
        <RankBadge rank={result.rank} size="md" />
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
        <span style={{ fontSize: 26, fontWeight: 700, color, fontFamily: 'var(--font-mono)' }}>
          {result.score.toFixed(3)}
        </span>
        <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>strength score</span>
        {result.isStale && (
          <span style={{
            fontSize: 11, color: 'var(--warning)',
            background: 'color-mix(in srgb, var(--warning) 12%, transparent)',
            border: '1px solid color-mix(in srgb, var(--warning) 30%, transparent)',
            padding: '2px 6px', borderRadius: 4,
          }}>
            stale
          </span>
        )}
      </div>

      {result.rank.tier < 18 && <RankProgressBar result={result} />}
      {result.rank.tier === 18 && (
        <p style={{ fontSize: 12, color, textAlign: 'center', marginTop: 6 }}>Maximum rank achieved</p>
      )}

      {nextRank && result.rank.tier > 0 && (
        <div style={{ marginTop: 8, padding: '6px 10px', borderRadius: 8, background: 'var(--surface-2)', border: '1px solid var(--border-subtle)' }}>
          <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            Need{' '}
            <span style={{ color: nextRank.glow !== 'none' ? nextRank.glow : 'var(--text-secondary)', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
              +{(nextRank.minScore - result.score).toFixed(3)}
            </span>
            {' '}for{' '}
            <span style={{ color: nextRank.glow !== 'none' ? nextRank.glow : 'var(--text-secondary)' }}>
              {nextRank.label}
            </span>
          </span>
        </div>
      )}

      {result.contributions.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <p style={{ fontSize: 11, color: 'var(--text-tertiary)', textTransform: 'uppercase', fontFamily: 'var(--font-mono)', letterSpacing: '0.08em', marginBottom: 6 }}>
            Contributing exercises
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {result.contributions.map((c, i) => {
              const pct = result.score > 0 ? ((c.weightedContrib / result.score) * 100).toFixed(0) : '0'
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                      <span style={{ fontSize: 12, color: 'var(--text-primary)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.exerciseName}
                      </span>
                      <span style={{ fontSize: 11, color, fontWeight: 700, flexShrink: 0, marginLeft: 4, fontFamily: 'var(--font-mono)' }}>
                        {pct}%
                      </span>
                    </div>
                    <div style={{ height: 3, borderRadius: 2, background: 'var(--surface-2)', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 2, opacity: 0.7 }} />
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <p style={{ fontSize: 11, color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>{c.bestReps ? `${c.bestReps} reps` : fmtWeight(c.oneRM, undefined, 0)}</p>
                    {c.isStale && <p style={{ fontSize: 11, color: 'var(--warning)' }}>{c.daysAgo}d ago</p>}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {result.rank.tier === 0 && (
        <p style={{ fontSize: 13, color: 'var(--text-tertiary)', textAlign: 'center', marginTop: 12 }}>
          No data yet.{' '}
          <span style={{ color: 'var(--text-secondary)' }}>Log a lift for {muscle?.name ?? 'this muscle'}.</span>
        </p>
      )}
    </div>
  )
}

// ── Weak links ────────────────────────────────────────────────────────────────

const WEAK_TIPS: Record<string, string> = {
  glute_med: 'Add side-lying raises or lateral band walks',
  adductors: 'Add Copenhagen planks or the adductor machine',
  serratus: 'Add push-up plus or serratus punches',
}

function WeakLinksCard({ warnings }: { warnings: ReturnType<typeof detectImbalances> }) {
  if (warnings.length === 0) return null
  return (
    <div style={{ marginBottom: 12 }}>
      <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
        Weak links
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        {warnings.map((w, i) => (
          <div key={i} style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '8px 12px', borderRadius: 10,
            background: 'var(--surface-2)', border: '1px solid var(--border-subtle)',
          }}>
            <span style={{ color: '#e07830', fontSize: 13, flexShrink: 0 }}>△</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>{w.label}</p>
              <p style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                {w.direction} lags by {w.delta} tiers
              </p>
              {WEAK_TIPS[w.lagKey] && <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 1 }}>{WEAK_TIPS[w.lagKey]}</p>}
            </div>
            <span style={{ fontSize: 11, color: 'var(--text-disabled)', flexShrink: 0, fontFamily: 'var(--font-mono)' }}>
              Rk {Math.min(w.aTier, w.bTier)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Rank tiers — collapsable full list ────────────────────────────────────────

function RankDropdown() {
  const ranked = [...RANKS.filter(r => r.tier > 0)].reverse()
  return (
    <details>
      <summary style={{
        cursor: 'pointer', listStyle: 'none', display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', padding: '2px 0 10px',
        fontSize: 13, fontWeight: 700, color: 'var(--text-primary)',
        borderBottom: '1px solid var(--border-subtle)', userSelect: 'none',
      }}>
        <span>Rank Tiers</span>
        <span style={{ fontSize: 11, color: 'var(--text-tertiary)', display: 'inline-flex', alignItems: 'center', gap: 3 }}><ChevronIcon size={11} color="var(--text-tertiary)" /> tap to expand</span>
      </summary>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingTop: 10 }}>
        {ranked.map(rank => {
          const color = rank.glow !== 'none' ? rank.glow : 'var(--text-tertiary)'
          return (
            <div key={rank.id} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '7px 12px', borderRadius: 8,
              background: rank.glow !== 'none' ? `${rank.glow}1a` : 'var(--surface-2)',
              border: `1px solid ${rank.glow !== 'none' ? `${rank.glow}33` : 'var(--border-subtle)'}`,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 14 }}>{rank.icon}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color }}>{rank.label}</span>
              </div>
              <span style={{ fontSize: 11, color: `${color}99`, fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}>
                {rank.minScore.toFixed(2)}{rank.maxScore === Infinity ? '+' : ` – ${rank.maxScore.toFixed(2)}`}
              </span>
            </div>
          )
        })}
      </div>
    </details>
  )
}

// ── Strength Quotient medal ───────────────────────────────────────────────────

function SQMedal({ sq, topRank, rankedCount, setCount }: {
  sq:          number
  topRank:     RankMeta | null
  rankedCount: number
  setCount:    number
}) {
  const fill   = topRank && topRank.glow !== 'none' ? topRank.glow : 'var(--accent)'
  const discBg = `color-mix(in srgb, ${fill} 10%, transparent)`

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '8px 0 4px' }}>
      {/* Ribbon clasp bar */}
      <div style={{
        width: 40, height: 9, borderRadius: 5,
        background: fill, opacity: 0.72,
      }} />
      {/* Ribbon stem */}
      <div style={{ width: 3, height: 18, background: fill, opacity: 0.5 }} />

      {/* Medal disc */}
      <div style={{
        width: 100, height: 100, borderRadius: '50%', position: 'relative',
        background: discBg,
        border: `3px solid ${fill}`,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      }}>
        {/* Inner engraved ring */}
        <div style={{
          position: 'absolute', inset: 8, borderRadius: '50%',
          border: `1px solid ${fill}`, opacity: 0.28, pointerEvents: 'none',
        }} />
        <span style={{
          fontSize: 36, fontWeight: 800, color: fill,
          fontFamily: 'var(--font-mono)', lineHeight: 1,
        }}>
          {sq}
        </span>
        <span style={{
          fontSize: 11, color: fill, opacity: 0.7,
          letterSpacing: '0.14em', fontFamily: 'var(--font-mono)',
        }}>
          SQ
        </span>
      </div>

      <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 10, fontWeight: 600 }}>
        Strength Quotient
      </p>
      {topRank && (
        <div style={{ marginTop: 4 }}>
          <RankBadge rank={topRank} size="sm" />
        </div>
      )}
      <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 6, fontFamily: 'var(--font-mono)' }}>
        {rankedCount} muscles ranked · {setCount} sets
      </p>
    </div>
  )
}

// ── Main StrengthTab export ───────────────────────────────────────────────────

interface StrengthTabProps {
  triggerLoad: boolean
}

function MuscleSheet({ onClose, style, children }: { onClose: () => void; style: CSSProperties; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useModal(true, ref, onClose)
  return <div ref={ref} role="dialog" aria-modal="true" aria-label="Muscle detail" style={style}>{children}</div>
}

export function StrengthTab({ triggerLoad }: StrengthTabProps) {
  const [mode,     setMode]      = useState<MapMode>('rank')
  const isDesktop = useIsDesktop()
  const [selected, setSelected]  = useState<string | null>(null)
  const [loading,  setLoading]   = useState(false)
  const [loaded,   setLoaded]    = useState(false)

  const [liftLog,     setLiftLog]     = useState<LiftRow[]>([])
  const [exercises,   setExercises]   = useState<ExerciseDef[]>([])
  const [activations, setActivations] = useState<ActivationRow[]>([])
  const [bodyweight,  setBodyweight]  = useState(160)
  const [bwLogged,    setBwLogged]    = useState(true)

  const totalXP = useStore(s => s.totalXP)

  useEffect(() => {
    if (!triggerLoad) return
    setLoading(true)

    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }
      const d = await loadStrengthData(user.id)
      setLiftLog(d.liftLog)
      setExercises(d.exercises)
      setActivations(d.activations)
      setBodyweight(d.bodyweight)
      setBwLogged(d.bodyweightLogged)
      setLoaded(true)
      setLoading(false)
      if (d.liftLog.length > 0 && !loaded) setTimeout(() => playRankUp(), 600)
    }
    load()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerLoad, totalXP])

  const results = useMemo(() =>
    computeMuscleScores(liftLog, exercises, activations, bodyweight),
  [liftLog, exercises, activations, bodyweight])

  const sq          = useMemo(() => computeStrengthQuotient(results), [results])
  const imbalances  = useMemo(() => detectImbalances(results), [results])
  const topRank     = useMemo(() => overallRank(results), [results])
  const rankedCount = useMemo(() => results.filter(r => r.rank.tier > 0).length, [results])

  const lagKeys = useMemo(() => {
    const keys = new Set<string>()
    imbalances.forEach(w => {
      const pair = IMBALANCE_PAIRS.find(p => p.label === w.label)
      if (pair) {
        if (w.aTier < w.bTier) keys.add(pair.a)
        else keys.add(pair.b)
      }
    })
    return keys
  }, [imbalances])

  const selectedResult = selected ? results.find(r => r.muscleKey === selected) : null

  function handleSelect(key: string) {
    setSelected(prev => prev === key ? null : key)
  }

  if (!triggerLoad && !loaded) {
    return (
      <div style={{ padding: '40px 0', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Loading strength data…</p>
      </div>
    )
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 240 }}>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Computing strength scores…</p>
      </div>
    )
  }

  const ranked   = results.filter(r => r.rank.tier > 0).sort((x, y) => y.score - x.score)
  const strongest = ranked.slice(0, 5)
  const needsWork = results.filter(r => !(OPTIONAL_MUSCLES.has(r.muscleKey) && r.score <= 0)).sort((x, y) => x.score - y.score).slice(0, 5)
  const goldPlus = results.filter(r => r.rank.tier >= 7).length

  const modeToggle = (
    <div style={{ display: 'flex', gap: 6 }}>
      {([['rank', 'Rank'], ['fresh', 'Fresh']] as const).map(([v, l]) => (
        <button
          key={v}
          onClick={() => setMode(v)}
          style={{
            flex: 1, padding: '5px 0', borderRadius: 8, fontSize: 12, fontWeight: 600,
            background: mode === v ? 'var(--text-primary)' : 'var(--surface-2)',
            color:      mode === v ? 'var(--base-bg)' : 'var(--text-secondary)',
            border:     mode === v ? '1px solid var(--text-primary)' : '1px solid var(--border-subtle)',
            cursor: 'pointer',
          }}
        >
          {l}
        </button>
      ))}
    </div>
  )

  const physiqueHeader = (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
      <div>
        <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>Physique</h2>
        <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>Overall physique ranking</p>
      </div>
      {topRank
        ? <RankBadge rank={topRank} size="md" />
        : <span style={{ fontSize: 11, color: 'var(--text-disabled)', paddingTop: 2 }}>Unranked</span>
      }
    </div>
  )

  const map = (
    <BodyMap
      scores={results}
      selected={selected}
      onSelect={handleSelect}
      mode={mode}
      maxWidth={isDesktop ? 560 : 460}
      imbalancedKeys={lagKeys.size > 0 ? lagKeys : undefined}
    />
  )

  const muscleList = (title: string, list: MuscleScoreResult[]) => (
    <Card style={{ marginBottom: 12 }}>
      <p className="font-mono" style={{ fontSize: 11, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>{title}</p>
      {list.length === 0 && <p style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>Nothing ranked yet.</p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {list.map(r => {
          const m = MUSCLES.find(x => x.key === r.muscleKey)
          return (
            <button key={r.muscleKey} onClick={() => handleSelect(r.muscleKey)} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '7px 10px', borderRadius: 8, cursor: 'pointer',
              background: selected === r.muscleKey ? 'var(--surface-2)' : 'transparent', border: '1px solid var(--border-subtle)',
            }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{m?.name ?? r.muscleKey}{m && <span className="font-mono" style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-tertiary)', marginLeft: 8, textTransform: 'capitalize' }}>{m.group}</span>}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: r.rank.glow !== 'none' ? r.rank.glow : 'var(--text-tertiary)' }}>{r.rank.tier > 0 ? r.rank.label : 'Unranked'}</span>
            </button>
          )
        })}
      </div>
    </Card>
  )

  const detailPanel = (
    <Card style={{ marginBottom: 12 }}>
      {selectedResult
        ? (
          <>
            <MuscleDetail result={selectedResult} />
            <Link to="/lifting" className="font-mono" style={{ display: 'inline-block', marginTop: 12, fontSize: 12, fontWeight: 700, color: 'var(--accent)', textDecoration: 'none' }}>
              Lift history
            </Link>
          </>
        )
        : <p style={{ fontSize: 13, color: 'var(--text-tertiary)', textAlign: 'center', padding: '24px 0' }}>Select a muscle to inspect it.</p>
      }
    </Card>
  )

  const GROUP_ORDER = ['chest', 'back', 'shoulders', 'arms', 'core', 'legs']
  const groupRows = GROUP_ORDER.map(g => {
    const ms = MUSCLES.filter(m => m.group === g)
    const w = ms.reduce((t, m) => t + m.sizeWeight, 0)
    const score = w ? ms.reduce((t, m) => t + (results.find(r => r.muscleKey === m.key)?.score ?? 0) * m.sizeWeight, 0) / w : 0
    return { g, rank: getRankForScore(score) }
  })
  const groupedCard = (
    <Card style={{ marginBottom: 12 }}>
      <p className="font-mono" style={{ fontSize: 11, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>All muscles by group</p>
      {groupRows.map(({ g, rank }) => {
        const tint = rank.glow !== 'none' ? rank.glow : 'var(--text-tertiary)'
        return (
          <div key={g} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 38 }}>
            <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 3, background: tint, flexShrink: 0 }} />
            <span style={{ width: 82, fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', textTransform: 'capitalize', flexShrink: 0 }}>{g}</span>
            <span role="presentation" style={{ flex: 1, height: 6, borderRadius: 3, background: 'var(--surface-2)', overflow: 'hidden' }}>
              <span style={{ display: 'block', height: '100%', width: `${(rank.tier / 18) * 100}%`, background: tint, borderRadius: 3 }} />
            </span>
            <span className="font-mono" style={{ width: 72, textAlign: 'right', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
              {rank.tier > 0 ? rank.label.split(' ')[0] : 'None'}
            </span>
          </div>
        )
      })}
    </Card>
  )

  const lowerCards = (
    <>
      <Card style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>All muscles</p>
          <p className="font-mono" style={{ fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-tertiary)' }}>
            {goldPlus} of {MUSCLES.length} muscles gold+
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {CHIP_ORDER.map(key => {
            const m = MUSCLES.find(x => x.key === key)
            if (!m) return null
            const f = tileFill(results.find(r => r.muscleKey === key), mode)
            const isSel = selected === key
            return (
              <button
                key={key}
                onClick={() => handleSelect(key)}
                aria-pressed={isSel}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, padding: '0 11px', borderRadius: 15,
                  background: 'var(--surface-2)', color: 'var(--text-primary)', fontSize: 12, fontWeight: 700, cursor: 'pointer',
                  border: isSel ? '2px solid var(--text-primary)' : '1px solid var(--border-default)',
                }}
              >
                <span style={{ width: 10, height: 10, borderRadius: 3, background: f.fill, opacity: f.opacity, flexShrink: 0 }} />
                {CHIP_LABEL[key] ?? m.name}
              </button>
            )
          })}
        </div>
      </Card>
      <Card><RankDropdown /></Card>
    </>
  )

  const volumeCard = <MuscleVolumeCard activations={activations} />

  const sqCard = (
    <Card style={{ marginBottom: 12 }}>
      <SQMedal sq={sq} topRank={topRank} rankedCount={rankedCount} setCount={liftLog.length} />
    </Card>
  )
  const weakCard = imbalances.length > 0 && (
    <Card style={{ marginBottom: 12 }}>
      {!bwLogged && liftLog.length > 0 && (
        <Link to="/measurements" style={{
          display: 'block', marginBottom: 12, padding: '10px 12px', borderRadius: 10, textDecoration: 'none',
          background: 'var(--surface-2)', border: '1px solid var(--border-subtle)',
        }}>
          <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>Log your weight for accurate ranks</p>
          <p style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
            Ranks use your bodyweight. Until you log it in Measurements, we assume 160 lb.
          </p>
        </Link>
      )}
      <WeakLinksCard warnings={imbalances} />
    </Card>
  )

  if (isDesktop) {
    return (
      <div className="fade-in">
        <div style={{ display: 'grid', gridTemplateColumns: '220px minmax(0,1fr) 300px', gap: 16, alignItems: 'start' }}>
          <div>
            {muscleList('Strongest', strongest)}
            {muscleList('Needs work', needsWork)}
            {groupedCard}
          </div>
          <div>
            <Card style={{ marginBottom: 12, padding: '14px 16px' }}>
              {physiqueHeader}
              <div style={{ maxWidth: 220, marginBottom: 12 }}>{modeToggle}</div>
              {map}
              <MapLegend mode={mode} />
            </Card>
            {volumeCard}
            {lowerCards}
          </div>
          <div>
            {detailPanel}
            {weakCard}
            {sqCard}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fade-in">
      <Card style={{ padding: '14px 12px 12px', marginBottom: 12 }}>
        {physiqueHeader}
        <div style={{ marginBottom: 12 }}>{modeToggle}</div>
        {map}
        <MapLegend mode={mode} />
        {!selectedResult && (
          <p style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-tertiary)', marginTop: 8 }}>Tap a muscle to inspect</p>
        )}
      </Card>
      {sqCard}
      {volumeCard}
      {weakCard}
      {groupedCard}
      {lowerCards}

      {selectedResult && createPortal(
        <>
          <div onClick={() => setSelected(null)} style={{ position: 'fixed', inset: 0, background: 'var(--overlay)', zIndex: 60 }} />
          <MuscleSheet onClose={() => setSelected(null)}
            style={{
              position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 61, maxHeight: '75vh', overflowY: 'auto',
              background: 'var(--surface-1)', borderTopLeftRadius: 22, borderTopRightRadius: 22,
              borderTop: '1px solid var(--border-default)', padding: '10px 18px 28px',
            }}
          >
            <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--border-strong)', margin: '0 auto 6px' }} />
            <MuscleDetail result={selectedResult} />
            <Link to="/lifting" className="font-mono" style={{ display: 'inline-block', marginTop: 12, fontSize: 12, fontWeight: 700, color: 'var(--accent)', textDecoration: 'none' }}>
              Lift history
            </Link>
          </MuscleSheet>
        </>,
        document.body,
      )}
    </div>
  )
}

// ── Convenience hook for external SQ display (Home.tsx etc.) ─────────────────

let snapshotCache: { sq: number | null; topRank: RankMeta | null; ts: number } | null = null
const SNAPSHOT_TTL = 5 * 60 * 1000

export function useStrengthSnapshot() {
  const [sq, setSq]           = useState<number | null>(snapshotCache?.sq ?? null)
  const [topRank, setTopRank] = useState<RankMeta | null>(snapshotCache?.topRank ?? null)

  useEffect(() => {
    if (snapshotCache && Date.now() - snapshotCache.ts < SNAPSHOT_TTL) return
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const d      = await loadStrengthData(user.id)
      const best   = overallRank(d.results)
      snapshotCache = { sq: d.sq, topRank: best, ts: Date.now() }
      setSq(d.sq)
      setTopRank(best)
    }
    load()
  }, [])

  return { sq, topRank }
}
