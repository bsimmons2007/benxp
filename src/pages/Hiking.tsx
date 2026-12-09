import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { TopBar } from '../components/layout/TopBar'
import { DesktopLogHeader, PhoneOnly, LogColumns } from '../components/logs/desktopLog'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Input } from '../components/ui/Input'
import { Button } from '../components/ui/Button'
import { Toast } from '../components/ui/Toast'
import { EditModal } from '../components/ui/EditModal'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { Card } from '../components/ui/Card'
import { supabase } from '../lib/supabase'
import { enqueueWrite } from '../lib/offlineQueue'
import { deleteWithUndo } from '../lib/deleteWithUndo'
import { CHART_TOOLTIP_STYLE, today, formatDate } from '../lib/utils'
import { useStore } from '../store/useStore'
import { playXPGain } from '../lib/sounds'
import { XP_RATES } from '../lib/xp'
import { MountainIcon } from '../components/ui/Icon'
import { usePageTitle } from '../hooks/usePageTitle'
import { LedgerCard, BigStat, LedgerList, LedgerRow, ShowMore } from '../components/sports/ledgerKit'
import { Pill } from '../components/stats-pages/ledger'
import type { HikingSession } from '../types'
import { fromDisplayDistance, toDisplayDistance, distanceLabel } from '../lib/units'

const PAGE_SIZE = 10
const LOAD_MORE = 20

// ── Helpers ───────────────────────────────────────────────────────

const DIFFICULTIES = ['Easy', 'Moderate', 'Hard', 'Expert'] as const
function diffColor(d: string | null): string {
  if (d === 'Easy')     return 'var(--green)'
  if (d === 'Moderate') return 'var(--warning)'
  if (d === 'Hard')     return 'var(--red)'
  if (d === 'Expert')   return 'var(--chart-alt)'
  return 'var(--accent)'
}
function fmtDuration(mins: number | null): string {
  if (!mins) return ''
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h > 0 ? `${h}h ${m > 0 ? `${m}m` : ''}`.trim() : `${m}m`
}

// ── Log form ──────────────────────────────────────────────────────

interface HikeForm {
  date: string
  trail: string
  distance_miles: string
  elevation_gain_ft: string
  duration_mins: string
  difficulty: string
  notes: string
}

function LogHikingPanel({ onLogged }: { onLogged: () => void }) {
  const [open,  setOpen]  = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [undo,  setUndo]  = useState<(() => void) | null>(null)
  const refreshXP       = useStore(s => s.refreshXP)
  const refreshActivity = useStore(s => s.refreshActivity)
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<HikeForm>({
    defaultValues: { date: today(), trail: '', distance_miles: '', elevation_gain_ft: '', duration_mins: '', difficulty: 'Moderate', notes: '' },
  })

  const onSubmit = async (data: HikeForm) => {
    const { data: { user } } = navigator.onLine ? await supabase.auth.getUser() : { data: { user: (await supabase.auth.getSession()).data.session?.user ?? null } }
    if (!user) return
    const entered = parseFloat(data.distance_miles) || 0
    const miles  = fromDisplayDistance(entered)
    const elevFt = data.elevation_gain_ft ? parseInt(data.elevation_gain_ft) : null
    if (!navigator.onLine) {
      enqueueWrite('hiking_sessions', {
        user_id: user.id, date: data.date, trail: data.trail, distance_miles: miles,
        elevation_gain_ft: elevFt, duration_mins: data.duration_mins ? parseInt(data.duration_mins) : null,
        difficulty: data.difficulty || null, notes: data.notes || null,
      })
      setToast('Saved offline - will sync when online')
      return
    }
    const { data: inserted, error } = await supabase.from('hiking_sessions').insert({
      user_id:           user.id,
      date:              data.date,
      trail:             data.trail,
      distance_miles:    miles,
      elevation_gain_ft: elevFt,
      duration_mins:     data.duration_mins ? parseInt(data.duration_mins) : null,
      difficulty:        data.difficulty || null,
      notes:             data.notes || null,
    }).select('id').single()
    if (error || !inserted) { setToast('Failed to save — try again'); return }
    const milesXP = miles * XP_RATES.hiking_per_mile
    const elevXP  = Math.floor((elevFt ?? 0) / 500) * XP_RATES.hiking_per_500ft
    const xp = Math.round(milesXP + elevXP)
    playXPGain()
    setToast(`+${xp} XP · ${entered} ${distanceLabel()}${elevFt ? ` · ${elevFt.toLocaleString()} ft gain` : ''}`)
    const insertedId = inserted.id
    setUndo(() => async () => {
      await supabase.from('hiking_sessions').delete().eq('id', insertedId)
      await refreshXP(); refreshActivity(); onLogged()
    })
    await refreshXP(); refreshActivity()
    reset({ date: today(), trail: '', distance_miles: '', elevation_gain_ft: '', duration_mins: '', difficulty: 'Moderate', notes: '' })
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
        {open ? 'Cancel' : 'Log Hike'}
      </button>
      {open && (
        <div className="mt-3 p-4 pop-in" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18 }}>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <Input label="Date" type="date" {...register('date', { required: true })} />
            <Input label="Trail" type="text" placeholder="Camelback Mountain — Echo Canyon" {...register('trail', { required: true })} />

            <div className="flex gap-3">
              <Input label={`Distance (${distanceLabel()})`} type="number" step="0.1" placeholder="3.2" className="flex-1" {...register('distance_miles', { required: true })} />
              <Input label="Elev Gain (ft)" type="number" placeholder="1480" className="flex-1" {...register('elevation_gain_ft')} />
            </div>

            <div className="flex gap-3">
              <Input label="Duration (min)" type="number" placeholder="95" className="flex-1" {...register('duration_mins')} />
              <div className="flex flex-col gap-1 flex-1">
                <label className="section-label">Difficulty</label>
                <select {...register('difficulty')} className="px-3 py-2.5 rounded-lg outline-none" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
                  {DIFFICULTIES.map(d => <option key={d}>{d}</option>)}
                </select>
              </div>
            </div>

            <Input label="Notes (optional)" type="text" placeholder="Sunrise hike, packed lunch…" {...register('notes')} />
            <Button type="submit" fullWidth loading={isSubmitting} disabled={isSubmitting}>{isSubmitting ? 'Logging...' : 'Log Hike'}</Button>
          </form>
        </div>
      )}
      {toast && <Toast message={toast} onUndo={undo ?? undefined} onDone={() => { setToast(null); setUndo(null) }} />}
    </div>
  )
}

