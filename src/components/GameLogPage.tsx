import { useEffect, useState, useMemo, useId } from 'react'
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
import { RatingHero, RatingCard, ratingSeries } from './gamelog/RatingBlocks'
import { isMissingColumn } from './gamelog/rowTypes'
import { DesktopLogHeader } from './logs/desktopLog'
import type { DesktopStat } from './logs/desktopLog'
import { LedgerCard, MONO_LABEL } from './stats-pages/ledger'
import { BigStat, LedgerRow } from './sports/ledgerKit'
import { useIsDesktop } from '../hooks/useMediaQuery'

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
  /** sport tone for desktop row tiles and charts (defaults to --green) */
  tone?: string
  /** log form is always on screen: no "Log Game" toggle on phones (desktop always shows the Add card) */
  alwaysOpen?: boolean
  /** required chips (e.g. Singles/Doubles) shown under the result buttons; last-used remembered */
  essentialChips?: GameSelectField
  /** essential text/number inputs shown beside the score (partner, opponent ELO); values reach buildInsert */
  essentialText?: GameTextField[]
  /** columns that may not exist until a migration runs; a failed insert retries without them */
  optionalColumns?: string[]
  /** label of the submit button (defaults to logButtonLabel) */
  saveLabel?: string
  saveLabelDesktop?: string
  /** mono subline under the desktop title (e.g. "14-9 RECORD") */
  heroSub?: (all: Row[], filtered: Row[]) => string
  /** desktop header stat cards (default: extraStats, or Record / Win % / Streak / Games) */
  desktopStats?: (all: Row[], filtered: Row[]) => DesktopStat[]
  /** desktop-only chart cards rendered above the history (instead of renderChart) */
  desktopChart?: (all: Row[], filtered: Row[]) => ReactNode
  /** desktop row title (default "Win 11-7") */
  rowTitle?: (row: Row, outcome: string, score: string | null) => ReactNode
  /** right-hand value of a history row, replacing the +XP tag (e.g. rating delta) */
  rowRight?: (row: Row, all: Row[]) => ReactNode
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
  const id = useId()
  return (
    <div className="flex flex-col gap-1 flex-1">
      <label htmlFor={id} className="text-base font-medium" style={{ color: 'var(--text-secondary)' }}>{field.label}</label>
      <select id={id} {...reg(field.key)} className="px-3 py-2.5 rounded-lg outline-none" style={selectStyle}>
        {field.options.map(o => <option key={o}>{o}</option>)}
      </select>
    </div>
  )
}

function ResultButtons({ options, value, onChange, pad, loud, ink }: { options: GameResult[]; value: GameResult | null; onChange: (r: GameResult) => void; pad?: boolean; loud?: boolean; ink?: boolean }) {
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
            } : ink ? {
              flex: 1, textAlign: 'center', height: 46, borderRadius: 23, cursor: 'pointer', fontWeight: 700, fontSize: 15, transition: 'all 0.15s',
              background: active ? 'var(--text-primary)' : 'transparent',
              color: active ? 'var(--surface-0)' : 'var(--text-primary)',
              border: `1.5px solid ${active ? 'var(--text-primary)' : 'var(--border-default)'}`,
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
  const id = useId()
  return (
    <div className="flex flex-col gap-1 flex-1">
      <label htmlFor={id} className="section-label">{label}</label>
      <input id={id} type="number" value={value} onChange={e => onChange(e.target.value)} className="px-3 py-2.5 rounded-xl outline-none w-full text-sm" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
    </div>
  )
}

// ── Log panel ───────────────────────────────────────────────────────

