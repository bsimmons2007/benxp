import { useState } from 'react'
import { LiftTrendChart } from '../charts/LiftTrendChart'
import { formatDate } from '../../lib/utils'
import { epleyEst1RM } from '../../lib/xp'
import type { LiftType, LiftingLog, PrHistory } from '../../types'
import { EditLiftModal } from './EditLiftModal'
import { liftIcon } from './ExercisePicker'
import { TIMED_EXERCISES, WEIGHTED_EXERCISES } from './workoutSession'
import { repBracketBests, rpeAdjustedE1RM } from '../../lib/repBrackets'
import { fmtWeight, toDisplayWeight, weightLabel } from '../../lib/units'

// ── Mini stat block ───────────────────────────────────────────────

function MiniStat({ label, value, color, wide }: { label: string; value: string; color: string; wide?: boolean }) {
  return (
    <div
      style={{
        padding: '10px 14px',
        borderRadius: 10,
        background: 'var(--surface-2)', border: '1px solid var(--border-subtle)',
        gridColumn: wide ? '1 / -1' : undefined,
        display: 'flex',
        flexDirection: wide ? 'row' : 'column',
        alignItems: wide ? 'center' : undefined,
        justifyContent: wide ? 'space-between' : undefined,
        gap: wide ? 0 : 4,
      }}
    >
      <p className="section-label">{label}</p>
      <p style={{ fontSize: wide ? 15 : 18, fontWeight: 700, color, lineHeight: 1, fontFamily: 'var(--font-mono)' }}>{value}</p>
    </div>
  )
}

// ── Lift card ─────────────────────────────────────────────────────

const BW_LIFTS = new Set(['PullUps', 'PushUps', 'Pull-Ups', 'Push-Ups', 'Pull Ups', 'Push Ups'])

function fmtSecs(secs: number): string {
  if (secs >= 60) return `${Math.floor(secs / 60)}m ${secs % 60}s`
  return `${secs}s`
}

