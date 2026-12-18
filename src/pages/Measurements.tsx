import { useEffect, useState } from 'react'
import { parseWeightInput, toDisplayWeight, fmtWeight, getWeightUnit, weightLabel } from '../lib/units'
import { useForm } from 'react-hook-form'
import { TopBar } from '../components/layout/TopBar'
import { DesktopLogHeader, LogColumns } from '../components/logs/desktopLog'
import { PageWrapper } from '../components/layout/PageWrapper'
import { ProgressPhotos } from '../components/ProgressPhotos'
import { Card } from '../components/ui/Card'
import { LedgerCard, BigStat, LedgerList, LedgerRow, MONO_LABEL } from '../components/sports/ledgerKit'
import { Pill } from '../components/stats-pages/ledger'
import { Chip, bigCtaStyle } from '../components/logs/LogHero'
import { Input } from '../components/ui/Input'
import { Button } from '../components/ui/Button'
import { Toast } from '../components/ui/Toast'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { RulerIcon } from '../components/ui/Icon'
import { supabase } from '../lib/supabase'
import { CHART_TOOLTIP_STYLE, today, formatDate, formatDateTooltip } from '../lib/utils'
import { XP_RATES } from '../lib/xp'
import { AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts'
import { useStore } from '../store/useStore'
import { usePageTitle } from '../hooks/usePageTitle'

// ── Types ─────────────────────────────────────────────────────
interface Measurement {
  id:            string
  date:          string
  weight_lbs:    number | null
  chest_in:      number | null
  waist_in:      number | null
  hips_in:       number | null
  neck_in:       number | null
  shoulders_in:  number | null
  bicep_l_in:    number | null
  bicep_r_in:    number | null
  forearm_in:    number | null
  thigh_l_in:    number | null
  thigh_r_in:    number | null
  calf_in:       number | null
  body_fat_pct:  number | null
  notes:         string | null
}

type MeasureForm = {
  date:          string
  weight_lbs:    string
  chest_in:      string
  waist_in:      string
  hips_in:       string
  neck_in:       string
  shoulders_in:  string
  bicep_l_in:    string
  bicep_r_in:    string
  forearm_in:    string
  thigh_l_in:    string
  thigh_r_in:    string
  calf_in:       string
  body_fat_pct:  string
  notes:         string
}

// ── Field groups for the form ──────────────────────────────────
const FIELD_GROUPS = [
  {
    label: 'Body Weight & Composition',
    fields: [
      { key: 'weight_lbs',   label: 'Weight',      unit: 'lbs' },
      { key: 'body_fat_pct', label: 'Body Fat',     unit: '%'   },
    ],
  },
  {
    label: 'Upper Body',
    fields: [
      { key: 'chest_in',     label: 'Chest',        unit: 'in' },
      { key: 'shoulders_in', label: 'Shoulders',    unit: 'in' },
      { key: 'neck_in',      label: 'Neck',         unit: 'in' },
      { key: 'bicep_l_in',   label: 'Bicep (L)',    unit: 'in' },
      { key: 'bicep_r_in',   label: 'Bicep (R)',    unit: 'in' },
      { key: 'forearm_in',   label: 'Forearm',      unit: 'in' },
    ],
  },
  {
    label: 'Lower Body',
    fields: [
      { key: 'waist_in',     label: 'Waist',        unit: 'in' },
      { key: 'hips_in',      label: 'Hips',         unit: 'in' },
      { key: 'thigh_l_in',   label: 'Thigh (L)',    unit: 'in' },
      { key: 'thigh_r_in',   label: 'Thigh (R)',    unit: 'in' },
      { key: 'calf_in',      label: 'Calf',         unit: 'in' },
    ],
  },
]

// ── Trend chart ────────────────────────────────────────────────
function MiniTrend({ data, color }: { data: { date: string; v: number }[]; color?: string }) {
  if (data.length < 2) return null
  return (
    <ResponsiveContainer width="100%" height={52}>
      <AreaChart accessibilityLayer data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor={color ?? 'var(--accent)'} stopOpacity={0.35} />
            <stop offset="100%" stopColor={color ?? 'var(--accent)'} stopOpacity={0}    />
          </linearGradient>
        </defs>
        <XAxis dataKey="date" hide />
        <YAxis domain={['auto', 'auto']} hide />
        <Tooltip
          contentStyle={CHART_TOOLTIP_STYLE}
          labelFormatter={(l: string) => formatDateTooltip(l)}
          formatter={(v: number) => [v.toFixed(1), '']}
        />
        <Area type="monotone" dataKey="v" stroke={color ?? 'var(--accent)'} strokeWidth={2} fill="url(#trendGrad)" dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

// ── Snapshot row ───────────────────────────────────────────────
function SnapshotStat({
  label, latest, prev, unit,
}: { label: string; latest: number; prev?: number; unit: string }) {
  const delta = prev != null ? latest - prev : null
  return (
    <div className="flex flex-col">
      <p className="font-mono" style={{ ...MONO_LABEL, color: 'var(--text-tertiary)', marginBottom: 2 }}>{label}</p>
      <p className="font-bold font-mono" style={{ color: 'var(--text-primary)', fontSize: 18 }}>
        {latest.toFixed(1)}<span style={{ color: 'var(--text-tertiary)', fontSize: 11, marginLeft: 2 }}>{unit}</span>
      </p>
      {delta != null && (
        <p style={{ fontSize: 11, color: delta < 0 ? 'var(--green)' : delta > 0 ? 'var(--red)' : 'var(--text-muted)', marginTop: 1 }}>
          {delta > 0 ? '+' : ''}{delta.toFixed(1)}
        </p>
      )}
    </div>
  )
}

// ── Main page ──────────────────────────────────────────────────
export function Measurements() {
  usePageTitle('Measurements')
  const [rows, setRows]         = useState<Measurement[]>([])
  const [loading, setLoading]   = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving]     = useState(false)
  const [toast, setToast]       = useState('')
  const [toastUndo, setToastUndo] = useState<(() => void) | undefined>(undefined)
  const [activeChart, setActiveChart] = useState<keyof Measurement>('weight_lbs')
  const refreshXP       = useStore(s => s.refreshXP)
  const refreshActivity = useStore(s => s.refreshActivity)

  const { register, handleSubmit, reset } = useForm<MeasureForm>({
    defaultValues: { date: today() },
  })

  async function load() {
    setLoadError(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data, error } = await supabase
      .from('body_measurements')
      .select('*')
      .eq('user_id', user.id)
      .order('date', { ascending: false })
      .limit(60)
    if (error) { setLoadError(true); setLoading(false); return }
    setRows((data ?? []) as Measurement[])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function onSubmit(form: MeasureForm) {
    const numericKeys = Object.keys(form).filter(k => k !== 'date' && k !== 'notes') as (keyof MeasureForm)[]
    const filled = numericKeys.filter(k => form[k].trim() !== '' && !isNaN(parseFloat(form[k])))
    if (filled.length === 0) {
      setToast('Enter at least one measurement')
      return
    }

    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setSaving(false); return }

    const payload: Record<string, unknown> = { user_id: user.id, date: form.date }
    for (const k of filled) payload[k] = k === 'weight_lbs' ? parseWeightInput(form[k]) : parseFloat(form[k])
    if (form.notes.trim()) payload['notes'] = form.notes.trim()

    // One entry per day — update if date already exists, insert otherwise
    const { data: existing } = await supabase
      .from('body_measurements')
      .select('id')
      .eq('user_id', user.id)
      .eq('date', form.date)
      .limit(1)

    const existingRow = existing?.[0] as { id: string } | undefined
    let error: unknown
    let isUpdate = false
    let insertedId: string | undefined

    if (existingRow) {
      isUpdate = true
      const { error: e } = await supabase.from('body_measurements').update(payload).eq('id', existingRow.id)
      error = e
    } else {
      const { data: inserted, error: e } = await supabase.from('body_measurements').insert(payload).select('id').single()
      error = e
      insertedId = inserted?.id
    }

    if (error) { setToast('Failed to save — try again'); setToastUndo(undefined); setSaving(false); return }
    reset({ date: today() })
    setShowForm(false)
    if (isUpdate) {
      setToast('Measurements updated')
      setToastUndo(undefined)
    } else {
      setToast(`+${XP_RATES.measurement_log} XP · Measurements logged!`)
      if (insertedId) {
        const idToDelete = insertedId
        setToastUndo(() => async () => {
          await supabase.from('body_measurements').delete().eq('id', idToDelete)
          await load()
          refreshXP()
          refreshActivity()
        })
      }
      refreshXP()
      refreshActivity()
    }
    load()
    setSaving(false)
  }

  // Build chart data for selected metric
  const chartData = [...rows]
    .reverse()
    .filter(r => r[activeChart] != null)
    .map(r => ({ date: r.date, v: activeChart === 'weight_lbs' ? toDisplayWeight(r[activeChart] as number) : r[activeChart] as number }))

  const latest = rows[0]
  const prev   = rows[1]

  const CHART_OPTIONS: Array<{ key: keyof Measurement; label: string; unit: string }> = [
    { key: 'weight_lbs',   label: 'Weight',    unit: weightLabel() },
    { key: 'waist_in',     label: 'Waist',     unit: 'in'  },
    { key: 'chest_in',     label: 'Chest',     unit: 'in'  },
    { key: 'bicep_l_in',   label: 'Bicep',     unit: 'in'  },
    { key: 'body_fat_pct', label: 'Body Fat',  unit: '%'   },
  ]

  return (
    <>
      <TopBar title="Measurements" />
      <PageWrapper>

        <DesktopLogHeader
          title="Measurements"
          sub={latest?.weight_lbs != null ? `Weight ${fmtWeight(latest.weight_lbs, undefined, 0)}` : undefined}
          stats={[
            { label: 'Weight', value: latest?.weight_lbs != null ? toDisplayWeight(latest.weight_lbs).toFixed(0) : '—', unit: latest?.weight_lbs != null ? getWeightUnit() : undefined },
            { label: 'Body fat', value: latest?.body_fat_pct != null ? latest.body_fat_pct.toFixed(0) : '—', unit: latest?.body_fat_pct != null ? '%' : undefined },
            { label: 'Waist', value: latest?.waist_in != null ? latest.waist_in.toFixed(0) : '—', unit: latest?.waist_in != null ? 'in' : undefined },
            { label: 'Chest', value: latest?.chest_in != null ? latest.chest_in.toFixed(0) : '—', unit: latest?.chest_in != null ? 'in' : undefined },
          ]}
        />

        <LogColumns
          side={<>
        {/* Add button */}
        <button
          type="button"
          onClick={() => setShowForm(s => !s)}
          className="w-full mb-3"
          style={{ ...bigCtaStyle(showForm ? 'transparent' : 'var(--accent)', showForm ? 'var(--text-primary)' : 'var(--color-ink)'), height: 50, border: showForm ? '1.5px solid var(--text-primary)' : 0 }}
        >
          {showForm ? 'Cancel' : 'Log measurements'}
        </button>

        {/* Form */}
        {showForm && (
          <Card className="mb-4 pop-in">
            <form onSubmit={handleSubmit(onSubmit)}>
              <p className="section-label mb-3">New Entry</p>
              <Input type="date" {...register('date')} className="mb-4" style={{ width: '100%' }} />

              {FIELD_GROUPS.map(group => (
                <div key={group.label} className="mb-4">
                  <p className="section-label mb-2">{group.label}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {group.fields.map(f => (
                      <div key={f.key}>
                        <p style={{ color: 'var(--text-muted)', fontSize: 11, marginBottom: 3 }}>{f.label} <span style={{ color: 'var(--text-tertiary)' }}>({f.key === 'weight_lbs' ? weightLabel() : f.unit})</span></p>
                        <Input
                          type="number"
                          step="0.1"
                          placeholder="—"
                          {...register(f.key as keyof MeasureForm)}
                          style={{ width: '100%' }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <div className="mb-4">
                <p style={{ color: 'var(--text-muted)', fontSize: 11, marginBottom: 3 }}>Notes</p>
                <Input placeholder="Optional notes…" {...register('notes')} style={{ width: '100%' }} />
              </div>

              <Button type="submit" disabled={saving} className="w-full">
                {saving ? 'Saving…' : 'Save Entry'}
              </Button>
            </form>
          </Card>
        )}

          </>}
          main={<>
        {loading ? null : loadError && rows.length === 0 ? (
          <ErrorState
            icon={<RulerIcon size={64} color="var(--text-muted)" />}
            title="Could not load measurements"
            sub="Check your connection and try again."
            onRetry={load}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<RulerIcon size={64} color="var(--text-muted)" />}
            title="No measurements yet"
            sub="Track your body composition over time. Log your first entry to start seeing trends."
            action={{ label: 'Log now', onClick: () => setShowForm(true) }}
          />
        ) : (
          <>
            {/* Latest snapshot */}
            <LedgerCard style={{ marginBottom: 12 }}>
              {latest.weight_lbs != null && (
                <div className="flex items-start justify-between gap-3" style={{ marginBottom: 14 }}>
                  <BigStat label="Weight" value={toDisplayWeight(latest.weight_lbs).toFixed(1)} unit={getWeightUnit()} size={38} />
                  {prev?.weight_lbs != null && (
                    <Pill
                      bg={latest.weight_lbs <= prev.weight_lbs ? 'var(--green)' : 'var(--accent)'}
                      fg={latest.weight_lbs <= prev.weight_lbs ? 'var(--surface-0)' : 'var(--color-ink)'}
                    >
                      {latest.weight_lbs - prev.weight_lbs > 0 ? '+' : ''}{(toDisplayWeight(latest.weight_lbs) - toDisplayWeight(prev.weight_lbs)).toFixed(1)} since last
                    </Pill>
                  )}
                </div>
              )}
              <p className="font-mono" style={{ ...MONO_LABEL, color: 'var(--text-tertiary)', marginBottom: 10 }}>Latest · {formatDate(latest.date)}</p>
              <div className="grid grid-cols-3 gap-3 mb-4">
                {[
                  { key: 'weight_lbs'  as const, label: 'Weight',   unit: 'lbs' },
                  { key: 'waist_in'    as const, label: 'Waist',    unit: 'in'  },
                  { key: 'chest_in'    as const, label: 'Chest',    unit: 'in'  },
                  { key: 'bicep_l_in'  as const, label: 'Bicep L',  unit: 'in'  },
                  { key: 'thigh_l_in'  as const, label: 'Thigh L',  unit: 'in'  },
                  { key: 'body_fat_pct'as const, label: 'Body Fat', unit: '%'   },
                ]
                  .filter(f => latest[f.key] != null && f.key !== 'weight_lbs')
                  .map(f => (
                    <SnapshotStat
                      key={f.key}
                      label={f.label}
                      latest={latest[f.key] as number}
                      prev={prev?.[f.key] as number | undefined}
                      unit={f.unit}
                    />
                  ))}
              </div>

              {/* Chart picker */}
              <div className="flex gap-x-2 flex-wrap mb-1">
                {CHART_OPTIONS.filter(o => chartData.length >= 2 || rows.some(r => r[o.key] != null)).map(o => (
                  <Chip key={o.key} active={activeChart === o.key} onClick={() => setActiveChart(o.key)}>{o.label}</Chip>
                ))}
              </div>
              <MiniTrend data={chartData} />
            </LedgerCard>

            {/* History */}
            <LedgerList label="History">
              {rows.map((row, i) => (
                <LedgerRow
                  key={row.id}
                  first={i === 0}
                  Icon={RulerIcon}
                  title={formatDate(row.date)}
                  sub={[
                    { key: 'body_fat_pct' as const, label: 'BF', unit: '%' },
                    { key: 'chest_in' as const, label: 'Chest', unit: '"' },
                    { key: 'waist_in' as const, label: 'Waist', unit: '"' },
                    { key: 'bicep_l_in' as const, label: 'Bicep', unit: '"' },
                    { key: 'thigh_l_in' as const, label: 'Thigh', unit: '"' },
                  ].filter(f => row[f.key] != null).map(f => `${f.label} ${(row[f.key] as number).toFixed(1)}${f.unit}`).join(' · ') || row.notes || undefined}
                  right={row.weight_lbs != null ? fmtWeight(row.weight_lbs) : i === 0 ? 'Latest' : undefined}
                />
              ))}
            </LedgerList>
          </>
        )}

          </>}
        />

        <div style={{ marginTop: 12 }}><ProgressPhotos /></div>

        {toast && <Toast message={toast} onUndo={toastUndo} onDone={() => { setToast(''); setToastUndo(undefined) }} />}
      </PageWrapper>
    </>
  )
}
