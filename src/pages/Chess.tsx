import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { Button } from '../components/ui/Button'
import { Toast } from '../components/ui/Toast'
import { EditModal } from '../components/ui/EditModal'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { HistoryControls, useHistoryFilter } from '../components/ui/HistoryControls'
import { supabase } from '../lib/supabase'
import { deleteWithUndo } from '../lib/deleteWithUndo'
import { CHART_TOOLTIP_STYLE, today, formatDate } from '../lib/utils'
import { getLastUsed, setLastUsed } from '../lib/lastUsed'
import { useStore } from '../store/useStore'
import { playXPGain, playPR } from '../lib/sounds'
import { XP_RATES } from '../lib/xp'
import { ChessIcon, TrophyIcon, EditIcon } from '../components/ui/Icon'
import { usePageTitle } from '../hooks/usePageTitle'
import type { ChessGame } from '../types'

const PAGE_SIZE = 10
const LOAD_MORE = 20
const TIME_CONTROLS = ['Bullet', 'Blitz', 'Rapid', 'Classical'] as const
const RESULTS = ['win', 'draw', 'loss'] as const

function resultColor(r: string) {
  if (r === 'win')  return 'var(--green)'
  if (r === 'draw') return 'var(--warning)'
  return 'var(--red)'
}
function resultLabel(r: string) {
  if (r === 'win')  return 'Win'
  if (r === 'draw') return 'Draw'
  return 'Loss'
}

// ── Log form ──────────────────────────────────────────────────────

interface ChessForm {
  date: string
  rating_after: string
  time_control: string
  color: string
  opponent: string
  opening: string
  notes: string
}

