import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Input } from '../components/ui/Input'
import { Button } from '../components/ui/Button'
import { Toast } from '../components/ui/Toast'
import { EditModal } from '../components/ui/EditModal'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { HistoryControls, useHistoryFilter } from '../components/ui/HistoryControls'
import { Card } from '../components/ui/Card'
import { supabase } from '../lib/supabase'
import { deleteWithUndo } from '../lib/deleteWithUndo'
import { CHART_TOOLTIP_STYLE, today, formatDate } from '../lib/utils'
import { useStore } from '../store/useStore'
import { playXPGain, playPR } from '../lib/sounds'
import { XP_RATES } from '../lib/xp'
import { GolfIcon, TrophyIcon, ChevronIcon, ChevronRightIcon } from '../components/ui/Icon'
import { usePageTitle } from '../hooks/usePageTitle'
import { StatBand, LedgerList, LedgerRow, ShowMore } from '../components/sports/ledgerKit'
import type { GolfRound } from '../types'

const PAGE_SIZE = 10
const LOAD_MORE = 20
const COURSES_KEY = 'youxp-golf-courses'
const SCORECARDS_KEY = 'youxp-golf-scorecards'

function getSavedCourses(): string[] {
  try { return JSON.parse(localStorage.getItem(COURSES_KEY) ?? '[]') } catch { return [] }
}
function saveCourse(name: string) {
  if (!name.trim()) return
  const courses = getSavedCourses()
  if (!courses.includes(name.trim())) {
    localStorage.setItem(COURSES_KEY, JSON.stringify([name.trim(), ...courses].slice(0, 20)))
  }
}
function getScorecardsMap(): Record<string, number[]> {
  try { return JSON.parse(localStorage.getItem(SCORECARDS_KEY) ?? '{}') } catch { return {} }
}
function saveScorecardForRound(id: string, holes: number[]) {
  const m = getScorecardsMap()
  m[id] = holes
  localStorage.setItem(SCORECARDS_KEY, JSON.stringify(m))
}
function deleteScorecardForRound(id: string) {
  const m = getScorecardsMap()
  delete m[id]
  localStorage.setItem(SCORECARDS_KEY, JSON.stringify(m))
}

// ── Helpers ───────────────────────────────────────────────────────

function vsParLabel(diff: number): string {
  if (diff === 0) return 'E'
  return diff > 0 ? `+${diff}` : String(diff)
}
function vsParColor(diff: number): string {
  if (diff < 0) return 'var(--green)'    // under par
  if (diff === 0) return 'var(--warning)' // even
  return 'var(--red)'                     // over par
}
function defaultPar(holes: number) {
  return holes === 9 ? 36 : 72
}

// ── Log form ──────────────────────────────────────────────────────

interface GolfForm {
  date: string
  course: string
  holes: string
  score: string
  par: string
  putts: string
  fairways_hit: string
  fairways_possible: string
  notes: string
}