function Chips({ field, value, onChange }: { field: GameSelectField; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex gap-1.5 flex-wrap" role="group" aria-label={field.label}>
      {field.options.map(o => {
        const active = value === o
        return (
          <button
            key={o}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o)}
            style={{ minHeight: 44, background: 'transparent', border: 0, padding: 0, display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}
          >
            <span style={{
              display: 'inline-flex', alignItems: 'center', height: 36, padding: '0 14px', borderRadius: 18, fontSize: 13, fontWeight: 700,
              background: active ? 'var(--text-primary)' : 'transparent',
              color: active ? 'var(--surface-0)' : 'var(--text-primary)',
              border: `1.5px solid ${active ? 'var(--text-primary)' : 'var(--border-default)'}`,
            }}>{o}</span>
          </button>
        )
      })}
    </div>
  )
}

function LogPanel<Row extends GameRowBase>({ cfg, onLogged, variantKey, isDesktop, variantSwitch }: {
  cfg: GameLogConfig<Row>; onLogged: () => void; variantKey?: string; isDesktop: boolean; variantSwitch?: ReactNode
}) {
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
  const forceOpen = Boolean(cfg.alwaysOpen) || isDesktop
  const isOpen = forceOpen || open
  const submitLabel = (isDesktop ? cfg.saveLabelDesktop : undefined) ?? cfg.saveLabel ?? cfg.logButtonLabel
  const chips = cfg.essentialChips
  const resultOutside = Boolean(cfg.alwaysOpen) && !isDesktop && cfg.resultMode === 'wdl'

  // Optional fields collapse behind "Add details": the select (game type),
  // extra text fields (opponent, notes), rating and the toggle stay hidden until asked.
  const hasOptional = Boolean(cfg.selectField || cfg.textFields?.length || cfg.toggleField || cfg.ratingField || vp)

  const buildDefaults = () => {
    const d: Record<string, string> = { date: today() }
    cfg.essentialSelects?.forEach(s => { d[s.key] = getLastUsed(`${luPrefix}-${s.key}`, s.options[0]) })
    if (chips) d[chips.key] = getLastUsed(`${luPrefix}-${chips.key}`, chips.options[0])
    if (cfg.selectField) d[cfg.selectField.key] = getLastUsed(`${luPrefix}-${cfg.selectField.key}`, cfg.selectField.options[0])
    if (pair) { d[pair.aKey] = ''; d[pair.bKey] = '' }
    if (cfg.ratingField) d[cfg.ratingField.key] = ''
    cfg.textFields?.forEach(f => { d[f.key] = '' })
    cfg.essentialText?.forEach(f => { d[f.key] = '' })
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

  const liveScore = parseInt(watch(vp?.scoreKey ?? '__none') ?? '')
  const livePar   = parseInt(watch(vp?.parKey ?? '__none') ?? '')
  const liveDiff  = Number.isFinite(liveScore) && Number.isFinite(livePar) ? liveScore - livePar : null
  const chipValue = chips ? watch(chips.key) : ''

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
      if (chips) payload[chips.key] = data[chips.key]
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
    cfg.optionalColumns?.forEach(c => { if (payload[c] == null) delete payload[c] })

    if (!navigator.onLine) {
      enqueueWrite(cfg.table, payload)
      setToast('Saved offline - will sync when online')
      return
    }
    const insertRow = (pl: Record<string, unknown>) => supabase.from(cfg.table).insert(pl).select('id').single()
    let { data: inserted, error } = await insertRow(payload)
    if (error && cfg.optionalColumns?.some(c => c in payload) && isMissingColumn(error)) {
      const slim = { ...payload }
      cfg.optionalColumns.forEach(c => { delete slim[c] })
      ;({ data: inserted, error } = await insertRow(slim))
    }
    if (error || !inserted) { setToast('Failed to save — try again'); return }
    cfg.essentialSelects?.forEach(s => setLastUsed(`${luPrefix}-${s.key}`, data[s.key]))
    if (chips) setLastUsed(`${luPrefix}-${chips.key}`, data[chips.key])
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

  const detailsLink = hasOptional ? (
    <button
      type="button"
      onClick={() => setShowDetails(v => !v)}
      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', fontSize: 13, fontWeight: 700, padding: 0, minHeight: 44, textDecoration: 'underline', alignSelf: 'flex-start' }}
    >
      {showDetails ? 'Hide details' : 'Add details...'}
    </button>
  ) : null

  const versusPill = vp && liveDiff !== null && (
    <div className="flex items-center justify-between">
      <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Versus par</span>
      <span className="font-mono" style={{
        display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 10px', borderRadius: 13, fontSize: 12, fontWeight: 700,
        background: vsParColor(liveDiff), color: liveDiff === 0 ? 'var(--color-ink)' : 'var(--surface-0)',
      }}>{vsParLabel(liveDiff)}</span>
    </div>
  )

  return (
    <div className="mb-5">
      {!forceOpen && (
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center justify-center gap-2 rounded-full font-bold transition-all"
          style={{ minHeight: 48, background: open ? 'transparent' : 'var(--accent)', color: open ? 'var(--text-primary)' : 'var(--surface-0)', border: `1.5px solid ${open ? 'var(--text-primary)' : 'var(--accent)'}`, fontSize: 15 }}
        >
          {open ? 'Cancel' : cfg.logButtonLabel}
        </button>
      )}
      {isOpen && (
        <>
          {resultOutside && (
            <div style={{ marginBottom: 12 }}>
              <ResultButtons options={resultOptions} value={result} onChange={setResult} pad loud />
            </div>
          )}
          <div className={forceOpen ? undefined : 'mt-3 pop-in'} style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: isDesktop ? 20 : 16 }}>
            {isDesktop && <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)', letterSpacing: '0.12em', marginBottom: 10 }}>Add</div>}
            {variantSwitch}
            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
              {vp ? (
                <>
                  <div className="flex gap-3">
                    <Input label={vp.titleLabel} type="text" placeholder={vp.titlePlaceholder} className="flex-[2]" {...register(vp.titleKey, { required: true })} />
                    <div className="flex flex-col gap-1 flex-1">
                      <label className="section-label">{vp.holesLabel}</label>
                      <select {...register(vp.holesKey)} className="px-3 py-2.5 rounded-lg outline-none" style={selectStyle}>
                        {vp.holesOptions.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <Input label="Score" type="number" placeholder={vp.scorePlaceholder} className="flex-1" {...register(vp.scoreKey, { required: true })} />
                    <Input label="Par" type="number" placeholder={vp.parPlaceholder} className="flex-1" {...register(vp.parKey)} />
                  </div>
                  {versusPill}
                  {detailsLink}
                  {showDetails && (
                    <>
                      <Input label="Date" type="date" {...register('date', { required: true })} />
                      <Input label="Notes (optional)" type="text" placeholder={vp.notesPlaceholder} {...register('notes')} />
                    </>
                  )}
                </>
              ) : (
                <>
                  {/* Required result — essentials first */}
                  {!resultOutside && (
                    <div className="flex flex-col gap-2">
                      {!isDesktop && <label className="section-label font-mono">Log a {cfg.noun ?? 'game'}</label>}
                      <ResultButtons options={resultOptions} value={result} onChange={setResult} pad={!isDesktop} loud={cfg.resultMode === 'wdl' && !isDesktop} ink={isDesktop} />
                    </div>
                  )}

                  {chips && (
                    <div className="flex items-center justify-between gap-3">
                      <Chips field={chips} value={chipValue} onChange={v => setValue(chips.key, v, { shouldDirty: true })} />
                      {detailsLink}
                    </div>
                  )}

                  {pair && (
                    <div className="flex gap-3">
                      <Input label={pair.aLabel} type="number" placeholder={pair.aPlaceholder} className="flex-1" {...register(pair.aKey)} />
                      <Input label={pair.bLabel} type="number" placeholder={pair.bPlaceholder} className="flex-1" {...register(pair.bKey)} />
                    </div>
                  )}

                  {((cfg.essentialText && cfg.essentialText.length > 0) || (cfg.essentialSelects && cfg.essentialSelects.length > 0)) && (
                    <div className="flex gap-3">
                      {cfg.essentialText?.map(f => (
                        <Input key={f.key} label={f.label} type={f.type ?? 'text'} placeholder={f.placeholder} className="flex-1" {...register(f.key)} />
                      ))}
                      {cfg.essentialSelects?.map(s => (
                        <div key={s.key} className="flex flex-col gap-1 flex-1">
                          <label className="section-label">{s.label}</label>
                          <select {...register(s.key)} className="px-3 py-2.5 rounded-lg outline-none" style={selectStyle}>
                            {s.options.map(o => <option key={o}>{o}</option>)}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}

                  {!chips && detailsLink}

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
                {isSubmitting ? 'Saving...' : submitLabel}
              </Button>
            </form>
          </div>
        </>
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

  const label = <div style={{ ...MONO_LABEL, color: 'var(--text-secondary)', letterSpacing: '0.12em' }}>Wins and losses by month</div>

  if (data.length < 2) {
    return (
      <LedgerCard style={{ padding: 20, marginBottom: 14 }}>
        {label}
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', padding: '12px 0 0' }}>
          Monthly chart unlocks after your second month of games.
        </p>
      </LedgerCard>
    )
  }

  return (
    <LedgerCard style={{ padding: 20, marginBottom: 14 }}>
      {label}
      <div style={{ marginTop: 8 }}>
      <ResponsiveContainer width="100%" height={140}>
        <BarChart accessibilityLayer data={data} barGap={4}>
          <CartesianGrid strokeDasharray="3 6" stroke="var(--border-subtle)" vertical={false} />
          <XAxis dataKey="month" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} width={20} />
          <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: 'var(--border-subtle)' }} />
          <Bar dataKey="wins"   name="Wins"   fill="var(--green)" fillOpacity={0.85} radius={[4, 4, 4, 4]} />
          <Bar dataKey="losses" name="Losses" fill="var(--red)"   fillOpacity={0.7}  radius={[4, 4, 4, 4]} />
        </BarChart>
      </ResponsiveContainer>
      </div>
    </LedgerCard>
  )
}

/** Phone record hero: big record + win rate + a four-month wins sparkline (Ledger sport log). */
function RecordHero<Row extends GameRowBase>({ cfg, rows }: { cfg: GameLogConfig<Row>; rows: Row[] }) {
  const wins = rows.filter(g => outcomeOf(g, cfg.resultMode) === 'win').length
  const losses = rows.length - wins
  const rate = rows.length ? Math.round((wins / rows.length) * 100) : null
  const monthMap: Record<string, number> = {}
  rows.forEach(g => { if (outcomeOf(g, cfg.resultMode) === 'win') monthMap[g.date.slice(0, 7)] = (monthMap[g.date.slice(0, 7)] ?? 0) + 1 })
  const months = Object.keys(monthMap).sort().slice(-4)
  const max = Math.max(1, ...months.map(m => monthMap[m]))
  const tone = cfg.tone ?? 'var(--green)'
  return (
    <LedgerCard style={{ marginBottom: 12 }}>
      <div className="flex items-center" style={{ gap: 18 }}>
        <BigStat label="Record" value={rows.length ? `${wins}-${losses}` : '—'} color={tone} size={44} />
        <BigStat label="Win rate" value={rate ?? '—'} unit={rate !== null ? '%' : undefined} size={32} />
        {months.length >= 2 && (
          <svg viewBox="0 0 120 60" width="100%" height={60} style={{ flex: 1, minWidth: 0 }} role="img" aria-label="Wins by month">
            {months.map((m, i) => {
              const h = Math.max(4, (monthMap[m] / max) * 42)
              const w = 120 / months.length
              return (
                <g key={m}>
                  <rect x={i * w + w * 0.2} y={42 - h} width={w * 0.6} height={h} rx={4} fill={tone} />
                  <text x={i * w + w / 2} y={57} textAnchor="middle" fontFamily="var(--font-mono)" fontSize={11} fill="var(--text-secondary)">{'JFMAMJJASOND'[parseInt(m.slice(5)) - 1]}</text>
                </g>
              )
            })}
          </svg>
        )}
      </div>
    </LedgerCard>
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

function dayLabel(date: string): string {
  const d = new Date(`${date}T00:00:00`)
  const age = (Date.now() - d.getTime()) / 86400000
  if (age >= 0 && age < 6) return d.toLocaleDateString('en-US', { weekday: 'short' })
  return formatDate(date)
}

export function GameLogPage<Row extends GameRowBase>({ cfg: baseCfg }: { cfg: GameLogConfig<Row> }) {
  const [allRows, setAllRows] = useState<Row[]>([])
  const [editing, setEditing] = useState<Row | null>(null)
  const [filter,  setFilter]  = useState<string>('All')
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [loadError, setLoadError] = useState(false)
  const [search,  setSearch]  = useState('')
  const [range,   setRange]   = useState<RangeKey>('all')
  const [variantKey, setVariantKey] = useState<string | undefined>(baseCfg.variants?.options[0]?.key)
  const isDesktop = useIsDesktop()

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
  const tone = cfg.tone ?? 'var(--green)'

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

  const useRecordHero = !vp && !cfg.extraStats
  const statCards: StatDef<Row>[] = cfg.extraStats ?? [
    { label: 'Wins',     value: () => wins },
    { label: 'Win Rate', value: () => filtered.length ? `${winRate}%` : '—' },
    { label: 'Streak',   value: () => streak || '—' },
  ]
  const statCols = cfg.statColumns ?? (statCards.length === 4 ? 2 : 3)
  const compactStats = statCols >= 4

  const desktopStats: DesktopStat[] = cfg.desktopStats
    ? cfg.desktopStats(rows, filtered)
    : cfg.extraStats
      ? cfg.extraStats.slice(0, 4).map(s => ({ label: s.label, value: s.value(filtered), color: typeof s.color === 'function' ? s.color(filtered) : s.color }))
      : [
          { label: 'Record', value: filtered.length ? `${wins}-${losses}` : '—', color: 'var(--green)' },
          { label: 'Win %',  value: filtered.length ? winRate : '—', unit: filtered.length ? '%' : undefined },
          { label: 'Streak', value: streak ? `W${streak}` : '—', color: 'var(--accent)' },
          { label: 'Games',  value: filtered.length || '—' },
        ]
  const headerSub = rows.length === 0 ? undefined
    : cfg.heroSub ? cfg.heroSub(rows, filtered)
    : vp ? `${rows.length} ${noun}${rows.length === 1 ? '' : 's'}`
    : `${wins}-${losses} record`

  const shown = filtered.slice(0, visible)
  const pair = pairOf(cfg)
  const summary = cfg.summary ? cfg.summary(rows, filtered) : null
  const series = cfg.ratingField ? ratingSeries(rows as unknown as Record<string, unknown>[], cfg.ratingField.key) : []

  const rowXp = (row: Row): number | null => {
    const rc = disc ? variantCfg(String(rec(row)[disc])) : cfg
    const rr = rec(row)
    if (rc.vsPar) return rc.vsPar.xp((rr[rc.vsPar.scoreKey] as number) - (rr[rc.vsPar.parKey] as number))
    if (!rc.xp) return null
    const o = outcomeOf(row, rc.resultMode)
    return rc.xp(o === 'win', o, rc.toggleField ? Boolean(rr[rc.toggleField.key]) : false)
  }
  const xpTag = (row: Row) => { const x = rowXp(row); return x == null ? null : `+${x}` }
  const editBtn = (row: Row) => (
    <button
      type="button"
      aria-label={`Edit ${noun}`}
      onClick={() => setEditing(row)}
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 8, background: 'transparent', border: 'none', cursor: 'pointer' }}
    >
      <EditIcon size={13} color="var(--text-muted)" />
    </button>
  )

  const renderRow = (row: Row, idx: number) => {
    const rr = rec(row)
    if (vp) {
      const score = rr[vp.scoreKey] as number
      const par = rr[vp.parKey] as number
      const diff = score - par
      const xp = xpTag(row)
      return (
        <LedgerRow
          key={row.id}
          first={idx === 0}
          Icon={cfg.Icon}
          tone={tone}
          title={String(rr[vp.titleKey])}
          sub={isDesktop ? `${vsParLabel(diff)} · ${score} / ${par}` : <>{formatDate(row.date)} · {String(rr[vp.holesKey])}H</>}
          right={isDesktop
            ? (xp ?? undefined)
            : <><span style={{ fontSize: 18, color: vsParColor(diff) }}>{vsParLabel(diff)}</span><div style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-tertiary)' }}>{score} / {par}</div></>}
          onEdit={() => setEditing(row)}
          editLabel={`Edit ${noun}`}
        />
      )
    }
    const o = outcomeOf(row, cfg.resultMode)
    const tag = cfg.historyTag?.(row)
    const sub = cfg.historySub?.(row)
    const scoreA = pair ? rr[pair.aKey] as number | null | undefined : undefined
    const scoreB = pair ? rr[pair.bKey] as number | null | undefined : undefined
    const hasScore = scoreA != null && scoreB != null
    const scoreText = hasScore ? `${scoreA}-${scoreB}` : null
    const xp = xpTag(row)
    if (isDesktop) {
      const variantLabel = disc ? baseCfg.variants?.options.find(v => v.key === rr[disc])?.label : undefined
      const rowCfg = disc ? variantCfg(String(rr[disc])) : cfg
      const rowSub = rowCfg.historySub?.(row) ?? rowCfg.historyTag?.(row) ?? variantLabel ?? null
      return (
        <LedgerRow
          key={row.id}
          first={idx === 0}
          Icon={o !== 'win' && cfg.nonWinIcon ? cfg.nonWinIcon : cfg.Icon}
          tone={tone}
          title={cfg.rowTitle ? cfg.rowTitle(row, outcomeLabel(o), scoreText) : `${outcomeLabel(o)}${scoreText ? ` ${scoreText}` : ''}`}
          sub={rowSub}
          right={cfg.rowRight ? cfg.rowRight(row, rows) : (xp ?? undefined)}
          onEdit={() => setEditing(row)}
          editLabel={`Edit ${noun}`}
        />
      )
    }
    return (
      <div key={row.id} className="flex items-center justify-between card-animate" style={{ minHeight: 56, padding: '6px 0', borderTop: idx === 0 ? 'none' : '1px solid var(--border-default)' }}>
        <div className="flex items-center gap-3" style={{ minWidth: 0 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 15, flexShrink: 0,
            background: outcomeColor(o), color: o === 'win' ? 'var(--surface-0)' : 'var(--color-ink)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 13,
          }}>
            {o === 'win' ? 'W' : o === 'draw' ? 'D' : 'L'}
          </div>
          <div style={{ minWidth: 0 }}>
            <p style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 700 }}>
              {scoreText && typeof tag === 'string' ? `${scoreText}, ${tag}` : scoreText ? <>{scoreText}{tag && <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 500, color: 'var(--text-tertiary)' }}>{tag}</span>}</> : <>{formatDate(row.date)}{tag && <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 500, color: 'var(--text-tertiary)' }}>{tag}</span>}</>}
            </p>
            {sub && <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>{sub}</div>}
          </div>
        </div>
        <div className="flex items-center gap-1" style={{ flexShrink: 0 }}>
          <div className="font-mono" style={{ textAlign: 'right' }}>
            <p style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>{scoreText ? dayLabel(row.date) : outcomeLabel(o)}</p>
            {cfg.rowRight ? <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{cfg.rowRight(row, rows)}</div> : xp && <p style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{xp} XP</p>}
          </div>
          {editBtn(row)}
        </div>
      </div>
    )
  }

  const statsBlock = (
    <div className="xl:hidden">
      {useRecordHero ? <RecordHero cfg={cfg} rows={filtered} /> : (
        <div className="grid gap-x-3 gap-y-3 mb-3 p-4" style={{ gridTemplateColumns: `repeat(${statCols}, 1fr)`, background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18 }}>
          {statCards.map(s => (
            <div key={s.label} className="card-animate" style={{ minWidth: 0 }}>
              <p className="section-label font-mono" style={{ marginBottom: 4 }}>{s.label}</p>
              <p className="font-mono" style={{ fontSize: compactStats ? 22 : 30, fontWeight: 700, letterSpacing: '-0.02em', color: (typeof s.color === 'function' ? s.color(filtered) : s.color) ?? 'var(--text-primary)', lineHeight: 1.05 }}>{s.value(filtered)}</p>
            </div>
          ))}
        </div>
      )}

      {/* Summary strip */}
      {cfg.summary ? (
        summary && (
          <div className="rounded-xl px-4 py-3 mb-4 flex items-center justify-between" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18 }}>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{summary.left}</span>
            {summary.right}
          </div>
        )
      ) : (
        !vp && !useRecordHero && filtered.length > 0 && (
          <div className="rounded-xl px-4 py-3 mb-4 flex items-center justify-between" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18 }}>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{filtered.length} {noun}s{filterKey && filter !== 'All' ? ` (${filter})` : ''}</span>
            <div className="flex items-center gap-4">
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--green)' }}>{wins}W</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--red)' }}>{losses}L</span>
            </div>
          </div>
        )
      )}
    </div>
  )

  const variantSwitch = baseCfg.variants ? (
    <div style={{ marginBottom: 8 }}>
      <Chips
        field={{ key: baseCfg.variants.key, label: 'Format', options: baseCfg.variants.options.map(v => v.label) }}
        value={baseCfg.variants.options.find(v => v.key === variantKey)?.label ?? ''}
        onChange={label => setVariantKey(baseCfg.variants?.options.find(v => v.label === label)?.key)}
      />
    </div>
  ) : null

  return (
    <>
      <TopBar title={cfg.title} back backTo={cfg.backTo} />
      <PageWrapper>

        <DesktopLogHeader title={cfg.title} sub={headerSub} stats={desktopStats} />

        {baseCfg.variants && (
          <div className="xl:hidden" style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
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

        {cfg.ratingField && !isDesktop && <RatingHero series={series} heroLabel={cfg.ratingField.heroLabel} />}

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

        {!cfg.alwaysOpen && statsBlock}

        <div className="xl:grid xl:items-start xl:gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="xl:col-start-2 xl:row-start-1 xl:sticky xl:top-6 min-w-0">
        <LogPanel key={variantKey ?? 'single'} cfg={cfg} onLogged={load} variantKey={variantKey} isDesktop={isDesktop} variantSwitch={isDesktop ? variantSwitch : undefined} />
        </div>
        <div className="xl:col-start-1 xl:row-start-1 min-w-0">

        {cfg.alwaysOpen && statsBlock}

        {isDesktop && cfg.ratingField && <RatingCard series={series} title={cfg.ratingField.trendTitle} />}
        {isDesktop && cfg.desktopChart ? cfg.desktopChart(rows, filtered) : cfg.renderChart?.(rows, filtered)}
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
        {shown.length > 0 && (
          <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: '0 16px', marginBottom: 8 }}>
            {shown.map(renderRow)}
          </div>
        )}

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