// ── Edit modal ────────────────────────────────────────────────────

function EditHikingModal({ session, onClose, onSaved }: { session: HikingSession; onClose: () => void; onSaved: () => void }) {
  const [distance,   setDistance]   = useState(String(session.distance_miles))
  const [elevation,  setElevation]  = useState(String(session.elevation_gain_ft ?? ''))
  const [duration,   setDuration]   = useState(String(session.duration_mins ?? ''))
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    const { error } = await supabase.from('hiking_sessions').update({
      distance_miles:    fromDisplayDistance(parseFloat(distance)) || fromDisplayDistance(session.distance_miles),
      elevation_gain_ft: elevation ? parseInt(elevation) : null,
      duration_mins:     duration  ? parseInt(duration)  : null,
    }).eq('id', session.id)
    setSaving(false)
    if (!error) { onSaved(); onClose() }
  }
  async function del() {
    const ok = await deleteWithUndo('hiking_sessions', session.id, onSaved)
    if (ok) { onSaved(); onClose() }
  }

  return (
    <EditModal title={`${session.trail} — ${formatDate(session.date)}`} onClose={onClose} onDelete={del} onSave={save} saving={saving}>
      <div className="flex flex-col gap-4">
        <div className="flex gap-3">
          <div className="flex flex-col gap-1 flex-1">
            <label className="section-label">Distance ({distanceLabel()})</label>
            <input type="number" step="0.1" value={distance} onChange={e => setDistance(e.target.value)} className="px-3 py-2.5 rounded-xl outline-none w-full text-sm" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
          </div>
          <div className="flex flex-col gap-1 flex-1">
            <label className="section-label">Elev Gain (ft)</label>
            <input type="number" value={elevation} onChange={e => setElevation(e.target.value)} className="px-3 py-2.5 rounded-xl outline-none w-full text-sm" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label className="section-label">Duration (min)</label>
          <input type="number" value={duration} onChange={e => setDuration(e.target.value)} className="px-3 py-2.5 rounded-xl outline-none w-full text-sm" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
        </div>
      </div>
    </EditModal>
  )
}

// ── Main page ─────────────────────────────────────────────────────

const ttStyle = CHART_TOOLTIP_STYLE