function LogGolfPanel({ onLogged }: { onLogged: () => void }) {
  const [open,  setOpen]  = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [undo,  setUndo]  = useState<(() => void) | null>(null)
  const [showScorecard, setShowScorecard] = useState(false)
  const [nine, setNine] = useState<0 | 1>(0)
  const [holeScores, setHoleScores] = useState<(number | '')[]>(Array(18).fill(''))
  const [savedCourses, setSavedCourses] = useState<string[]>(() => getSavedCourses())
  const [showSuggestions, setShowSuggestions] = useState(false)
  const refreshXP       = useStore(s => s.refreshXP)
  const refreshActivity = useStore(s => s.refreshActivity)
  const { register, handleSubmit, reset, watch, setValue, formState: { isSubmitting } } = useForm<GolfForm>({
    defaultValues: { date: today(), course: '', holes: '18', score: '', par: '72', putts: '', fairways_hit: '', fairways_possible: '', notes: '' },
  })

  const holes = watch('holes')
  const holeCount = parseInt(holes) || 18
  // Auto-update par when holes changes
  useEffect(() => {
    setValue('par', String(defaultPar(parseInt(holes) || 18)))
    setHoleScores(Array(holeCount).fill(''))
    setNine(0)
  }, [holes, setValue]) // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-sum hole scores to score field
  useEffect(() => {
    if (!showScorecard) return
    const total = holeScores.reduce((s: number, v) => s + (typeof v === 'number' ? v : 0), 0)
    if (total > 0) setValue('score', String(total))
  }, [holeScores, showScorecard, setValue])

  const onSubmit = async (data: GolfForm) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const score = parseInt(data.score)
    const par   = parseInt(data.par) || defaultPar(parseInt(data.holes) || 18)
    const diff  = score - par
    const { data: inserted, error } = await supabase.from('golf_rounds').insert({
      user_id:           user.id,
      date:              data.date,
      course:            data.course,
      holes:             parseInt(data.holes) || 18,
      score,
      par,
      putts:             data.putts             ? parseInt(data.putts)             : null,
      fairways_hit:      data.fairways_hit      ? parseInt(data.fairways_hit)      : null,
      fairways_possible: data.fairways_possible ? parseInt(data.fairways_possible) : null,
      notes:             data.notes             || null,
    }).select('id').single()
    if (error || !inserted) { setToast('Failed to save — try again'); return }
    saveCourse(data.course)
    setSavedCourses(getSavedCourses())
    if (showScorecard) {
      const filled = holeScores.map(v => typeof v === 'number' ? v : 0)
      saveScorecardForRound(inserted.id, filled)
    }
    const underParBonus = diff < 0 ? Math.abs(diff) * XP_RATES.golf_under_par : 0
    const xp = XP_RATES.golf_round + underParBonus
    const insertedId = inserted.id
    setUndo(() => async () => {
      await supabase.from('golf_rounds').delete().eq('id', insertedId)
      deleteScorecardForRound(insertedId)
      await refreshXP(); refreshActivity(); onLogged()
    })
    if (diff < 0) { playPR(); setToast(`+${xp} XP · ${vsParLabel(diff)} Under par!`) }
    else          { playXPGain(); setToast(`+${xp} XP · Round logged (${vsParLabel(diff)})`) }
    await refreshXP(); refreshActivity()
    reset({ date: today(), course: '', holes: '18', score: '', par: '72', putts: '', fairways_hit: '', fairways_possible: '', notes: '' })
    setHoleScores(Array(18).fill(''))
    setShowScorecard(false)
    setOpen(false); onLogged()
  }

  return (
    <div className="mb-5">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-center gap-2 rounded-full font-bold transition-all"
        style={{ minHeight: 48, background: open ? 'transparent' : 'var(--accent)', color: open ? 'var(--text-primary)' : 'var(--surface-0)', border: `1.5px solid ${open ? 'var(--text-primary)' : 'var(--accent)'}`, fontSize: 15 }}
      >
        {open ? 'Cancel' : 'Log Round'}
      </button>
      {open && (
        <div className="mt-3 p-4 pop-in" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18 }}>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <Input label="Date" type="date" {...register('date', { required: true })} />

            {/* Course with saved suggestions */}
            <div className="flex flex-col gap-1 relative">
              <label className="section-label">Course</label>
              <input
                type="text"
                placeholder="Papago Golf Course"
                {...register('course', { required: true })}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                className="px-3 py-3 rounded-lg outline-none text-base w-full"
                style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
              />
              {showSuggestions && savedCourses.length > 0 && (
                <div className="absolute top-full left-0 right-0 z-20 rounded-xl overflow-hidden" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-subtle)', marginTop: 2, boxShadow: 'var(--shadow-lg)' }}>
                  {savedCourses.slice(0, 6).map(c => (
                    <button
                      key={c}
                      type="button"
                      onMouseDown={() => { setValue('course', c); setShowSuggestions(false) }}
                      className="w-full text-left px-3 py-2.5 text-sm"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-faint)' }}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Holes + Par */}
            <div className="flex gap-3">
              <div className="flex flex-col gap-1 flex-1">
                <label className="section-label">Holes</label>
                <select {...register('holes')} className="px-3 py-2.5 rounded-lg outline-none" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
                  <option value="9">9</option>
                  <option value="18">18</option>
                </select>
              </div>
              <Input label="Par" type="number" placeholder="72" className="flex-1" {...register('par')} />
              <Input label="Score" type="number" placeholder="82" className="flex-1" {...register('score', { required: true })} />
            </div>

            {/* Per-hole scorecard toggle */}
            <button
              type="button"
              onClick={() => setShowScorecard(s => !s)}
              className="text-sm font-semibold text-left inline-flex items-center gap-1"
              style={{ minHeight: 44, background: 'none', border: 'none', cursor: 'pointer', color: showScorecard ? 'var(--accent)' : 'var(--text-muted)', padding: 0 }}
            >
              {showScorecard
                ? <><ChevronIcon size={14} color="var(--accent)" /> Hide scorecard</>
                : <><ChevronRightIcon size={14} color="var(--text-muted)" /> Enter per-hole scores</>}
            </button>
            {showScorecard && (
              <div style={{ background: 'var(--surface-0)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 14 }}>
                {holeCount > 9 && (
                  <div className="flex gap-2" style={{ marginBottom: 6 }}>
                    {(['Front 9', 'Back 9'] as const).map((l, i) => (
                      <button key={l} type="button" onClick={() => setNine(i as 0 | 1)} aria-pressed={nine === i} style={{ minHeight: 44, background: 'transparent', border: 0, padding: 0 }}>
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', height: 36, padding: '0 14px', borderRadius: 18, fontSize: 13, fontWeight: 700,
                          background: nine === i ? 'var(--text-primary)' : 'transparent',
                          color: nine === i ? 'var(--surface-0)' : 'var(--text-primary)',
                          border: `1.5px solid ${nine === i ? 'var(--text-primary)' : 'var(--border-default)'}`,
                        }}>{l}</span>
                      </button>
                    ))}
                  </div>
                )}
                <p className="font-mono" style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.12em', color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 8 }}>Hole / Score</p>
                <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(9, minmax(0, 1fr))' }}>
                  {Array.from({ length: Math.min(9, holeCount - nine * 9) }, (_, j) => {
                    const i = nine * 9 + j
                    return (
                      <div key={i} className="flex flex-col items-center gap-1">
                        <span className="font-mono" style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)' }}>{i + 1}</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="1"
                          max="20"
                          aria-label={`Hole ${i + 1} score`}
                          value={holeScores[i] === '' ? '' : String(holeScores[i])}
                          onChange={e => {
                            const v = e.target.value === '' ? '' : parseInt(e.target.value)
                            setHoleScores(prev => { const next = [...prev]; next[i] = v as number | ''; return next })
                          }}
                          className="w-full text-center font-mono outline-none"
                          style={{ height: 44, borderRadius: 9, fontSize: 14, fontWeight: 700, background: 'var(--surface-1)', border: '1.5px solid var(--border-default)', color: 'var(--text-primary)', padding: 0 }}
                        />
                      </div>
                    )
                  })}
                </div>
                <p className="font-mono" style={{ fontSize: 15, fontWeight: 700, marginTop: 10, textAlign: 'right', color: 'var(--text-primary)' }}>
                  Total {holeScores.reduce((s: number, v) => s + (typeof v === 'number' ? v : 0), 0)}
                </p>
              </div>
            )}

            {/* Optional stats */}
            <div className="flex gap-3">
              <Input label="Putts (opt)" type="number" placeholder="32" className="flex-1" {...register('putts')} />
              <Input label="FWY Hit" type="number" placeholder="8" className="flex-1" {...register('fairways_hit')} />
              <Input label="FWY Tot" type="number" placeholder="14" className="flex-1" {...register('fairways_possible')} />
            </div>

            <Input label="Notes (optional)" type="text" placeholder="Windy, back nine was tough…" {...register('notes')} />
            <Button type="submit" fullWidth loading={isSubmitting} disabled={isSubmitting}>{isSubmitting ? 'Logging...' : 'Log Round'}</Button>
          </form>
        </div>
      )}
      {toast && <Toast message={toast} onUndo={undo ?? undefined} onDone={() => { setToast(null); setUndo(null) }} />}
    </div>
  )
}

