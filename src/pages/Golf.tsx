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
import { DesktopLogHeader } from '../components/logs/desktopLog'
import { LedgerLineCard } from '../components/gamelog/charts'
import { MONO_LABEL } from '../components/stats-pages/ledger'
import { useIsDesktop } from '../hooks/useMediaQuery'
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

const PARS_KEY = 'youxp-golf-pars'
const COURSE_PARS_KEY = 'youxp-golf-coursepars'
const DEFAULT_PARS = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5]

function readMap<T>(key: string): Record<string, T> {
  try { return JSON.parse(localStorage.getItem(key) ?? '{}') } catch { return {} }
}
function getParsMap(): Record<string, number[]> { return readMap<number[]>(PARS_KEY) }
function saveParsForRound(id: string, pars: number[]) {
  const m = getParsMap(); m[id] = pars; localStorage.setItem(PARS_KEY, JSON.stringify(m))
}
function deleteParsForRound(id: string) {
  const m = getParsMap(); delete m[id]; localStorage.setItem(PARS_KEY, JSON.stringify(m))
}
function getCoursePars(course: string): number[] | null {
  return readMap<number[]>(COURSE_PARS_KEY)[course.trim().toLowerCase()] ?? null
}
function saveCoursePars(course: string, pars: number[]) {
  if (!course.trim()) return
  const m = readMap<number[]>(COURSE_PARS_KEY)
  m[course.trim().toLowerCase()] = pars
  localStorage.setItem(COURSE_PARS_KEY, JSON.stringify(m))
}
const sumPars = (pars: number[], n: number) => pars.slice(0, n).reduce((a, b) => a + b, 0)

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

// ── Per-hole scorecard ─────────────────────────────────────────────