export function LiftCard({ lift, pr, history, onSaved }: { lift: LiftType; pr: PrHistory | undefined; history: LiftingLog[]; onSaved: () => void }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<LiftingLog | null>(null)
  const liftHistory = history.filter(r => r.lift === lift).slice(0, 8)

  // Detect bodyweight-only lift: no set has a real weight value
  const allRows = history.filter(r => r.lift === lift)
  const isTimedLift = TIMED_EXERCISES.has(lift) || allRows.some(r => r.duration_secs != null)
  const isBWLift = !isTimedLift && (BW_LIFTS.has(lift) || allRows.every(r => r.weight === null || r.weight === 0))

  const totalVolume = allRows
    .filter(r => r.weight && r.sets && r.reps)
    .reduce((sum, r) => sum + (r.weight! * r.sets! * r.reps!), 0)

  // For timed lifts: best duration_secs
  const bestDurSecs = isTimedLift
    ? allRows.reduce((best, r) => Math.max(best, r.duration_secs ?? 0), 0)
    : 0

  // For BW lifts: track best reps in a single set
  const maxReps = isBWLift
    ? allRows.reduce((best, r) => Math.max(best, r.reps ?? 0), 0)
    : 0

  // Best set for rep-max display (row with highest reps)
  const bestRepSet = isBWLift
    ? allRows.reduce<LiftingLog | null>((best, r) => (!best || (r.reps ?? 0) > (best.reps ?? 0)) ? r : best, null)
    : null

  // Predicted max reps at a higher effort — Epley inverse: reps = 30 × (1RM/w - 1)
  // For BW: est how many reps at 100% effort given best set
  const predictedMaxReps = isBWLift && bestRepSet
    ? Math.round(bestRepSet.reps! * 1.15)   // simple ~15% buffer above best logged set
    : null

  // For weighted lifts: est 1RM from latest set
  const latestWeightedSet = !isBWLift ? history.find(r => r.lift === lift && r.weight && r.reps) : null
  const quick1rm = latestWeightedSet
    ? epleyEst1RM(latestWeightedSet.weight!, latestWeightedSet.reps!)
    : null

  const [hovered, setHovered] = useState(false)

  return (
    <div
      className="mb-2 overflow-hidden"
      style={{
        position: 'relative',
        borderRadius: 14,
        border: open
          ? '1px solid color-mix(in srgb, var(--accent) 35%, transparent)'
          : '1px solid var(--border-subtle)',
        background: open ? 'var(--surface-2)' : 'var(--surface-1)',
        transition: 'border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease',
        boxShadow: open ? 'var(--shadow-md)' : hovered ? 'var(--shadow-sm)' : 'none',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Accent left stripe when open */}
      {open && (
        <div style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: 3,
          background: 'var(--accent)', borderRadius: '14px 0 0 14px',
        }} />
      )}

      <button
        className="w-full flex items-center justify-between"
        style={{ padding: '14px 16px', paddingLeft: open ? 20 : 16 }}
        onClick={() => setOpen(o => !o)}
      >
        {/* Left: icon + name + sub */}
        <div className="flex items-center gap-3 text-left min-w-0">
          <div style={{
            width: 38, height: 38, borderRadius: 10, flexShrink: 0,
            background: open ? 'color-mix(in srgb, var(--accent) 12%, transparent)' : 'var(--input-bg)',
            border: open ? '1px solid color-mix(in srgb, var(--accent) 25%, transparent)' : '1px solid var(--border-faint)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, transition: 'all 0.18s ease',
          }}>
            {liftIcon(lift)}
          </div>
          <div className="min-w-0">
            <p style={{
              fontWeight: 700, fontSize: 15, color: 'var(--text-primary)',
              letterSpacing: '0.01em', lineHeight: 1.2,
            }}>
              {lift}
            </p>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, lineHeight: 1 }}>
              {isTimedLift
                ? (bestDurSecs > 0 ? `Best ${fmtSecs(bestDurSecs)}` : 'No data')
                : isBWLift
                ? (maxReps > 0 ? `Best ${maxReps} reps` : 'No data')
                : (pr ? `PR · ${fmtWeight(pr.est_1rm, undefined, 0)} est 1RM` : 'No data')}
              {totalVolume > 0 && (
                <span style={{ color: 'var(--text-dim)', marginLeft: 6 }}>
                  · {(() => { const v = toDisplayWeight(totalVolume); return v >= 1000 ? `${(v / 1000).toFixed(1)}k` : Math.round(v).toLocaleString() })()} {weightLabel()}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Right: primary metric + chevron */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <div style={{ textAlign: 'right' }}>
            {isTimedLift && bestDurSecs > 0 && (
              <span style={{ fontWeight: 700, fontSize: 17, color: 'var(--accent)', letterSpacing: '-0.02em' }}>
                {fmtSecs(bestDurSecs)}
              </span>
            )}
            {isBWLift && maxReps > 0 && (
              <span style={{ fontWeight: 700, fontSize: 17, color: 'var(--accent)', letterSpacing: '-0.02em' }}>
                {maxReps}
                <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--text-muted)', marginLeft: 3 }}>reps</span>
              </span>
            )}
            {!isTimedLift && !isBWLift && pr && (
              <span style={{ fontWeight: 700, fontSize: 17, color: 'var(--accent)', letterSpacing: '-0.02em' }}>
                {toDisplayWeight(pr.est_1rm).toFixed(0)}
                <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--text-muted)', marginLeft: 3 }}>{weightLabel()}</span>
              </span>
            )}
          </div>
          <span style={{ color: 'var(--text-muted)' }}>
            <ChevronIcon open={open} />
          </span>
        </div>
      </button>

      {editing && <EditLiftModal row={editing} onClose={() => setEditing(null)} onSaved={onSaved} />}

      {open && (
        <div style={{ borderTop: '1px solid var(--border-faint)', padding: '16px 16px 16px 20px' }}>

          {/* Stat mini-cards */}
          {isTimedLift && bestDurSecs > 0 && (
            <div className="grid grid-cols-2 gap-2 mb-4">
              <MiniStat label="Best hold" value={fmtSecs(bestDurSecs)} color="var(--accent)" />
              <MiniStat label="Sets logged" value={String(allRows.length)} color="var(--green)" />
            </div>
          )}

          {isBWLift && bestRepSet && (
            <div className="grid grid-cols-2 gap-2 mb-4">
              <MiniStat label="Best set" value={`${maxReps} reps`} color="var(--accent)" />
              <MiniStat label="Predicted max" value={`${predictedMaxReps} reps`} color="var(--green)" />
            </div>
          )}

          {!isTimedLift && !isBWLift && quick1rm && (
            <div className="mb-4">
              <MiniStat label="Est 1RM (latest set)" value={fmtWeight(Number(quick1rm), undefined, 0)} color="var(--accent)" wide />
              {(() => {
                const latest = allRows[0]
                const adj = latest ? rpeAdjustedE1RM(latest.weight ?? 0, latest.reps ?? 0, latest.rpe) : null
                return adj ? (
                  <p className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                    With RPE {latest.rpe} counted: about {fmtWeight(adj, undefined, 0)} (shown for reference, not used for PRs)
                  </p>
                ) : null
              })()}
              {(() => {
                const bests = repBracketBests(allRows)
                return bests.length > 1 ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginTop: 8 }}>
                    {bests.map(b => (
                      <div key={b.label} style={{ border: '1.5px solid var(--border-default)', background: 'var(--card-bg)', borderRadius: 14, padding: '8px 10px' }}>
                        <p className="font-mono" style={{ fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-tertiary)' }}>{b.label}</p>
                        <p className="font-mono" style={{ marginTop: 2, whiteSpace: 'nowrap' }}>
                          <span style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>{toDisplayWeight(b.weight)}</span>
                          <span style={{ fontSize: 11, color: 'var(--text-tertiary)', marginLeft: 3 }}>{weightLabel()}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null
              })()}
            </div>
          )}

          {/* Trend chart */}
          {!isTimedLift && (
            <div className="mb-4">
              <p className="section-label mb-2">{isBWLift ? 'Rep Trend' : 'Est 1RM Trend'}</p>
              <LiftTrendChart lift={lift} pr={pr?.est_1rm ?? 0} isBWLift={isBWLift} />
            </div>
          )}

          {/* Recent sets */}
          {liftHistory.length > 0 && (
            <div>
              <p className="section-label mb-2">Recent Sets</p>
              <div className="flex flex-col">
                {liftHistory.map((row, i) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between"
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: i % 2 === 0 ? 'var(--input-bg)' : 'transparent',
                    }}
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      {!isTimedLift && !isBWLift && row.weight && (
                        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                          {WEIGHTED_EXERCISES.has(lift) ? '+' : ''}{fmtWeight(row.weight)}
                        </span>
                      )}
                      {row.assist_lbs != null && row.assist_lbs > 0 && (
                        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                          -{fmtWeight(row.assist_lbs)} assist
                        </span>
                      )}
                      <span style={{ fontSize: 13, color: isTimedLift || isBWLift ? 'var(--accent)' : 'var(--text-secondary)' }}>
                        {isTimedLift
                          ? (row.duration_secs != null ? fmtSecs(row.duration_secs) : '—')
                          : isBWLift ? `${row.reps} reps` : `${row.sets}×${row.reps}`}
                      </span>
                      {(row.set_type === 'warmup' || row.set_type === 'dropset' || row.set_type === 'failure') && (
                        <span className="font-mono" style={{ fontSize: 11, color: 'var(--text-secondary)', background: 'var(--surface-2)', padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>
                          {row.set_type === 'warmup' ? 'Warm-up' : row.set_type === 'dropset' ? 'Drop' : 'Failure'}
                        </span>
                      )}
                      {row.rpe != null && (
                        <span style={{ fontSize: 11, color: 'var(--accent)', background: 'color-mix(in srgb, var(--accent) 12%, transparent)', padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>
                          RPE {row.rpe}
                        </span>
                      )}
                      {row.is_pr && (
                        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--base-bg)', background: 'var(--accent)', padding: '2px 8px', borderRadius: 4 }}>
                          PR
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5">
                      {!isBWLift && row.est_1rm && (
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{row.est_1rm.toFixed(0)} 1RM</span>
                      )}
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{formatDate(row.date)}</span>
                      <button
                        type="button"
                        aria-label="Edit set"
                        onClick={e => { e.stopPropagation(); setEditing(row) }}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          width: 24, height: 24, borderRadius: 6,
                          background: 'var(--input-bg)', border: '1px solid var(--border-faint)',
                          color: 'var(--text-muted)', cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--border)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)' }}
                        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'var(--input-bg)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)' }}
                      >
                        <EditIcon />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── SVG icons ─────────────────────────────────────────────────────

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="16" height="16" viewBox="0 0 16 16" fill="none"
      style={{ transition: 'transform 0.2s ease', transform: open ? 'rotate(180deg)' : 'rotate(0deg)', flexShrink: 0 }}
    >
      <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function EditIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
      <path d="M8.5 1.5a1.415 1.415 0 0 1 2 2L4 10H2v-2L8.5 1.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
