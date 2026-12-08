import { useEffect, useState, useMemo } from 'react'
import type { ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import type { UseFormRegister } from 'react-hook-form'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { TopBar } from './layout/TopBar'
import { PageWrapper } from './layout/PageWrapper'
import { Input } from './ui/Input'
import { Button } from './ui/Button'
import { Toast } from './ui/Toast'
import { EditModal } from './ui/EditModal'
import { EmptyState } from './ui/EmptyState'
import { Card } from './ui/Card'
import { supabase } from '../lib/supabase'
import { deleteWithUndo } from '../lib/deleteWithUndo'
import { enqueueWrite } from '../lib/offlineQueue'
import { CHART_TOOLTIP_STYLE, today, formatDate, localDateStr } from '../lib/utils'
import { getLastUsed, setLastUsed } from '../lib/lastUsed'
import { useStore } from '../store/useStore'
import { playXPGain, playPR } from '../lib/sounds'
import { EditIcon, SearchIcon } from './ui/Icon'
import type { IconComponent } from './ui/Icon'
import { ErrorState } from './ui/ErrorState'
import { vsParLabel, vsParColor } from './gamelog/vsPar'
import { RatingHero, ratingSeries } from './gamelog/RatingBlocks'

const PAGE_SIZE = 10
const LOAD_MORE = 20

// ── Config types ──────────────────────────────────────────────────

export type GameResult = 'win' | 'loss' | 'draw'

/** A base row every game shares. Sports extend this via generics. */
export interface GameRowBase {
  id: string
  date: string
  win?: boolean
  result?: string
}

export interface GameSelectField {
  key: string
  label: string
  options: string[]
}

export interface GameTextField {
  key: string
  label: string
  placeholder?: string
  type?: 'text' | 'number'
  /** consecutive fields sharing a group render in one 3-column grid row */
  group?: string
}

/** Custom score pair (defaults to my_score / opp_score when hasScores is set) */
export interface GameScorePair {
  aKey: string
  bKey: string
  aLabel: string
  bLabel: string
  aPlaceholder: string
  bPlaceholder: string
  /** show "a—b" in the history row's right column (default true) */
  showInHistory?: boolean
}

const DEFAULT_PAIR: GameScorePair = {
  aKey: 'my_score', bKey: 'opp_score', aLabel: 'My Score', bLabel: 'Opp Score', aPlaceholder: '11', bPlaceholder: '9',
}

/** Rating column (e.g. chess ELO): hero number, trend chart, form + edit field */
export interface GameRatingField {
  key: string
  formLabel: string
  editLabel: string
  placeholder?: string
  heroLabel: string
  trendTitle: string
  tooltipLabel: string
}

/** Score-vs-par rounds (disc golf): no win/loss pick, result is score - par */
export interface VsParConfig {
  scoreKey: string
  parKey: string
  holesKey: string
  titleKey: string
  titleLabel: string
  titlePlaceholder: string
  holesLabel: string
  holesOptions: string[]
  defaultHoles: string
  defaultPar: (holes: number) => number
  parPlaceholder: string
  scorePlaceholder: string
  notesPlaceholder: string
  xp: (diff: number) => number
  toast: (diff: number) => string
}

/** One format of a multi-format sport; overrides are merged over the base config */
export interface GameVariant<Row extends GameRowBase> extends Partial<Pick<GameLogConfig<Row>,
  'scorePair' | 'textFields' | 'buildInsert' | 'xp' | 'toast' | 'historySub' | 'historyTag' | 'emptySub'>> {
  key: string
  label: string
}

export interface StatDef<Row> {
  label: string
  value: (rows: Row[]) => string | number
  color?: string | ((rows: Row[]) => string | undefined)
}

export interface GameToggleField {
  key: string
  label: string
  /** shown next to the label when on, e.g. "+25 XP" */
  hint?: string
}

export interface GameLogConfig<Row extends GameRowBase> {
  table: string
  title: string
  backTo: string
  Icon: IconComponent
  emptyTitle: string
  emptySub: string
  logButtonLabel: string      // e.g. "Log Game"
  /** win/loss or win/draw/loss */
  resultMode: 'winloss' | 'wdl' | 'vs-par'
  /** score inputs shown in log form + history (my_score / opp_score) */
  hasScores?: boolean
  scorePair?: GameScorePair
  /** required selects shown beside the result (outside "Add details"); last-used remembered */
  essentialSelects?: GameSelectField[]
  /** prefix for last-used keys (defaults to table) */
  lastUsedPrefix?: string
  ratingField?: GameRatingField
  vsPar?: VsParConfig
  variants?: { key: string; options: GameVariant<Row>[] }
  /** noun for copy: "game" (default) / "round" */
  noun?: string
  /** row fields matched by the history search box */
  searchFields?: string[]
  searchPlaceholder?: string
  historyLabel?: string
  statColumns?: number
  /** replaces the default W/L summary strip; return null to hide */
  summary?: (all: Row[], filtered: Row[]) => { left: ReactNode; right?: ReactNode } | null
  /** false hides the default monthly W/L chart */
  monthlyChart?: boolean
  renderChart?: (all: Row[], filtered: Row[]) => ReactNode
  /** icon for non-win rows (tinted by outcome) instead of the neutral circle */
  nonWinIcon?: IconComponent
  /** extra line under the outcome label in the history row */
  historyRight?: (row: Row) => ReactNode
  editTitle?: (row: Row) => string
  /** optional dropdown shown in the log form (e.g. game_type) */
  selectField?: GameSelectField
  /** extra optional text/number fields for the log form */
  textFields?: GameTextField[]
  /** optional boolean toggle in the log + edit form (e.g. break_and_run) */
  toggleField?: GameToggleField
  /** if set, a filter chip row over this row field (e.g. game_type) */
  filterField?: string
  /** XP reward computed for a submission — drives toast number */
  xp?: (win: boolean, result: GameResult, toggle: boolean) => number
  /** toast copy per outcome */
  toast?: (result: GameResult) => string
  /** extra stat cards beyond the default Wins / Win Rate / Streak */
  extraStats?: StatDef<Row>[]
  /** map form values → insert payload (excluding user_id / win / result / date / toggle) */
  buildInsert?: (data: Record<string, string>) => Record<string, unknown>
  /** map row → sub-line under the date in history (e.g. "vs John") */
  historySub?: (row: Row) => ReactNode
  /** map row → the select-field tag shown next to the date */
  historyTag?: (row: Row) => ReactNode
}

// ── Helpers ────────────────────────────────────────────────────────

const rec = (r: unknown) => r as Record<string, unknown>

function pairOf<Row extends GameRowBase>(cfg: GameLogConfig<Row>): GameScorePair | null {
  return cfg.scorePair ?? (cfg.hasScores ? DEFAULT_PAIR : null)
}

function outcomeOf(row: GameRowBase, mode: 'winloss' | 'wdl' | 'vs-par'): GameResult {
  if (mode === 'wdl') return (row.result as GameResult) ?? 'loss'
  return row.win ? 'win' : 'loss'
}

function outcomeColor(o: GameResult): string {
  if (o === 'win') return 'var(--green)'
  if (o === 'draw') return 'var(--warning)'
  return 'var(--red)'
}

function outcomeLabel(o: GameResult): string {
  if (o === 'win') return 'Win'
  if (o === 'draw') return 'Draw'
  return 'Loss'
}

// ── Shared form bits ────────────────────────────────────────────────

const selectStyle = { background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' } as const

function SelectInput({ field, reg }: { field: GameSelectField; reg: UseFormRegister<Record<string, string>> }) {
  return (
    <div className="flex flex-col gap-1 flex-1">
      <label className="text-base font-medium" style={{ color: 'var(--text-secondary)' }}>{field.label}</label>
      <select {...reg(field.key)} className="px-3 py-2.5 rounded-lg outline-none" style={selectStyle}>
        {field.options.map(o => <option key={o}>{o}</option>)}
      </select>
    </div>
  )
}

function ResultButtons({ options, value, onChange, pad, loud }: { options: GameResult[]; value: GameResult | null; onChange: (r: GameResult) => void; pad?: boolean; loud?: boolean }) {
  return (
    <div className="flex gap-2">
      {options.map(r => {
        const active = value === r
        return (
          <button
            key={r}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(r)}
            style={loud ? {
              flex: 1, textAlign: 'center', height: 56, borderRadius: 18, cursor: 'pointer', fontWeight: 700, fontSize: 17,
              background: r === 'draw' ? 'var(--border-default)' : outcomeColor(r),
              color: r === 'win' ? 'var(--surface-0)' : 'var(--color-ink)',
              border: 'none',
              outline: active ? '3px solid var(--text-primary)' : 'none', outlineOffset: 2,
              opacity: value && !active ? 0.55 : 1, transition: 'all 0.15s',
            } : {
              flex: 1, textAlign: 'center', height: pad ? 56 : 44, borderRadius: 28, cursor: 'pointer',
              background: active ? outcomeColor(r) : 'transparent',
              border: `1.5px solid ${active ? outcomeColor(r) : 'var(--text-primary)'}`,
              color: active ? 'var(--surface-0)' : 'var(--text-primary)',
              fontWeight: 700, fontSize: 15, transition: 'all 0.15s',
            }}
          >
            {outcomeLabel(r)}
          </button>
        )
      })}
    </div>
  )
}

function ToggleSwitch({ field, on, onToggle, showHint }: { field: GameToggleField; on: boolean; onToggle: () => void; showHint?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={field.label}
      onClick={onToggle}
      className="flex items-center gap-3"
      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
    >
      <div className="w-12 h-6 rounded-full transition-colors relative" style={{ background: on ? 'var(--warning)' : 'var(--border)' }}>
        <div className="absolute top-0.5 w-5 h-5 rounded-full transition-transform" style={{ background: 'var(--surface-1)', transform: on ? 'translateX(26px)' : 'translateX(2px)' }} />
      </div>
      <span className={showHint ? 'font-semibold' : 'font-medium'} style={{ color: on ? 'var(--warning)' : 'var(--text-muted)', fontSize: showHint ? 13 : undefined }}>
        {field.label}
        {showHint && on && field.hint && <span style={{ marginLeft: 6 }}>{field.hint}</span>}
      </span>
    </button>
  )
}

function EditNumber({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-1 flex-1">
      <label className="section-label">{label}</label>
      <input type="number" value={value} onChange={e => onChange(e.target.value)} className="px-3 py-2.5 rounded-xl outline-none w-full text-sm" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
    </div>
  )
}

// ── Log panel ───────────────────────────────────────────────────────

function LogPanel<Row extends GameRowBase>({ cfg, onLogged, variantKey }: { cfg: GameLogConfig<Row>; onLogged: () => void; variantKey?: string }) {
  const [open, setOpen]   = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [undo, setUndo]   = useState<(() => void) | null>(null)
  const [result, setResult] = useState<GameResult | null>(null)
  const [toggle, setToggle] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const refreshXP       = useStore(s => s.refreshXP)
  const refreshActivity = useStore(s => s.refreshActivity)

  const vp = cfg.vsPar
  const pair = pairOf(cfg)
  const luPrefix = cfg.lastUsedPrefix ?? cfg.table
  const disc = cfg.variants?.key

  // Optional fields collapse behind "Add details": the select (game type),
  // extra text fields (opponent, notes), rating and the toggle stay hidden until asked.
  const hasOptional = Boolean(cfg.selectField || cfg.textFields?.length || cfg.toggleField || cfg.ratingField)

  const buildDefaults = () => {
    const d: Record<string, string> = { date: today() }
    cfg.essentialSelects?.forEach(s => { d[s.key] = getLastUsed(`${luPrefix}-${s.key}`, s.options[0]) })
    if (cfg.selectField) d[cfg.selectField.key] = getLastUsed(`${luPrefix}-${cfg.selectField.key}`, cfg.selectField.options[0])
    if (pair) { d[pair.aKey] = ''; d[pair.bKey] = '' }
    if (cfg.ratingField) d[cfg.ratingField.key] = ''
    cfg.textFields?.forEach(f => { d[f.key] = '' })
    if (vp) {
      d[vp.titleKey] = ''; d[vp.holesKey] = vp.defaultHoles; d[vp.scoreKey] = ''; d.notes = ''
      d[vp.parKey] = String(vp.defaultPar(parseInt(vp.defaultHoles) || 18))
    }
    return d
  }

  const { register, handleSubmit, reset, watch, setValue, formState: { isSubmitting } } = useForm<Record<string, string>>({ defaultValues: buildDefaults() })

  const holesWatch = watch(vp?.holesKey ?? '__none')
  useEffect(() => {
    if (vp) setValue(vp.parKey, String(vp.defaultPar(parseInt(holesWatch) || 18)))
  }, [holesWatch]) // eslint-disable-line react-hooks/exhaustive-deps

  const resultOptions: GameResult[] = cfg.resultMode === 'wdl' ? ['win', 'draw', 'loss'] : ['win', 'loss']

  const onSubmit = async (data: Record<string, string>) => {
    if (!vp && !result) return
    const { data: { user } } = navigator.onLine ? await supabase.auth.getUser() : { data: { user: (await supabase.auth.getSession()).data.session?.user ?? null } }
    if (!user) return
    const payload: Record<string, unknown> = { user_id: user.id, date: data.date }
    let xp: number
    let message: string
    let good: boolean

    if (vp) {
      const holes = parseInt(data[vp.holesKey]) || 18
      const score = parseInt(data[vp.scoreKey])
      const par   = parseInt(data[vp.parKey]) || vp.defaultPar(holes)
      const diff  = score - par
      payload[vp.titleKey] = data[vp.titleKey]
      payload[vp.holesKey] = holes
      payload[vp.scoreKey] = score
      payload[vp.parKey]   = par
      payload.notes = data.notes || null
      xp = vp.xp(diff); message = vp.toast(diff); good = diff < 0
    } else {
      const res = result as GameResult
      const isWin = res === 'win'
      if (cfg.resultMode === 'wdl') payload.result = res
      else payload.win = isWin
      cfg.essentialSelects?.forEach(s => { payload[s.key] = data[s.key] })
      if (cfg.selectField) payload[cfg.selectField.key] = data[cfg.selectField.key]
      if (pair) {
        payload[pair.aKey] = data[pair.aKey] ? parseInt(data[pair.aKey]) : null
        payload[pair.bKey] = data[pair.bKey] ? parseInt(data[pair.bKey]) : null
      }
      if (cfg.ratingField) payload[cfg.ratingField.key] = data[cfg.ratingField.key] ? parseInt(data[cfg.ratingField.key]) : null
      if (cfg.toggleField) payload[cfg.toggleField.key] = toggle
      if (cfg.buildInsert) Object.assign(payload, cfg.buildInsert(data))
      xp = cfg.xp?.(isWin, res, toggle) ?? 0; message = cfg.toast?.(res) ?? ''; good = isWin
    }
    if (disc && variantKey) payload[disc] = variantKey

    if (!navigator.onLine) {
      enqueueWrite(cfg.table, payload)
      setToast('Saved offline - will sync when online')
      return
    }
    const { data: inserted, error } = await supabase.from(cfg.table).insert(payload).select('id').single()
    if (error || !inserted) { setToast('Failed to save — try again'); return }
    cfg.essentialSelects?.forEach(s => setLastUsed(`${luPrefix}-${s.key}`, data[s.key]))
    if (cfg.selectField) setLastUsed(`${luPrefix}-${cfg.selectField.key}`, data[cfg.selectField.key])
    if (good) playPR(); else playXPGain()
    const insertedId = inserted.id
    setUndo(() => async () => {
      await supabase.from(cfg.table).delete().eq('id', insertedId)
      await refreshXP(); refreshActivity(); onLogged()
    })
    setToast(`+${xp} XP · ${message}`)
    await refreshXP(); refreshActivity()
    reset(buildDefaults())
    setResult(null)
    setToggle(false)
    setShowDetails(false)
    setOpen(false)
    onLogged()
  }

  const textFieldNodes: ReactNode[] = []
  const fields = cfg.textFields ?? []
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i]
    if (f.group) {
      const run = [f]
      while (fields[i + 1]?.group === f.group) run.push(fields[++i])
      textFieldNodes.push(
        <div key={`g-${f.key}`} className="grid grid-cols-3 gap-2">
          {run.map(g => <Input key={g.key} label={g.label} type={g.type ?? 'text'} placeholder={g.placeholder} {...register(g.key)} />)}
        </div>
      )
    } else {
      textFieldNodes.push(<Input key={f.key} label={f.label} type={f.type ?? 'text'} placeholder={f.placeholder} {...register(f.key)} />)
    }
  }

  return (
    <div className="mb-5">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-center gap-2 rounded-full font-bold transition-all"
        style={{ minHeight: 48, background: open ? 'transparent' : 'var(--accent)', color: open ? 'var(--text-primary)' : 'var(--surface-0)', border: `1.5px solid ${open ? 'var(--text-primary)' : 'var(--accent)'}`, fontSize: 15 }}
      >
        {open ? 'Cancel' : cfg.logButtonLabel}
      </button>
      {open && (
        <div className="mt-3 p-4 pop-in" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18 }}>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            {vp ? (
              <>
                <Input label="Date" type="date" {...register('date', { required: true })} />
                <Input label={vp.titleLabel} type="text" placeholder={vp.titlePlaceholder} {...register(vp.titleKey, { required: true })} />
                <div className="flex gap-3">
                  <div className="flex flex-col gap-1 flex-1">
                    <label className="section-label">{vp.holesLabel}</label>
                    <select {...register(vp.holesKey)} className="px-3 py-2.5 rounded-lg outline-none" style={selectStyle}>
                      {vp.holesOptions.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <Input label="Par" type="number" placeholder={vp.parPlaceholder} className="flex-1" {...register(vp.parKey)} />
                  <Input label="Score" type="number" placeholder={vp.scorePlaceholder} className="flex-1" {...register(vp.scoreKey, { required: true })} />
                </div>
                <Input label="Notes (optional)" type="text" placeholder={vp.notesPlaceholder} {...register('notes')} />
              </>
            ) : (
              <>
                {/* Required result — essentials first */}
                <div className="flex flex-col gap-2">
                  <label className="section-label font-mono">Log a {cfg.noun ?? 'game'}</label>
                  <ResultButtons options={resultOptions} value={result} onChange={setResult} pad loud={cfg.resultMode === 'wdl'} />
                </div>

                {cfg.essentialSelects && cfg.essentialSelects.length > 0 && (
                  <div className="flex gap-3">
                    {cfg.essentialSelects.map(s => (
                      <div key={s.key} className="flex flex-col gap-1 flex-1">
                        <label className="section-label">{s.label}</label>
                        <select {...register(s.key)} className="px-3 py-2.5 rounded-lg outline-none" style={selectStyle}>
                          {s.options.map(o => <option key={o}>{o}</option>)}
                        </select>
                      </div>
                    ))}
                  </div>
                )}

                {pair && (
                  <div className="flex gap-3">
                    <Input label={pair.aLabel} type="number" placeholder={pair.aPlaceholder} className="flex-1" {...register(pair.aKey)} />
                    <Input label={pair.bLabel} type="number" placeholder={pair.bPlaceholder} className="flex-1" {...register(pair.bKey)} />
                  </div>
                )}

                {hasOptional && (
                  <button
                    type="button"
                    onClick={() => setShowDetails(v => !v)}
                    style={{ alignSelf: 'flex-start', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', fontSize: 13, fontWeight: 700, padding: 0, minHeight: 44, textDecoration: 'underline' }}
                  >
                    {showDetails ? 'Hide details' : 'Add details...'}
                  </button>
                )}

                {showDetails && (
                  <>
                    <Input label="Date" type="date" {...register('date', { required: true })} />

                    {cfg.selectField && (
                      <div className="flex flex-col gap-1">
                        <SelectInput field={cfg.selectField} reg={register} />
                      </div>
                    )}

                    {cfg.ratingField && (
                      <Input label={cfg.ratingField.formLabel} type="number" placeholder={cfg.ratingField.placeholder} {...register(cfg.ratingField.key)} />
                    )}

                    {textFieldNodes}

                    {cfg.toggleField && <ToggleSwitch field={cfg.toggleField} on={toggle} onToggle={() => setToggle(t => !t)} showHint />}
                  </>
                )}
              </>
            )}

            <Button type="submit" fullWidth loading={isSubmitting} disabled={isSubmitting || (!vp && !result)}>
              {isSubmitting ? 'Logging...' : cfg.logButtonLabel}
            </Button>
          </form>
        </div>
      )}
      {toast && (
        <Toast
          message={toast}
          onUndo={undo ?? undefined}
          onDone={() => { setToast(null); setUndo(null) }}
        />
      )}
    </div>
  )
}