// ── Edit modal ────────────────────────────────────────────────────

function EditGolfModal({ round, onClose, onSaved }: { round: GolfRound; onClose: () => void; onSaved: () => void }) {
  const [score, setScore] = useState(String(round.score))
  const [putts, setPutts] = useState(String(round.putts ?? ''))
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    const { error } = await supabase.from('golf_rounds').update({
      score: parseInt(score) || round.score,
      putts: putts ? parseInt(putts) : null,
    }).eq('id', round.id)
    setSaving(false)
    if (!error) { onSaved(); onClose() }
  }
  async function del() {
    const ok = await deleteWithUndo('golf_rounds', round.id, onSaved)
    if (ok) { onSaved(); onClose() }
  }

  return (
    <EditModal title={`${round.course} — ${formatDate(round.date)}`} onClose={onClose} onDelete={del} onSave={save} saving={saving}>
      <div className="flex flex-col gap-4">
        <div className="flex gap-3">
          <div className="flex flex-col gap-1 flex-1">
            <label className="section-label">Score</label>
            <input type="number" value={score} onChange={e => setScore(e.target.value)} className="px-3 py-2.5 rounded-xl outline-none w-full text-sm" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
          </div>
          <div className="flex flex-col gap-1 flex-1">
            <label className="section-label">Putts</label>
            <input type="number" value={putts} onChange={e => setPutts(e.target.value)} className="px-3 py-2.5 rounded-xl outline-none w-full text-sm" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
          </div>
        </div>
      </div>
    </EditModal>
  )
}