function LogChessPanel({ onLogged }: { onLogged: () => void }) {
  const [open,  setOpen]  = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [undo,  setUndo]  = useState<(() => void) | null>(null)
  const [showDetails, setShowDetails] = useState(false)
  const [result, setResult] = useState<typeof RESULTS[number] | null>(null)
  const refreshXP       = useStore(s => s.refreshXP)
  const refreshActivity = useStore(s => s.refreshActivity)
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<ChessForm>({
    defaultValues: { date: today(), rating_after: '', time_control: getLastUsed('chess-time_control', 'Blitz'), color: getLastUsed('chess-color', 'White'), opponent: '', opening: '', notes: '' },
  })

  const onSubmit = async (data: ChessForm) => {
    if (!result) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: inserted, error } = await supabase.from('chess_games').insert({
      user_id:      user.id,
      date:         data.date,
      result,
      rating_after: data.rating_after ? parseInt(data.rating_after) : null,
      time_control: data.time_control,
      color:        data.color || null,
      opponent:     data.opponent || null,
      opening:      data.opening  || null,
      notes:        data.notes    || null,
    }).select('id').single()
    if (error || !inserted) { setToast('Failed to save — try again'); return }
    setLastUsed('chess-time_control', data.time_control)
    setLastUsed('chess-color', data.color)
    const xp = XP_RATES.chess_game
      + (result === 'win'  ? XP_RATES.chess_win  : 0)
      + (result === 'draw' ? XP_RATES.chess_draw : 0)
    const insertedId = inserted.id
    setUndo(() => async () => {
      await supabase.from('chess_games').delete().eq('id', insertedId)
      await refreshXP(); refreshActivity(); onLogged()
    })
    if (result === 'win')  { playPR();     setToast(`+${xp} XP · Checkmate!`) }
    else if (result === 'draw') { playXPGain(); setToast(`+${xp} XP · Draw logged`) }
    else                        { playXPGain(); setToast(`+${xp} XP · Game logged`) }
    await refreshXP(); refreshActivity()
    reset({ date: today(), rating_after: '', time_control: data.time_control, color: data.color, opponent: '', opening: '', notes: '' })
    setResult(null)
    setShowDetails(false)
    setOpen(false); onLogged()
  }

  return (
    <div className="mb-5">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold transition-all"
        style={{ background: open ? 'var(--accent)' : 'var(--input-bg)', color: open ? 'var(--base-bg)' : 'var(--accent)', border: '1px solid var(--accent)', fontSize: 15 }}
      >
        {open ? 'Cancel' : 'Log Game'}
      </button>
      {open && (
        <Card className="mt-3 pop-in">
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            {/* Required result — no default */}
            <div className="flex flex-col gap-2">
              <label className="section-label">Result</label>
              <div className="flex gap-2">
                {RESULTS.map(r => {
                  const active = result === r
                  return (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setResult(r)}
                      style={{
                        flex: 1, textAlign: 'center', padding: '10px 4px', borderRadius: 10, cursor: 'pointer',
                        background: active ? `color-mix(in srgb, ${resultColor(r)} 15%, transparent)` : 'var(--input-bg)',
                        border: `1px solid ${active ? resultColor(r) : 'var(--border)'}`,
                        color: active ? resultColor(r) : 'var(--text-muted)',
                        fontWeight: active ? 700 : 500, fontSize: 13, transition: 'all 0.15s',
                      }}
                    >
                      {resultLabel(r)}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex gap-3">
              <div className="flex flex-col gap-1 flex-1">
                <label className="section-label">Time Control</label>
                <select {...register('time_control')} className="px-3 py-2.5 rounded-lg outline-none" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
                  {TIME_CONTROLS.map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1 flex-1">
                <label className="section-label">Color</label>
                <select {...register('color')} className="px-3 py-2.5 rounded-lg outline-none" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
                  <option>White</option>
                  <option>Black</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowDetails(v => !v)}
              style={{ alignSelf: 'flex-start', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', fontSize: 12, fontWeight: 600, padding: 0 }}
            >
              {showDetails ? 'Hide details' : 'Add details...'}
            </button>

            {showDetails && (
              <>
                <Input label="Date" type="date" {...register('date', { required: true })} />
                <Input label="Rating after game (optional)" type="number" placeholder="1240" {...register('rating_after')} />
                <Input label="Opponent (optional)" type="text" placeholder="GrandmasterFox" {...register('opponent')} />
                <Input label="Opening (optional)" type="text" placeholder="Sicilian Defense" {...register('opening')} />
                <Input label="Notes (optional)" type="text" placeholder="Blundered the queen on move 22…" {...register('notes')} />
              </>
            )}

            <Button type="submit" fullWidth loading={isSubmitting} disabled={isSubmitting || !result}>{isSubmitting ? 'Logging...' : 'Log Game'}</Button>
          </form>
        </Card>
      )}
      {toast && <Toast message={toast} onUndo={undo ?? undefined} onDone={() => { setToast(null); setUndo(null) }} />}
    </div>
  )
}

// ── Edit modal ────────────────────────────────────────────────────

function EditChessModal({ game, onClose, onSaved }: { game: ChessGame; onClose: () => void; onSaved: () => void }) {
  const [rating, setRating] = useState(String(game.rating_after ?? ''))
  const [result, setResult] = useState(game.result)
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    const { error } = await supabase.from('chess_games').update({
      result,
      rating_after: rating ? parseInt(rating) : null,
    }).eq('id', game.id)
    setSaving(false)
    if (!error) { onSaved(); onClose() }
  }
  async function del() {
    const ok = await deleteWithUndo('chess_games', game.id, onSaved)
    if (ok) { onSaved(); onClose() }
  }

  return (
    <EditModal title={`${formatDate(game.date)} — ${game.time_control}`} onClose={onClose} onDelete={del} onSave={save} saving={saving}>
      <div className="flex flex-col gap-4">
        <div className="flex gap-2">
          {RESULTS.map(r => (
            <button
              key={r} type="button"
              aria-pressed={result === r}
              onClick={() => setResult(r)}
              style={{
                flex: 1, padding: '10px 4px', borderRadius: 10, cursor: 'pointer',
                background: result === r ? `color-mix(in srgb, ${resultColor(r)} 15%, transparent)` : 'var(--input-bg)',
                border: `1px solid ${result === r ? resultColor(r) : 'var(--border)'}`,
                color: result === r ? resultColor(r) : 'var(--text-muted)',
                fontWeight: result === r ? 700 : 500, fontSize: 13,
              }}
            >{resultLabel(r)}</button>
          ))}
        </div>
        <div className="flex flex-col gap-1">
          <label className="section-label">Rating After</label>
          <input type="number" value={rating} onChange={e => setRating(e.target.value)} className="px-3 py-2.5 rounded-xl outline-none w-full text-sm" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
        </div>
      </div>
    </EditModal>
  )
}

// ── Main page ─────────────────────────────────────────────────────

const ttStyle = CHART_TOOLTIP_STYLE

export function Chess() {
  usePageTitle('Chess')
  const [games,   setGames]   = useState<ChessGame[]>([])
  const [editing, setEditing] = useState<ChessGame | null>(null)
  const [tcFilter, setTcFilter] = useState<string | null>(null)
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [loadError, setLoadError] = useState(false)

  async function load() {
    setLoadError(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data, error } = await supabase.from('chess_games').select('*').eq('user_id', user.id).order('date', { ascending: false })
    if (error) { setLoadError(true); return }
    setGames(data ?? [])
  }
  useEffect(() => { load() }, [])

  const tcFiltered = tcFilter ? games.filter(g => g.time_control === tcFilter) : games
  const { search, setSearch, range, setRange, filtered } = useHistoryFilter(tcFiltered, ['opponent', 'opening', 'notes', 'time_control'])
  useEffect(() => { setVisible(PAGE_SIZE) }, [tcFilter, search, range])
  const wins     = filtered.filter(g => g.result === 'win').length
  const draws    = filtered.filter(g => g.result === 'draw').length
  const losses   = filtered.filter(g => g.result === 'loss').length
  const winRate  = filtered.length ? Math.round((wins / filtered.length) * 100) : 0

  const ratingData = [...games]
    .filter(g => g.rating_after != null)
    .reverse()
    .slice(-20)
    .map(g => ({ label: formatDate(g.date).slice(0, 6), rating: g.rating_after! }))

  const currentRating = ratingData.length ? ratingData[ratingData.length - 1].rating : null
  const peakRating    = ratingData.length ? Math.max(...ratingData.map(d => d.rating)) : null

  const streak = (() => { let s = 0; for (const g of games) { if (g.result === 'win') s++; else break } return s })()
  const usedControls = [...new Set(games.map(g => g.time_control))].filter(Boolean)
  const shown = filtered.slice(0, visible)

  return (
    <>
      <TopBar title="Chess" back backTo="/hobbies" />
      <PageWrapper>

        {/* Rating hero */}
        {currentRating && (
          <div className="rounded-2xl p-5 mb-4 text-center" style={{
            background: 'var(--accent-subtle)',
            border: '1px solid var(--accent-dim)',
          }}>
            <p className="section-label mb-1">Current Rating</p>
            <p style={{ fontSize: 52, fontWeight: 700, color: 'var(--accent)', lineHeight: 1 }}>
              {currentRating.toLocaleString()}
            </p>
            {peakRating && peakRating > currentRating && (
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Peak {peakRating.toLocaleString()}</p>
            )}
            {peakRating && peakRating === currentRating && (
              <p style={{ fontSize: 12, color: 'var(--warning)', marginTop: 4 }}>Personal best</p>
            )}
          </div>
        )}

        {/* Stat cards */}
        <div className="grid grid-cols-4 gap-2 mb-3">
          {[
            { label: 'Wins',     value: wins,    color: 'var(--green)' },
            { label: 'Draws',    value: draws,   color: 'var(--warning)' },
            { label: 'Losses',   value: losses,  color: 'var(--red)' },
            { label: 'Win %',    value: filtered.length ? `${winRate}%` : '—', color: 'var(--accent)' },
          ].map(s => (
            <div key={s.label} className="rounded-xl p-2 text-center" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-subtle)' }}>
              <p style={{ fontSize: 20, fontWeight: 700, color: s.color, fontFamily: 'var(--font-mono)', lineHeight: 1 }}>{s.value}</p>
              <p className="section-label mt-1">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Streak + summary */}
        {games.length > 0 && (
          <div className="rounded-xl px-4 py-3 mb-4 flex items-center justify-between" style={{ background: 'var(--accent-subtle)', border: '1px solid var(--accent-dim)' }}>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{games.length} games</span>
            {streak > 1 && (
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--green)' }}>{streak} win streak</span>
            )}
          </div>
        )}

        {/* Time control filter */}
        {usedControls.length > 1 && (
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 8, marginBottom: 12, scrollbarWidth: 'none' }}>
            {[null, ...usedControls].map(tc => (
              <button
                key={tc ?? 'all'}
                type="button"
                onClick={() => setTcFilter(tc)}
                style={{
                  flexShrink: 0, padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                  background: tcFilter === tc ? 'var(--accent)' : 'var(--input-bg)',
                  color: tcFilter === tc ? 'var(--base-bg)' : 'var(--text-secondary)',
                  border: `1px solid ${tcFilter === tc ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  cursor: 'pointer', transition: 'all 0.12s',
                }}
              >{tc ?? 'All'}</button>
            ))}
          </div>
        )}

        <LogChessPanel onLogged={load} />

        {/* Rating trend */}
        {ratingData.length >= 3 && (
          <Card className="mb-4">
            <p className="font-bold mb-3" style={{ fontSize: 15, color: 'var(--text-primary)' }}>Rating Trend</p>
            <ResponsiveContainer width="100%" height={150}>
              <AreaChart accessibilityLayer data={ratingData}>
                <defs>
                  <linearGradient id="chess-rating-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%"   stopColor="var(--accent)" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 6" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-tertiary)', fontSize: 11 }} axisLine={false} tickLine={false} width={36}
                  domain={['auto', 'auto']} />
                {peakRating && (
                  <ReferenceLine y={peakRating} stroke="color-mix(in srgb, var(--warning) 40%, transparent)" strokeDasharray="4 4"
                    label={{ value: 'Peak', fill: 'var(--warning)', fontSize: 11, position: 'insideTopRight' }} />
                )}
                <Tooltip contentStyle={ttStyle} formatter={(v: number) => [v, 'Rating']} />
                <Area
                  type="monotone" dataKey="rating" stroke="var(--accent)" strokeWidth={2.5} fill="url(#chess-rating-grad)"
                  dot={{ r: 3, fill: 'var(--accent)', strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </Card>
        )}

        {/* History */}
        {games.length > 5 && (
          <HistoryControls search={search} onSearch={setSearch} range={range} onRange={setRange} placeholder="Search opponent, opening, notes..." />
        )}
        {filtered.length > 0 && <p className="section-label mb-3">Game History</p>}
        {shown.map(g => (
          <Card key={g.id} className="flex items-center justify-between mb-2" style={{ padding: '12px 16px' }}>
            <div className="flex items-center gap-3">
              <div style={{
                width: 36, height: 36, borderRadius: 10, flexShrink: 0,
                background: `color-mix(in srgb, ${resultColor(g.result)} 14%, transparent)`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {g.result === 'win' ? <TrophyIcon size={16} color="var(--green)" /> : <ChessIcon size={16} color={resultColor(g.result)} />}
              </div>
              <div>
                <p style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600 }}>
                  {formatDate(g.date)}
                  <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--text-muted)' }}>{g.time_control}</span>
                  {g.color && <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--text-secondary)', background: 'var(--surface-2)', padding: '1px 5px', borderRadius: 4 }}>{g.color}</span>}
                </p>
                {g.opening && <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{g.opening}</p>}
                {g.opponent && <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>vs {g.opponent}</p>}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div style={{ textAlign: 'right' }}>
                <p style={{ fontSize: 14, fontWeight: 700, color: resultColor(g.result) }}>{resultLabel(g.result)}</p>
                {g.rating_after && <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{g.rating_after}</p>}
              </div>
              <button type="button" aria-label="Edit game" onClick={() => setEditing(g)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: 8, background: 'var(--input-bg)', border: 'none', cursor: 'pointer' }}>
                <EditIcon size={13} color="var(--text-muted)" />
              </button>
            </div>
          </Card>
        ))}

        {filtered.length > visible && (
          <button
            type="button"
            onClick={() => setVisible(v => v + LOAD_MORE)}
            className="w-full py-3 rounded-xl font-semibold mt-1"
            style={{ background: 'var(--input-bg)', color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)', fontSize: 14 }}
          >
            Show more ({filtered.length - visible} left)
          </button>
        )}

        {loadError && games.length === 0 && (
          <ErrorState
            icon={<ChessIcon size={56} color="var(--text-muted)" />}
            title="Could not load games"
            sub="Check your connection and try again."
            onRetry={load}
          />
        )}

        {!loadError && games.length === 0 && (
          <EmptyState
            icon={<ChessIcon size={56} color="var(--text-muted)" />}
            title="No games logged yet"
            sub="Log games and your rating to track your ELO progression over time."
          />
        )}

        {!loadError && games.length > 0 && filtered.length === 0 && (
          <p className="text-center py-8" style={{ color: 'var(--text-muted)', fontSize: 13 }}>No games match your search.</p>
        )}

        {editing && <EditChessModal game={editing} onClose={() => setEditing(null)} onSaved={load} />}
      </PageWrapper>
    </>
  )
}