// ── Edit modal ──────────────────────────────────────────────────────

function EditGameModal<Row extends GameRowBase>({ cfg, row, onClose, onSaved }: {
  cfg: GameLogConfig<Row>; row: Row; onClose: () => void; onSaved: () => void
}) {
  const vp = cfg.vsPar
  const pair = pairOf(cfg)
  const r = rec(row)
  const [result,   setResult]   = useState<GameResult>(outcomeOf(row, cfg.resultMode))
  const [scoreA,   setScoreA]   = useState(String(pair ? r[pair.aKey] ?? '' : ''))
  const [scoreB,   setScoreB]   = useState(String(pair ? r[pair.bKey] ?? '' : ''))
  const [rating,   setRating]   = useState(String(cfg.ratingField ? r[cfg.ratingField.key] ?? '' : ''))
  const [vsScore,  setVsScore]  = useState(String(vp ? r[vp.scoreKey] ?? '' : ''))
  const [toggle,   setToggle]   = useState<boolean>(cfg.toggleField ? Boolean(r[cfg.toggleField.key]) : false)
  const [saving,   setSaving]   = useState(false)

  const resultOptions: GameResult[] = cfg.resultMode === 'wdl' ? ['win', 'draw', 'loss'] : ['win', 'loss']

  async function save() {
    setSaving(true)
    const patch: Record<string, unknown> = {}
    if (vp) {
      patch[vp.scoreKey] = parseInt(vsScore) || r[vp.scoreKey]
    } else {
      if (cfg.resultMode === 'wdl') patch.result = result
      else patch.win = result === 'win'
      if (pair) {
        patch[pair.aKey] = scoreA ? parseInt(scoreA) : null
        patch[pair.bKey] = scoreB ? parseInt(scoreB) : null
      }
      if (cfg.ratingField) patch[cfg.ratingField.key] = rating ? parseInt(rating) : null
      if (cfg.toggleField) patch[cfg.toggleField.key] = toggle
    }
    const { error } = await supabase.from(cfg.table).update(patch).eq('id', row.id)
    setSaving(false)
    if (!error) { onSaved(); onClose() }
  }
  async function del() {
    const ok = await deleteWithUndo(cfg.table, row.id, onSaved)
    if (ok) { onSaved(); onClose() }
  }

  const title = cfg.editTitle?.(row)
    ?? (vp ? `${String(r[vp.titleKey])} — ${formatDate(row.date)}` : `Edit — ${formatDate(row.date)}`)

  return (
    <EditModal title={title} onClose={onClose} onDelete={del} onSave={save} saving={saving}>
      <div className="flex flex-col gap-4">
        {vp ? (
          <EditNumber label="Score" value={vsScore} onChange={setVsScore} />
        ) : (
          <>
            {pair && (
              <div className="flex gap-3">
                <EditNumber label={pair.aLabel} value={scoreA} onChange={setScoreA} />
                <EditNumber label={pair.bLabel} value={scoreB} onChange={setScoreB} />
              </div>
            )}
            <div className="flex flex-col gap-2">
              {!cfg.ratingField && <label className="section-label">Result</label>}
              <ResultButtons options={resultOptions} value={result} onChange={setResult} />
            </div>
            {cfg.ratingField && (
              <div className="flex flex-col gap-1">
                <EditNumber label={cfg.ratingField.editLabel} value={rating} onChange={setRating} />
              </div>
            )}
            {cfg.toggleField && <ToggleSwitch field={cfg.toggleField} on={toggle} onToggle={() => setToggle(t => !t)} />}
          </>
        )}
      </div>
    </EditModal>
  )
}