function Scorecard({ holeCount, scores, pars, onScore, onPar }: {
  holeCount: number
  scores: (number | '')[]
  pars: number[]
  onScore: (i: number, v: number | '') => void
  onPar: (i: number) => void
}) {
  const nines = holeCount > 9 ? [0, 9] : [0]
  const scored = scores.slice(0, holeCount).map((v, i) => (typeof v === 'number' ? { v, par: pars[i] } : null)).filter(Boolean) as { v: number; par: number }[]
  const total = scored.reduce((a, h) => a + h.v, 0)
  const diff = total - scored.reduce((a, h) => a + h.par, 0)
  return (
    <div style={{ background: 'var(--surface-0)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 14 }}>
      <div className="flex items-center justify-between" style={{ marginBottom: 8 }}>
        <p className="font-mono" style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.12em', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Hole / Par / Score</p>
        <span className="font-mono" style={{ display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 10px', borderRadius: 13, background: 'var(--text-primary)', color: 'var(--surface-0)', fontSize: 12, fontWeight: 700 }}>{holeCount} holes</span>
      </div>
      {nines.map((start, ni) => (
        <div key={start} className="flex" style={{ gap: 3, marginTop: ni ? 10 : 0 }}>
          {Array.from({ length: Math.min(9, holeCount - start) }, (_, j) => {
            const i = start + j
            return (
              <div key={i} style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
                <div className="font-mono" style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)' }}>{i + 1}</div>
                <button
                  type="button"
                  onClick={() => onPar(i)}
                  aria-label={`Hole ${i + 1} par ${pars[i]}, tap to change`}
                  className="font-mono"
                  style={{ display: 'block', width: '100%', margin: '2px 0', minHeight: 24, background: 'transparent', border: 0, padding: 0, fontSize: 11, fontWeight: 500, color: 'var(--text-secondary)', cursor: 'pointer' }}
                >
                  {pars[i]}
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="20"
                  aria-label={`Hole ${i + 1} score`}
                  value={scores[i] === '' ? '' : String(scores[i])}
                  onChange={e => onScore(i, e.target.value === '' ? '' : parseInt(e.target.value))}
                  className="w-full text-center font-mono outline-none"
                  style={{ height: 34, borderRadius: 9, fontSize: 14, fontWeight: 700, background: 'var(--surface-1)', border: '1.5px solid var(--border-default)', color: 'var(--text-primary)', padding: 0 }}
                />
              </div>
            )
          })}
        </div>
      ))}
      <div className="flex items-center justify-between font-mono" style={{ marginTop: 12, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
        <span>Total {total}</span>
        {scored.length > 0 && <span style={{ color: vsParColor(diff) }}>{vsParLabel(diff)}</span>}
      </div>
    </div>
  )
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

function LogGolfPanel({ onLogged, isDesktop }: { onLogged: () => void; isDesktop: boolean }) {
  const [open,  setOpen]  = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [undo,  setUndo]  = useState<(() => void) | null>(null)
  const [showScorecard, setShowScorecard] = useState(false)
  const [holeScores, setHoleScores] = useState<(number | '')[]>(Array(18).fill(''))
  const [pars, setPars] = useState<number[]>(DEFAULT_PARS)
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
  }, [holes, setValue]) // eslint-disable-line react-hooks/exhaustive-deps

  // Reuse the per-hole pars last saved for this course
  const courseWatch = watch('course')
  useEffect(() => {
    const saved = courseWatch ? getCoursePars(courseWatch) : null
    if (saved && saved.length === 18) setPars(saved)
  }, [courseWatch])

  // With a scorecard open, the round par is the sum of the per-hole pars
  useEffect(() => {
    if (showScorecard) setValue('par', String(sumPars(pars, holeCount)))
  }, [pars, showScorecard, holeCount, setValue])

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
      saveParsForRound(inserted.id, pars.slice(0, holeCount))
      saveCoursePars(data.course, pars)
    }
    const underParBonus = diff < 0 ? Math.abs(diff) * XP_RATES.golf_under_par : 0
    const xp = XP_RATES.golf_round + underParBonus
    const insertedId = inserted.id
    setUndo(() => async () => {
      await supabase.from('golf_rounds').delete().eq('id', insertedId)
      deleteScorecardForRound(insertedId)
      deleteParsForRound(insertedId)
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
      {!isDesktop && (
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center justify-center gap-2 rounded-full font-bold transition-all"
          style={{ minHeight: 48, background: open ? 'transparent' : 'var(--accent)', color: open ? 'var(--text-primary)' : 'var(--surface-0)', border: `1.5px solid ${open ? 'var(--text-primary)' : 'var(--accent)'}`, fontSize: 15 }}
        >
          {open ? 'Cancel' : 'Log Round'}
        </button>
      )}
      {(open || isDesktop) && (
        <div className={isDesktop ? undefined : 'mt-3 pop-in'} style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: isDesktop ? 20 : 16 }}>
          {isDesktop && <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)', letterSpacing: '0.12em', marginBottom: 10 }}>Add</div>}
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

            {/* Score + Holes + Par */}
            <div className="flex gap-3">
              <Input label="Score" type="number" placeholder="82" className="flex-1" {...register('score', { required: true })} />
              <div className="flex flex-col gap-1 flex-1">
                <label className="section-label">Holes</label>
                <select {...register('holes')} className="px-3 py-2.5 rounded-lg outline-none" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
                  <option value="9">9</option>
                  <option value="18">18</option>
                </select>
              </div>
              <Input label="Par" type="number" placeholder="72" className="flex-1" {...register('par')} />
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
              <Scorecard
                holeCount={holeCount}
                scores={holeScores}
                pars={pars}
                onScore={(i, v) => setHoleScores(prev => { const next = [...prev]; next[i] = v; return next })}
                onPar={i => setPars(prev => { const next = [...prev]; next[i] = next[i] >= 5 ? 3 : next[i] + 1; return next })}
              />
            )}

            {/* Optional stats */}
            <div className="flex gap-3">
              <Input label="Putts (opt)" type="number" placeholder="32" className="flex-1" {...register('putts')} />
              <Input label="FWY Hit" type="number" placeholder="8" className="flex-1" {...register('fairways_hit')} />
              <Input label="FWY Tot" type="number" placeholder="14" className="flex-1" {...register('fairways_possible')} />
            </div>

            <Input label="Notes (optional)" type="text" placeholder="Windy, back nine was tough…" {...register('notes')} />
            {isDesktop && !showScorecard ? (
              <div className="flex flex-col gap-2">
                <Button type="button" fullWidth onClick={() => setShowScorecard(true)}>Open scorecard</Button>
                <Button type="submit" variant="secondary" fullWidth loading={isSubmitting} disabled={isSubmitting}>{isSubmitting ? 'Logging...' : 'Log round'}</Button>
              </div>
            ) : (
              <Button type="submit" fullWidth loading={isSubmitting} disabled={isSubmitting}>{isSubmitting ? 'Logging...' : 'Log round'}</Button>
            )}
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
  const [parsMap, setParsMap] = useState<Record<string, number[]>>(() => getParsMap())
  const isDesktop = useIsDesktop()

  async function load() {
    setLoadError(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data, error } = await supabase.from('golf_rounds').select('*').eq('user_id', user.id).order('date', { ascending: false })
    if (error) { setLoadError(true); return }
    setRounds(data ?? [])
    setScorecardMap(getScorecardsMap())
    setParsMap(getParsMap())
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

  const bestScore = rounds.length ? Math.min(...rounds.map(r => r.score)) : null
  const avgScore = rounds.length ? Math.round(rounds.reduce((a, r) => a + r.score, 0) / rounds.length) : null
  // Birdies come from saved per-hole scorecards (device-local), against saved or default pars
  const birdies = rounds.reduce((n, r) => {
    const card = scorecardMap[r.id]
    if (!card) return n
    const pp = parsMap[r.id] ?? DEFAULT_PARS
    return n + card.filter((sc, i) => sc > 0 && sc < (pp[i] ?? 4)).length
  }, 0)
  const scoreSeries = [...rounds].reverse().slice(-12).map(r => ({ label: formatDate(r.date).slice(0, 6), value: r.score }))

  return (
    <>
      <TopBar title="Golf" back backTo="/hobbies" />
      <PageWrapper>

        <DesktopLogHeader
          title="Golf"
          sub={bestScore !== null ? `best ${bestScore}` : undefined}
          stats={[
            { label: 'Best', value: bestScore ?? '—', color: 'var(--green)' },
            { label: 'Average', value: avgScore ?? '—' },
            { label: 'Rounds', value: rounds.length || '—' },
            { label: 'Birdies', value: birdies || '—' },
          ]}
        />

        <div className="xl:hidden">
        <StatBand stats={[
          { label: 'Rounds', value: rounds.length || '—' },
          { label: 'Best', value: bestDiff !== null ? vsParLabel(bestDiff) : '—', color: bestDiff !== null ? vsParColor(bestDiff) : undefined },
          { label: 'Avg', value: avgDiff !== null ? vsParLabel(Math.round(avgDiff)) : '—', color: avgDiff !== null ? vsParColor(Math.round(avgDiff)) : undefined },
          ...(fwyPct !== null ? [{ label: 'FWY', value: `${fwyPct}%` }] : []),
        ]} />
        </div>

        <div className="xl:grid xl:items-start xl:gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="xl:col-start-2 xl:row-start-1 xl:sticky xl:top-6 min-w-0">
        <LogGolfPanel onLogged={load} isDesktop={isDesktop} />

        </div>
        <div className="xl:col-start-1 xl:row-start-1 min-w-0">
        {/* Score vs Par trend */}
        {isDesktop && <LedgerLineCard title="Score per round" color="var(--green)" data={scoreSeries} />}
        {!isDesktop && rounds.length > 0 && (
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
                  sub={isDesktop
                    ? <>{r.score}, {vsParLabel(diff)} · {formatDate(r.date)}{r.putts != null && <> · {r.putts} putts</>}</>
                    : <>{formatDate(r.date)} · {r.holes}H{r.putts != null && <> · {r.putts} putts</>}</>}
                  right={isDesktop
                    ? `+${XP_RATES.golf_round + (diff < 0 ? Math.abs(diff) * XP_RATES.golf_under_par : 0)}`
                    : <><span style={{ color: vsParColor(diff), fontSize: 18 }}>{vsParLabel(diff)}</span><div style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-tertiary)' }}>{r.score} / {r.par}</div></>}
                  onEdit={() => setEditing(r)}
                  editLabel="Edit round"
                >
                  {scorecardMap[r.id] && (
                    <div className="flex flex-wrap gap-1 font-mono" style={{ margin: '0 0 4px 48px' }}>
                      {scorecardMap[r.id].map((sc, i) => (
                        <span key={i} style={{ fontSize: 11, padding: '1px 5px', borderRadius: 4, background: 'var(--input-bg)', color: sc > 0 && parsMap[r.id] && sc !== (parsMap[r.id][i] ?? sc) ? vsParColor(sc - parsMap[r.id][i]) : 'var(--text-tertiary)' }}>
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