// ── Main page ─────────────────────────────────────────────────────

const ttStyle = CHART_TOOLTIP_STYLE

export function Golf() {
  usePageTitle('Golf')
  const [rounds,  setRounds]  = useState<GolfRound[]>([])
  const [editing, setEditing] = useState<GolfRound | null>(null)
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [loadError, setLoadError] = useState(false)
  const [scorecardMap, setScorecardMap] = useState<Record<string, number[]>>(() => getScorecardsMap())

  async function load() {
    setLoadError(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data, error } = await supabase.from('golf_rounds').select('*').eq('user_id', user.id).order('date', { ascending: false })
    if (error) { setLoadError(true); return }
    setRounds(data ?? [])
    setScorecardMap(getScorecardsMap())
  }
  useEffect(() => { load() }, [])

  const { search, setSearch, range, setRange, filtered } = useHistoryFilter(rounds, ['course', 'notes'])
  useEffect(() => { setVisible(PAGE_SIZE) }, [search, range])

  const diffs = rounds.map(r => r.score - r.par)
  const bestDiff  = rounds.length ? Math.min(...diffs) : null
  const avgDiff   = rounds.length ? Math.round((diffs.reduce((a, b) => a + b, 0) / diffs.length) * 10) / 10 : null

  // Trend chart data — most recent 10 rounds reversed to chronological
  const chartData = [...rounds].reverse().slice(-12).map(r => ({
    label: formatDate(r.date).slice(0, 6),
    vsPar: r.score - r.par,
  }))

  // Fairway % from latest round that has it
  const latestWithFwy = rounds.find(r => r.fairways_hit != null && r.fairways_possible != null)
  const fwyPct = latestWithFwy
    ? Math.round((latestWithFwy.fairways_hit! / latestWithFwy.fairways_possible!) * 100)
    : null

  return (
    <>
      <TopBar title="Golf" back backTo="/hobbies" />
      <PageWrapper>

        <StatBand stats={[
          { label: 'Rounds', value: rounds.length || '—' },
          { label: 'Best', value: bestDiff !== null ? vsParLabel(bestDiff) : '—', color: bestDiff !== null ? vsParColor(bestDiff) : undefined },
          { label: 'Avg', value: avgDiff !== null ? vsParLabel(Math.round(avgDiff)) : '—', color: avgDiff !== null ? vsParColor(Math.round(avgDiff)) : undefined },
          ...(fwyPct !== null ? [{ label: 'FWY', value: `${fwyPct}%` }] : []),
        ]} />

        <div className="xl:grid xl:items-start xl:gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="xl:col-start-2 xl:row-start-1 xl:sticky xl:top-6 min-w-0">
        <LogGolfPanel onLogged={load} />

        </div>
        <div className="xl:col-start-1 xl:row-start-1 min-w-0">
        {/* Score vs Par trend */}
        {rounds.length > 0 && (
          <Card className="mb-4">
            <p className="font-bold mb-1" style={{ fontSize: 15, color: 'var(--text-primary)' }}>Score vs Par</p>
            <p className="section-label mb-3">Lower is better · green = under par</p>
            {chartData.length >= 2 ? (
              <ResponsiveContainer width="100%" height={140}>
                <AreaChart accessibilityLayer data={chartData}>
                  <defs>
                    <linearGradient id="golf-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%"   stopColor="var(--accent)" stopOpacity={0.18} />
                      <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} width={24}
                    tickFormatter={v => vsParLabel(v)} />
                  <ReferenceLine y={0} stroke="color-mix(in srgb, var(--warning) 40%, transparent)" strokeDasharray="4 4" />
                  <Tooltip
                    contentStyle={ttStyle}
                    formatter={(v: number) => [vsParLabel(v), 'vs Par']}
                  />
                  <Area
                    type="monotone" dataKey="vsPar" stroke="var(--accent)" strokeWidth={2} fill="url(#golf-grad)"
                    dot={{ r: 3, fill: 'var(--accent)', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: 'var(--accent)' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p style={{ fontSize: 13, color: 'var(--text-muted)', padding: '8px 0' }}>
                Score vs par trend unlocks after your second round.
              </p>
            )}
          </Card>
        )}

        {/* Round history */}
        {rounds.length > 5 && (
          <HistoryControls search={search} onSearch={setSearch} range={range} onRange={setRange} placeholder="Search course, notes..." />
        )}
        {filtered.length > 0 && (
          <LedgerList label="Round History">
            {filtered.slice(0, visible).map((r, idx) => {
              const diff = r.score - r.par
              return (
                <LedgerRow
                  key={r.id}
                  first={idx === 0}
                  Icon={diff <= 0 ? TrophyIcon : GolfIcon}
                  tone={diff <= 0 ? 'var(--green)' : 'var(--accent)'}
                  title={r.course}
                  sub={<>{formatDate(r.date)} · {r.holes}H{r.putts != null && <> · {r.putts} putts</>}</>}
                  right={<><span style={{ color: vsParColor(diff), fontSize: 18 }}>{vsParLabel(diff)}</span><div style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-tertiary)' }}>{r.score} / {r.par}</div></>}
                  onEdit={() => setEditing(r)}
                  editLabel="Edit round"
                >
                  {scorecardMap[r.id] && (
                    <div className="flex flex-wrap gap-1 font-mono" style={{ margin: '0 0 4px 48px' }}>
                      {scorecardMap[r.id].map((sc, i) => (
                        <span key={i} style={{ fontSize: 11, padding: '1px 5px', borderRadius: 4, background: 'var(--input-bg)', color: 'var(--text-tertiary)' }}>
                          {i + 1}:{sc}
                        </span>
                      ))}
                    </div>
                  )}
                </LedgerRow>
              )
            })}
          </LedgerList>
        )}

        {filtered.length > visible && <ShowMore left={filtered.length - visible} onClick={() => setVisible(v => v + LOAD_MORE)} />}

        {loadError && rounds.length === 0 && (
          <ErrorState
            icon={<GolfIcon size={56} color="var(--text-muted)" />}
            title="Could not load rounds"
            sub="Check your connection and try again."
            onRetry={load}
          />
        )}

        {!loadError && rounds.length === 0 && (
          <EmptyState
            icon={<GolfIcon size={56} color="var(--text-muted)" />}
            title="No rounds logged yet"
            sub="Log your first round to start tracking your score vs par trend."
          />
        )}

        {!loadError && rounds.length > 0 && filtered.length === 0 && (
          <p className="text-center py-8" style={{ color: 'var(--text-muted)', fontSize: 13 }}>No rounds match your search.</p>
        )}

        {editing && <EditGolfModal round={editing} onClose={() => setEditing(null)} onSaved={load} />}
        </div>
        </div>
      </PageWrapper>
    </>
  )
}