// ── Monthly chart ───────────────────────────────────────────────────

function MonthlyChart<Row extends GameRowBase>({ cfg, rows }: { cfg: GameLogConfig<Row>; rows: Row[] }) {
  const monthMap: Record<string, { wins: number; losses: number }> = {}
  rows.forEach(g => {
    const k = g.date.slice(0, 7)
    if (!monthMap[k]) monthMap[k] = { wins: 0, losses: 0 }
    if (outcomeOf(g, cfg.resultMode) === 'win') monthMap[k].wins++; else monthMap[k].losses++
  })
  const data = Object.entries(monthMap)
    .sort(([a], [b]) => a.localeCompare(b)).slice(-6)
    .map(([month, d]) => ({ month: month.slice(5), ...d }))

  if (data.length < 2) {
    return (
      <Card className="mb-4">
        <p className="font-bold mb-2" style={{ fontSize: 15, color: 'var(--text-primary)' }}>Monthly Record</p>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', padding: '12px 0' }}>
          Monthly chart unlocks after your second month of games.
        </p>
      </Card>
    )
  }

  return (
    <Card className="mb-4">
      <p className="font-bold mb-3" style={{ fontSize: 15, color: 'var(--text-primary)' }}>Monthly Record</p>
      <ResponsiveContainer width="100%" height={140}>
        <BarChart accessibilityLayer data={data} barGap={4}>
          <CartesianGrid strokeDasharray="3 6" stroke="var(--border-subtle)" vertical={false} />
          <XAxis dataKey="month" tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} width={20} />
          <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: 'var(--border-subtle)' }} />
          <Bar dataKey="wins"   name="Wins"   fill="var(--green)" fillOpacity={0.85} radius={[4, 4, 0, 0]} />
          <Bar dataKey="losses" name="Losses" fill="var(--red)"   fillOpacity={0.7}  radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </Card>
  )
}