export function Hiking() {
  usePageTitle('Hiking')
  const [sessions, setSessions] = useState<HikingSession[]>([])
  const [editing,  setEditing]  = useState<HikingSession | null>(null)
  const [visible,  setVisible]  = useState(PAGE_SIZE)
  const [loadError, setLoadError] = useState(false)

  async function load() {
    setLoadError(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data, error } = await supabase.from('hiking_sessions').select('*').eq('user_id', user.id).order('date', { ascending: false })
    if (error) { setLoadError(true); return }
    setSessions((data ?? []).map((r: HikingSession) => ({ ...r, distance_miles: toDisplayDistance(Number(r.distance_miles)) })))
  }
  useEffect(() => { load() }, [])

  const totalMiles  = sessions.reduce((s, h) => s + Number(h.distance_miles), 0)
  const totalElev   = sessions.reduce((s, h) => s + (h.elevation_gain_ft ?? 0), 0)
  const longestHike = sessions.length ? Math.max(...sessions.map(h => Number(h.distance_miles))) : null

  // Monthly miles bar chart
  const monthMap: Record<string, number> = {}
  sessions.forEach(h => {
    const k = h.date.slice(0, 7)
    monthMap[k] = (monthMap[k] ?? 0) + Number(h.distance_miles)
  })
  const chartData = Object.entries(monthMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, miles]) => ({ month: month.slice(5), miles: Math.round(miles * 10) / 10 }))

  return (
    <>
      <TopBar title="Hiking" back backTo="/hobbies" />
      <PageWrapper>

        <DesktopLogHeader
          title="Hiking"
          sub={`${sessions.length} ${sessions.length === 1 ? 'hike' : 'hikes'} logged`}
          stats={[
            { label: distanceLabel() === 'km' ? 'Km' : 'Miles', value: totalMiles > 0 ? totalMiles.toFixed(1) : '—', unit: totalMiles > 0 ? distanceLabel() : undefined, color: 'var(--green)' },
            { label: 'Elevation', value: totalElev > 0 ? totalElev.toLocaleString() : '—', unit: totalElev > 0 ? 'ft' : undefined },
            { label: 'Hikes', value: sessions.length },
            { label: 'Longest', value: longestHike !== null ? longestHike.toFixed(1) : '—', unit: longestHike !== null ? distanceLabel() : undefined },
          ]}
        />

        <PhoneOnly>
        <LedgerCard style={{ marginBottom: 16 }}>
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            <BigStat label="Hikes" value={sessions.length || '—'} size={32} />
            <BigStat label="Total" value={totalMiles > 0 ? totalMiles.toFixed(1) : '—'} unit={totalMiles > 0 ? distanceLabel() : ''} color="var(--green)" size={32} />
            <BigStat label="Elevation" value={totalElev > 0 ? `${(totalElev / 1000).toFixed(1)}k` : '—'} unit={totalElev > 0 ? 'ft' : ''} size={32} />
          </div>
          {longestHike !== null && (
            <div style={{ marginTop: 12 }}>
              <Pill bg="var(--green)" fg="var(--surface-0)">Longest {longestHike.toFixed(1)} {distanceLabel()}</Pill>
            </div>
          )}
        </LedgerCard>
        </PhoneOnly>

        <LogColumns
          side={<LogHikingPanel onLogged={load} />}
          main={<>

        {/* Monthly miles chart */}
        {sessions.length > 0 && (
          <Card className="mb-4">
            <p className="font-bold mb-3" style={{ fontSize: 15, color: 'var(--text-primary)' }}>{distanceLabel() === 'km' ? 'Km' : 'Miles'} / Month</p>
            {chartData.length >= 2 ? (
              <ResponsiveContainer width="100%" height={140}>
                <BarChart accessibilityLayer data={chartData} barSize={24}>
                  <CartesianGrid strokeDasharray="3 6" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
                  <Tooltip contentStyle={ttStyle} formatter={(v: number) => [`${v} ${distanceLabel()}`, 'Distance']} />
                  <Bar dataKey="miles" fill="var(--accent)" fillOpacity={0.8} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p style={{ fontSize: 13, color: 'var(--text-muted)', padding: '8px 0' }}>
                Monthly miles chart unlocks after your second month of hikes.
              </p>
            )}
          </Card>
        )}

        {/* History */}
        {sessions.length > 0 && (
          <LedgerList label="Hike Log">
            {sessions.slice(0, visible).map((h, i) => (
              <LedgerRow
                key={h.id}
                first={i === 0}
                Icon={MountainIcon}
                tone={diffColor(h.difficulty)}
                title={h.trail}
                sub={<>{formatDate(h.date)}{h.difficulty && ` · ${h.difficulty}`}{h.duration_mins ? ` · ${fmtDuration(h.duration_mins)}` : ''}</>}
                right={<>{Number(h.distance_miles).toFixed(1)} {distanceLabel()}{h.elevation_gain_ft != null && <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-tertiary)' }}>{h.elevation_gain_ft.toLocaleString()} ft</div>}</>}
                onEdit={() => setEditing(h)}
                editLabel="Edit hike"
              />
            ))}
          </LedgerList>
        )}

        {sessions.length > visible && <ShowMore left={sessions.length - visible} onClick={() => setVisible(v => v + LOAD_MORE)} />}

        {loadError && sessions.length === 0 && (
          <ErrorState
            icon={<MountainIcon size={56} color="var(--text-muted)" />}
            title="Could not load hikes"
            sub="Check your connection and try again."
            onRetry={load}
          />
        )}

        {!loadError && sessions.length === 0 && (
          <EmptyState
            icon={<MountainIcon size={56} color="var(--text-muted)" />}
            title="No hikes logged yet"
            sub="Log Camelback, South Mountain, or any trail to start tracking your elevation and miles."
          />
        )}

          </>}
        />

        {editing && <EditHikingModal session={editing} onClose={() => setEditing(null)} onSaved={load} />}
      </PageWrapper>
    </>
  )
}