// ── Main page ───────────────────────────────────────────────────────

const RANGES = [
  { key: '30d',  label: '30d',  days: 30 },
  { key: '90d',  label: '90d',  days: 90 },
  { key: 'year', label: 'Year', days: 365 },
  { key: 'all',  label: 'All',  days: 0 },
] as const
type RangeKey = typeof RANGES[number]['key']

export function GameLogPage<Row extends GameRowBase>({ cfg: baseCfg }: { cfg: GameLogConfig<Row> }) {
  const [allRows, setAllRows] = useState<Row[]>([])
  const [editing, setEditing] = useState<Row | null>(null)
  const [filter,  setFilter]  = useState<string>('All')
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [loadError, setLoadError] = useState(false)
  const [search,  setSearch]  = useState('')
  const [range,   setRange]   = useState<RangeKey>('all')
  const [variantKey, setVariantKey] = useState<string | undefined>(baseCfg.variants?.options[0]?.key)

  const variantCfg = (key: string | undefined): GameLogConfig<Row> => {
    const v = baseCfg.variants?.options.find(o => o.key === key)
    if (!v) return baseCfg
    const { key: _k, label: _l, ...overrides } = v
    return { ...baseCfg, ...overrides }
  }
  const cfg = useMemo(() => variantCfg(variantKey), [baseCfg, variantKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const disc = baseCfg.variants?.key
  const noun = cfg.noun ?? 'game'
  const vp = cfg.vsPar

  async function load() {
    setLoadError(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data, error } = await supabase.from(cfg.table).select('*').eq('user_id', user.id).order('date', { ascending: false })
    if (error) { setLoadError(true); return }
    setAllRows((data as Row[]) ?? [])
  }
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(
    () => (disc ? allRows.filter(r => rec(r)[disc] === variantKey) : allRows),
    [allRows, disc, variantKey],
  )

  const filterKey = cfg.filterField
  const filterOptions = useMemo(() => {
    if (!filterKey) return []
    const vals = [...new Set(rows.map(r => rec(r)[filterKey] as string).filter(Boolean))]
    return vals.length > 1 ? ['All', ...vals] : []
  }, [rows, filterKey])

  // Search matches opponent / notes / any select-field value; date chips window
  // by recency. Both apply before the load-more slice.
  const rangeCutoff = useMemo(() => {
    const days = RANGES.find(r => r.key === range)?.days ?? 0
    if (!days) return ''
    const d = new Date(); d.setDate(d.getDate() - days)
    return localDateStr(d)
  }, [range])

  const searchKeys = cfg.searchFields ?? ['opponent', 'notes', filterKey, cfg.selectField?.key]

  const filtered = useMemo(() => {
    let out = rows
    if (filterKey && filter !== 'All') out = out.filter(r => rec(r)[filterKey] === filter)
    if (rangeCutoff) out = out.filter(r => r.date >= rangeCutoff)
    const q = search.trim().toLowerCase()
    if (q) {
      out = out.filter(r => searchKeys
        .filter(Boolean)
        .some(k => String(rec(r)[k as string] ?? '').toLowerCase().includes(q)))
    }
    return out
  }, [rows, filterKey, filter, rangeCutoff, search, cfg.selectField, cfg.searchFields]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setVisible(PAGE_SIZE) }, [filter, search, range, variantKey])

  const wins    = filtered.filter(g => outcomeOf(g, cfg.resultMode) === 'win').length
  const losses  = filtered.filter(g => outcomeOf(g, cfg.resultMode) === 'loss').length
  const winRate = filtered.length ? Math.round((wins / filtered.length) * 100) : 0
  const streak  = (() => { let s = 0; for (const g of filtered) { if (outcomeOf(g, cfg.resultMode) === 'win') s++; else break } return s })()

  const statCards: StatDef<Row>[] = cfg.extraStats ?? [
    { label: 'Wins',     value: () => wins },
    { label: 'Win Rate', value: () => filtered.length ? `${winRate}%` : '—' },
    { label: 'Streak',   value: () => streak || '—' },
  ]
  const statCols = cfg.statColumns ?? (statCards.length === 4 ? 2 : 3)
  const compactStats = statCols >= 4

  const shown = filtered.slice(0, visible)
  const pair = pairOf(cfg)
  const summary = cfg.summary ? cfg.summary(rows, filtered) : null
  const series = cfg.ratingField ? ratingSeries(rows as unknown as Record<string, unknown>[], cfg.ratingField.key) : []

  return (
    <>
      <TopBar title={cfg.title} back backTo={cfg.backTo} />
      <PageWrapper>

        {baseCfg.variants && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            {baseCfg.variants.options.map(v => (
              <button
                key={v.key}
                type="button"
                aria-pressed={variantKey === v.key}
                onClick={() => setVariantKey(v.key)}
                style={{
                  flex: 1, minHeight: 44, borderRadius: 22, fontWeight: 700, fontSize: 14,
                  background: variantKey === v.key ? 'var(--accent)' : 'transparent',
                  color: variantKey === v.key ? 'var(--surface-0)' : 'var(--text-primary)',
                  border: `1.5px solid ${variantKey === v.key ? 'var(--accent)' : 'var(--border-default)'}`,
                  cursor: 'pointer', transition: 'all 0.15s',
                }}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}

        {cfg.ratingField && <RatingHero series={series} heroLabel={cfg.ratingField.heroLabel} />}

        {filterOptions.length > 0 && (
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4, marginBottom: 12, scrollbarWidth: 'none' }}>
            {filterOptions.map(f => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className="px-3.5 rounded-full text-xs font-bold"
                style={{
                  flexShrink: 0, minHeight: 44,
                  background: filter === f ? 'var(--accent)' : 'transparent',
                  color: filter === f ? 'var(--surface-0)' : 'var(--text-primary)',
                  border: `1.5px solid ${filter === f ? 'var(--accent)' : 'var(--border-default)'}`,
                }}
              >
                {f}
              </button>
            ))}
          </div>
        )}

        {/* Stats */}
        <div className="grid gap-x-3 gap-y-3 mb-3 p-4" style={{ gridTemplateColumns: `repeat(${statCols}, 1fr)`, background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18 }}>
          {statCards.map(s => (
            <div key={s.label} className="card-animate" style={{ minWidth: 0 }}>
              <p className="section-label font-mono" style={{ marginBottom: 4 }}>{s.label}</p>
              <p className="font-mono" style={{ fontSize: compactStats ? 22 : 30, fontWeight: 700, letterSpacing: '-0.02em', color: (typeof s.color === 'function' ? s.color(filtered) : s.color) ?? 'var(--text-primary)', lineHeight: 1.05 }}>{s.value(filtered)}</p>
            </div>
          ))}
        </div>

        {/* Summary strip */}
        {cfg.summary ? (
          summary && (
            <div className="rounded-xl px-4 py-3 mb-4 flex items-center justify-between" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18 }}>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{summary.left}</span>
              {summary.right}
            </div>
          )
        ) : (
          !vp && filtered.length > 0 && (
            <div className="rounded-xl px-4 py-3 mb-4 flex items-center justify-between" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18 }}>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{filtered.length} {noun}s{filterKey && filter !== 'All' ? ` (${filter})` : ''}</span>
              <div className="flex items-center gap-4">
                <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--green)' }}>{wins}W</span>
                <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--red)' }}>{losses}L</span>
              </div>
            </div>
          )
        )}

        <div className="xl:grid xl:items-start xl:gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="xl:col-start-2 xl:row-start-1 xl:sticky xl:top-6 min-w-0">
        <LogPanel key={variantKey ?? 'single'} cfg={cfg} onLogged={load} variantKey={variantKey} />
        </div>
        <div className="xl:col-start-1 xl:row-start-1 min-w-0">

        {cfg.renderChart?.(rows, filtered)}
        {cfg.monthlyChart !== false && !vp && filtered.length > 0 && <MonthlyChart cfg={cfg} rows={filtered} />}

        {/* Search + date range — only once there's a meaningful history */}
        {rows.length > 5 && (
          <div className="mb-3">
            <div style={{ position: 'relative', marginBottom: 8 }}>
              <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
                <SearchIcon size={14} color="var(--text-muted)" />
              </span>
              <input
                type="search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={cfg.searchPlaceholder ?? 'Search opponent, notes...'}
                aria-label="Search history"
                style={{ width: '100%', padding: '9px 12px 9px 34px', borderRadius: 10, fontSize: 13, background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)', outline: 'none' }}
              />
            </div>
            <div className="flex gap-2">
              {RANGES.map(r => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setRange(r.key)}
                  className="px-3.5 rounded-full text-xs font-bold"
                  style={{
                    minHeight: 44,
                    background: range === r.key ? 'var(--accent)' : 'transparent',
                    color: range === r.key ? 'var(--surface-0)' : 'var(--text-primary)',
                    border: `1.5px solid ${range === r.key ? 'var(--accent)' : 'var(--border-default)'}`,
                    cursor: 'pointer',
                  }}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* History */}
        {filtered.length > 0 && <p className="section-label mb-3">{cfg.historyLabel ?? 'History'}</p>}
        <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, overflow: 'hidden', marginBottom: 8 }}>
        {shown.map(row => {
          if (vp) {
            const rr = rec(row)
            const score = rr[vp.scoreKey] as number
            const par = rr[vp.parKey] as number
            const diff = score - par
            return (
              <div key={row.id} className="flex items-center justify-between card-animate" style={{ minHeight: 56, padding: '6px 16px', borderBottom: '1px solid var(--border-default)' }}>
                <div className="flex items-center gap-3">
                  <div style={{
                    width: 36, height: 36, borderRadius: 10, flexShrink: 0,
                    background: diff <= 0 ? 'color-mix(in srgb, var(--green) 15%, transparent)' : 'var(--input-bg)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <cfg.Icon size={18} color={diff <= 0 ? 'var(--green)' : 'var(--text-muted)'} />
                  </div>
                  <div>
                    <p style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600 }}>{String(rr[vp.titleKey])}</p>
                    <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{formatDate(row.date)} · {String(rr[vp.holesKey])}H</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ fontSize: 18, fontWeight: 700, color: vsParColor(diff), lineHeight: 1 }}>{vsParLabel(diff)}</p>
                    <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{score} / {par}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Edit ${noun}`}
                    onClick={() => setEditing(row)}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 8, background: 'transparent', border: 'none', cursor: 'pointer' }}
                  >
                    <EditIcon size={13} color="var(--text-muted)" />
                  </button>
                </div>
              </div>
            )
          }
          const o = outcomeOf(row, cfg.resultMode)
          const tag = cfg.historyTag?.(row)
          const sub = cfg.historySub?.(row)
          const rr = rec(row)
          const scoreA = pair ? rr[pair.aKey] as number | null | undefined : undefined
          const scoreB = pair ? rr[pair.bKey] as number | null | undefined : undefined
          return (
            <div key={row.id} className="flex items-center justify-between card-animate" style={{ minHeight: 56, padding: '6px 16px', borderBottom: '1px solid var(--border-default)' }}>
              <div className="flex items-center gap-3">
                <div style={{
                  width: 30, height: 30, borderRadius: 15, flexShrink: 0,
                  background: outcomeColor(o), color: o === 'win' ? 'var(--surface-0)' : 'var(--text-primary)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 13,
                }}>
                  {o === 'win' ? 'W' : o === 'draw' ? 'D' : 'L'}
                </div>
                <div>
                  <p style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600 }}>
                    {formatDate(row.date)}
                    {tag && <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--text-muted)' }}>{tag}</span>}
                  </p>
                  {sub && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{sub}</div>}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div style={{ textAlign: 'right' }}>
                  {pair && pair.showInHistory !== false && scoreA != null && scoreB != null && (
                    <p style={{ fontSize: 16, fontWeight: 700, color: outcomeColor(o) }}>{scoreA}—{scoreB}</p>
                  )}
                  <p style={{ fontSize: 11, fontWeight: 600, color: outcomeColor(o) }}>{outcomeLabel(o)}</p>
                  {cfg.historyRight?.(row)}
                </div>
                <button
                  type="button"
                  aria-label={`Edit ${noun}`}
                  onClick={() => setEditing(row)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 8, background: 'transparent', border: 'none', cursor: 'pointer' }}
                >
                  <EditIcon size={13} color="var(--text-muted)" />
                </button>
              </div>
            </div>
          )
        })}
        </div>

        {filtered.length > visible && (
          <button
            type="button"
            onClick={() => setVisible(v => v + LOAD_MORE)}
            className="w-full rounded-full font-bold mt-1"
            style={{ minHeight: 48, background: 'transparent', color: 'var(--text-primary)', border: '1.5px solid var(--border-default)', fontSize: 14 }}
          >
            Show more ({filtered.length - visible} left)
          </button>
        )}

        {loadError && allRows.length === 0 && (
          <ErrorState
            icon={<cfg.Icon size={56} color="var(--text-muted)" />}
            title={`Could not load ${noun}s`}
            sub="Check your connection and try again."
            onRetry={load}
          />
        )}

        {!loadError && rows.length === 0 && (
          <EmptyState
            icon={<cfg.Icon size={56} color="var(--text-muted)" />}
            title={cfg.emptyTitle}
            sub={cfg.emptySub}
          />
        )}

        {!loadError && rows.length > 0 && filtered.length === 0 && (
          <p className="text-center py-8" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            No {noun}s match your search.
          </p>
        )}

        </div>
        </div>

        {editing && <EditGameModal cfg={variantCfg(disc ? String(rec(editing)[disc]) : undefined)} row={editing} onClose={() => setEditing(null)} onSaved={load} />}
      </PageWrapper>
    </>
  )
}
