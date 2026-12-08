import { useEffect, useState, useCallback, useMemo } from 'react'
import { animateRipple } from '../lib/animations'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Card } from '../components/ui/Card'
import { Toast } from '../components/ui/Toast'
import { EditModal } from '../components/ui/EditModal'
import { ErrorState } from '../components/ui/ErrorState'
import { HistoryControls, useHistoryFilter } from '../components/ui/HistoryControls'
import { DesktopLogHeader, LogColumns } from '../components/logs/desktopLog'
import { DeskCard, DeskRow, DeskBars, DeskGlass, lastNDays } from '../components/logs/desktopCharts'
import { EditIcon, DropletIcon } from '../components/ui/Icon'
import { supabase } from '../lib/supabase'
import { enqueueWrite } from '../lib/offlineQueue'
import { deleteWithUndo } from '../lib/deleteWithUndo'
import { setPref } from '../lib/prefs'
import { getWaterGoal } from '../lib/dailyRing'
import { today as appToday, formatDate } from '../lib/utils'
import { useStore } from '../store/useStore'
import { usePageTitle } from '../hooks/usePageTitle'

const GOAL_LS_KEY     = 'youxp-water-goal-oz'
const QUICK_ADDS      = [8, 12, 16, 20, 24] // oz presets

interface WaterEntry { id: string; oz: number; created_at: string }
interface WaterLogRow { id: string; oz: number; created_at: string; date: string }
interface DayGroup { date: string; entries: WaterLogRow[]; totalOz: number }

// ── Water glass SVG ───────────────────────────────────────────────────────────

function WaterCup({ ozDrunk, goal }: { ozDrunk: number; goal: number }) {
  const fill = Math.min(1, ozDrunk / goal)
  const pct  = Math.round(fill * 100)

  // Trapezoid glass — wider at top, tapered at bottom
  const CW = 140, CH = 200
  const topL = 18, topR = 122    // top rim x coords
  const botL = 32, botR = 108    // bottom x coords (narrower)
  const rimY = 18, botY = 182    // y positions
  const cupH = botY - rimY

  // Interpolate x at a given y within the glass
  const taper = (y: number) => {
    const t = (y - rimY) / cupH
    return { l: topL + (botL - topL) * t, r: topR + (botR - topR) * t }
  }

  const waterTop = botY - cupH * fill
  const wt = taper(waterTop)

  const waterColor = fill >= 1 ? '#22d3ee' : fill >= 0.6 ? '#38bdf8' : fill >= 0.3 ? '#60c8f5' : '#7dd3fc'
  const accentStroke = fill >= 1 ? '#22d3ee' : '#38bdf8'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <svg viewBox={`0 0 ${CW} ${CH}`} style={{ width: 140, height: 200, userSelect: 'none', overflow: 'visible' }}>
        <defs>
          <linearGradient id="wc-water" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor={waterColor} stopOpacity={0.88} />
            <stop offset="100%" stopColor={waterColor} stopOpacity={0.60} />
          </linearGradient>
          <clipPath id="wc-clip">
            <polygon points={`${topL},${rimY} ${topR},${rimY} ${botR},${botY} ${botL},${botY}`} />
          </clipPath>
        </defs>

        {/* Empty glass interior */}
        <polygon
          points={`${topL},${rimY} ${topR},${rimY} ${botR},${botY} ${botL},${botY}`}
          style={{ fill: 'var(--surface-2)' }}
        />

        {/* Water fill */}
        {fill > 0 && (
          <polygon
            points={`${wt.l},${waterTop} ${wt.r},${waterTop} ${botR},${botY} ${botL},${botY}`}
            fill="url(#wc-water)"
            clipPath="url(#wc-clip)"
            style={{ transition: 'all 0.55s cubic-bezier(0.22,1,0.36,1)' }}
          />
        )}

        {/* Water surface shimmer */}
        {fill > 0 && fill < 1 && (
          <line
            x1={wt.l + 2} y1={waterTop}
            x2={wt.r - 2} y2={waterTop}
            stroke={waterColor} strokeWidth={1.5} strokeOpacity={0.7}
            strokeLinecap="round"
            style={{ transition: 'all 0.55s cubic-bezier(0.22,1,0.36,1)' }}
          />
        )}

        {/* Left highlight — blue tint, no rgba-white (works in light mode) */}
        <line
          x1={topL + 10} y1={rimY + 14}
          x2={botL + 7}  y2={botY - 14}
          stroke={waterColor} strokeWidth={3.5}
          strokeLinecap="round"
          strokeOpacity={fill > 0 ? 0.28 : 0.14}
          clipPath="url(#wc-clip)"
          style={{ transition: 'stroke-opacity 0.4s' }}
        />

        {/* Glass outline on top of water */}
        <polygon
          points={`${topL},${rimY} ${topR},${rimY} ${botR},${botY} ${botL},${botY}`}
          fill="none"
          stroke={fill >= 1 ? accentStroke : 'var(--border-strong)'}
          strokeWidth={fill >= 1 ? 2 : 1.75}
          style={{ transition: 'stroke 0.4s' }}
        />

        {/* Rim cap */}
        <line
          x1={topL} y1={rimY} x2={topR} y2={rimY}
          stroke={fill >= 1 ? accentStroke : 'var(--border-default)'}
          strokeWidth={2.5} strokeLinecap="round"
          style={{ transition: 'stroke 0.4s' }}
        />

        {/* Fill % inside glass */}
        <text
          x={CW / 2}
          y={fill > 0.15 ? waterTop + 22 : botY - 14}
          textAnchor="middle"
          fontSize={15} fontWeight="800"
          fill={fill > 0.18 ? 'var(--base-bg)' : 'var(--text-muted)'}
          fontFamily="Space Grotesk, system-ui, sans-serif"
          style={{ transition: 'all 0.5s ease' }}
        >
          {pct}%
        </text>
      </svg>

      {/* oz counter */}
      <div style={{ textAlign: 'center' }}>
        <p style={{
          fontSize: 30, fontWeight: 700, lineHeight: 1,
          color: fill >= 1 ? accentStroke : 'var(--text-primary)',
          transition: 'color 0.4s',
        }}>
          {ozDrunk.toFixed(0)}
          <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-tertiary)' }}>oz</span>
        </p>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>of {goal}oz goal</p>
        {fill >= 1 && (
          <p className="pop-in" style={{ fontSize: 12, color: accentStroke, fontWeight: 700, marginTop: 4 }}>
            Goal reached!
          </p>
        )}
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function Water() {
  usePageTitle('Water')
  const [entries,     setEntries]     = useState<WaterEntry[]>([])
  const [customOz,    setCustomOz]    = useState('')
  const [adding,      setAdding]      = useState(false)
  const [toast,       setToast]       = useState<string | null>(null)
  const [toastUndo,   setToastUndo]   = useState<(() => void) | undefined>(undefined)
  const [userId,      setUserId]      = useState<string | null>(null)
  const [loading,     setLoading]     = useState(true)
  const [loadError,   setLoadError]   = useState(false)
  const [editEntry,   setEditEntry]   = useState<WaterEntry | WaterLogRow | null>(null)
  const [editOz,      setEditOz]      = useState('')
  const [saving,      setSaving]      = useState(false)
  const [goalOz,      setGoalOz]      = useState<number>(getWaterGoal)
  const [editingGoal, setEditingGoal] = useState(false)
  const [goalInput,   setGoalInput]   = useState('')
  const [allEntries,   setAllEntries]   = useState<WaterLogRow[]>([])
  const [historyError, setHistoryError] = useState(false)
  const [visibleGroups, setVisibleGroups] = useState(10)
  const refreshXP       = useStore(s => s.refreshXP)
  const refreshActivity = useStore(s => s.refreshActivity)

  function saveGoal() {
    const v = parseInt(goalInput, 10)
    if (isFinite(v) && v > 0) {
      localStorage.setItem(GOAL_LS_KEY, String(v))
      setPref('waterGoalOz', v)
      setGoalOz(v)
    }
    setEditingGoal(false)
  }

  const todayStr = appToday()

  const load = useCallback(async () => {
    setLoadError(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    setUserId(user.id)
    const { data, error } = await supabase
      .from('water_log')
      .select('id, oz, created_at')
      .eq('user_id', user.id)
      .eq('date', todayStr)
      .order('created_at', { ascending: false })
    if (error) { setLoadError(true); setLoading(false); return }
    setEntries(data ?? [])
    setLoading(false)
  }, [todayStr])

  useEffect(() => { load() }, [load])

  const loadHistory = useCallback(async () => {
    setHistoryError(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data, error } = await supabase
      .from('water_log')
      .select('id, oz, created_at, date')
      .eq('user_id', user.id)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
    if (error) { setHistoryError(true); return }
    setAllEntries(data ?? [])
  }, [])

  useEffect(() => { loadHistory() }, [loadHistory])

  const totalOz = entries.reduce((s, e) => s + Number(e.oz), 0)

  const weekBars = useMemo(() => {
    const byDate: Record<string, number> = {}
    for (const e of allEntries) byDate[e.date] = (byDate[e.date] ?? 0) + Number(e.oz)
    return lastNDays(7, todayStr).map((d, i, arr) => ({ label: d.label, value: byDate[d.iso] ?? 0, highlight: i === arr.length - 1 }))
  }, [allEntries, todayStr])

  const { search: historySearch, setSearch: setHistorySearch, range: historyRange, setRange: setHistoryRange, filtered: historyFiltered } = useHistoryFilter(allEntries, [])

  const dayGroups = useMemo<DayGroup[]>(() => {
    const byDate: Record<string, WaterLogRow[]> = {}
    for (const e of historyFiltered) (byDate[e.date] ??= []).push(e)
    return Object.entries(byDate)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, dayEntries]) => ({
        date,
        entries: dayEntries,
        totalOz: dayEntries.reduce((s, e) => s + Number(e.oz), 0),
      }))
  }, [historyFiltered])

  async function addWater(oz: number) {
    if (!userId || oz <= 0 || adding) return
    if (oz > 200) { setToast('That is over 200oz in one entry. Check the number.'); setToastUndo(undefined); return }
    if (!navigator.onLine) {
      enqueueWrite('water_log', { user_id: userId, date: todayStr, oz })
      setToast('Saved offline - will sync when online'); setToastUndo(undefined)
      return
    }
    setAdding(true)
    const wasGoalMet = totalOz >= goalOz
    const { data: inserted, error } = await supabase.from('water_log').insert({ user_id: userId, date: todayStr, oz }).select('id').single()
    setAdding(false)
    if (error || !inserted) { setToast('Failed to log — try again'); setToastUndo(undefined); return }
    const insertedId = inserted.id
    setToastUndo(() => async () => {
      await supabase.from('water_log').delete().eq('id', insertedId)
      await load()
      loadHistory()
      refreshXP()
      refreshActivity()
    })
    const newTotal = totalOz + oz
    const goalJustMet = !wasGoalMet && newTotal >= goalOz
    if (goalJustMet) {
      setToast(newTotal >= 64 ? 'Daily goal reached! +50 XP' : 'Daily goal reached!')
      await refreshXP()
    } else {
      setToast(`+${oz}oz logged`)
    }
    refreshActivity()
    load()
    loadHistory()
  }

  async function deleteEntry(id: string) {
    const reload = () => { load(); loadHistory() }
    if (await deleteWithUndo('water_log', id, reload)) reload()
  }

  async function saveEdit() {
    if (!editEntry) return
    setSaving(true)
    const { error } = await supabase.from('water_log').update({ oz: parseFloat(editOz) || editEntry.oz }).eq('id', editEntry.id)
    setSaving(false)
    if (!error) { setEditEntry(null); load(); loadHistory() }
  }

  function formatTime(iso: string) {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  return (
    <>
      <TopBar title="Water" />
      <PageWrapper>

        <DesktopLogHeader title="Water" sub={`Goal ${goalOz} oz`} />

        <DeskRow marginTop={0}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <DeskCard pad={24}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
                <DeskGlass fill={goalOz > 0 ? totalOz / goalOz : 0} color="var(--cat-cardio)" />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 80, lineHeight: 0.9, letterSpacing: '-0.05em', color: 'var(--cat-cardio)' }}>{totalOz.toFixed(0)}</div>
                  <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>of {goalOz} oz</div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
                    {[8, 16, 24].map((oz, i) => (
                      <button
                        key={oz}
                        type="button"
                        disabled={adding}
                        onClick={() => addWater(oz)}
                        style={{ height: 46, padding: '0 16px', borderRadius: 23, border: 0, fontSize: 15, fontWeight: 700, cursor: 'pointer', background: i === 0 ? 'var(--accent)' : 'var(--text-primary)', color: i === 0 ? 'var(--color-ink)' : 'var(--surface-0)', opacity: adding ? 0.6 : 1 }}
                      >
                        +{oz}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-label={`Daily goal ${goalOz} ounces. Edit`}
                    onClick={() => { setGoalInput(String(goalOz)); setEditingGoal(true) }}
                    style={{ marginTop: 10, minHeight: 44, padding: 0, background: 'none', border: 0, fontWeight: 700, fontSize: 13, color: 'var(--text-secondary)', textDecoration: 'underline', cursor: 'pointer' }}
                  >
                    Edit daily goal
                  </button>
                </div>
              </div>
            </DeskCard>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <DeskCard label="This week">
              <DeskBars
                color="var(--cat-cardio)"
                goal={goalOz}
                ariaLabel="Water, last 7 days"
                data={weekBars}
              />
            </DeskCard>
          </div>
        </DeskRow>

        <LogColumns
          mainFirst
          sideOnlyDesktop
          main={<>
        <Card className="mb-3">
          <p className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Today</p>
          <p style={{ fontSize: 44, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.02em', color: 'var(--cat-cardio)' }}>
            {totalOz.toFixed(0)}<span className="font-mono" style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginLeft: 3 }}>/ {goalOz} oz</span>
          </p>
          <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', margin: '4px 0 10px' }}>
            {totalOz >= goalOz ? 'Goal reached' : `${Math.max(0, goalOz - totalOz).toFixed(0)} oz to go`}
          </p>
          <div style={{ height: 10, borderRadius: 5, background: 'var(--border-default)' }}>
            <div style={{ width: `${Math.min(100, goalOz > 0 ? (totalOz / goalOz) * 100 : 0)}%`, height: 10, borderRadius: 5, background: 'var(--cat-cardio)', transition: 'width 0.4s' }} />
          </div>
          <div className="flex items-center justify-between" style={{ marginTop: 14 }}>
            <div>
              <p className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Daily goal</p>
              <p className="font-mono" style={{ fontSize: 20, fontWeight: 700 }}>{goalOz} oz</p>
            </div>
            <button
              aria-label={`Daily goal ${goalOz} ounces. Tap to edit`}
              onClick={() => { setGoalInput(String(goalOz)); setEditingGoal(true) }}
              className="flex items-center gap-1.5"
              style={{ height: 44, padding: '0 18px', borderRadius: 22, border: '1.5px solid var(--text-primary)', background: 'transparent', color: 'var(--text-primary)', fontWeight: 700, fontSize: 15 }}
            >
              <EditIcon size={14} color="var(--text-primary)" /> Edit
            </button>
          </div>
        </Card>

        {/* Cup */}
        {!loading && (
          <div className="flex justify-center mb-6">
            <WaterCup ozDrunk={totalOz} goal={goalOz} />
          </div>
        )}

          </>}
          side={<>
        {/* Quick add buttons */}
        <Card className="mb-4">
          <p className="card-title mb-3">Quick Add</p>
          <div className="flex flex-wrap gap-2 mb-3">
            {QUICK_ADDS.map(oz => (
              <button
                key={oz}
                disabled={adding}
                onClick={(e) => {
                  addWater(oz)
                  const btn = e.currentTarget
                  const rect = btn.getBoundingClientRect()
                  animateRipple(btn, e.clientX - rect.left, e.clientY - rect.top)
                }}
                style={{
                  position: 'relative', overflow: 'hidden',
                  minHeight: 44, padding: '0 18px', borderRadius: 22, fontSize: 13, fontWeight: 700,
                  background: oz === QUICK_ADDS[0] ? 'var(--cat-cardio)' : 'transparent',
                  border: `1.5px solid ${oz === QUICK_ADDS[0] ? 'var(--cat-cardio)' : 'var(--border-default)'}`,
                  color: oz === QUICK_ADDS[0] ? 'var(--surface-0)' : 'var(--text-primary)',
                  cursor: adding ? 'default' : 'pointer', transition: 'all 0.12s ease',
                  opacity: adding ? 0.6 : 1,
                }}
              >
                +{oz}oz
              </button>
            ))}
          </div>

          {/* Custom amount */}
          <div className="flex gap-2">
            <input
              type="number"
              placeholder="Custom oz..."
              value={customOz}
              onChange={e => setCustomOz(e.target.value)}
              className="flex-1 px-3 outline-none text-sm font-mono"
              style={{ height: 48, borderRadius: 12, color: 'var(--text-primary)', background: 'var(--input-bg)', border: '1.5px solid var(--border-default)' }}
            />
            <button
              onClick={() => { addWater(parseFloat(customOz) || 0); setCustomOz('') }}
              disabled={!customOz || parseFloat(customOz) <= 0 || adding}
              style={{
                width: 96, height: 48, borderRadius: 24, fontSize: 15, fontWeight: 700,
                background: 'var(--cat-cardio)', border: 0,
                color: 'var(--surface-0)', cursor: 'pointer', opacity: customOz && parseFloat(customOz) > 0 ? 1 : 0.4,
              }}
            >
              Add
            </button>
          </div>
        </Card>

        {/* Today's log */}
        {entries.length > 0 && (
          <div>
            <p className="card-title mb-3">Today's Log</p>
            {entries.map(e => (
              <Card key={e.id} className="flex items-center justify-between mb-2" style={{ padding: '12px 16px' }}>
                <div className="flex items-center gap-3">
                  <DropletIcon size={18} color="var(--accent)" />
                  <div>
                    <p className="font-bold" style={{ color: 'var(--accent)', fontSize: 15 }}>{Number(e.oz).toFixed(0)}oz</p>
                    <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{formatTime(e.created_at)}</p>
                  </div>
                </div>
                <button
                  onClick={() => { setEditEntry(e); setEditOz(String(e.oz)) }}
                  aria-label="Edit entry"
                  style={{
                    width: 28, height: 28, borderRadius: 8, flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'var(--input-bg)', border: 'none', cursor: 'pointer',
                  }}
                >
                  <EditIcon size={13} color="var(--text-muted)" />
                </button>
              </Card>
            ))}
          </div>
        )}

        {loadError && entries.length === 0 && (
          <ErrorState
            icon={<DropletIcon size={56} color="var(--text-muted)" />}
            title="Could not load today's log"
            sub="Check your connection and try again."
            onRetry={load}
          />
        )}

        {!loadError && entries.length === 0 && !loading && (
          <div style={{ textAlign: 'center', padding: '32px 0' }}>
            <DropletIcon size={36} color="var(--text-muted)" />
            <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-muted)' }}>No water logged yet today</p>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Tap a quick add button to get started</p>
          </div>
        )}

          </>}
        />

        {/* History */}
        <div className="mt-5">
          <p className="card-title mb-3">History</p>

          {historyError && allEntries.length === 0 && (
            <ErrorState
              icon={<DropletIcon size={56} color="var(--text-muted)" />}
              title="Could not load history"
              sub="Check your connection and try again."
              onRetry={loadHistory}
            />
          )}

          {!historyError && allEntries.length === 0 && (
            <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-muted)', padding: '16px 0' }}>
              No water history yet.
            </p>
          )}

          {allEntries.length > 0 && (
            <>
              <HistoryControls search={historySearch} onSearch={setHistorySearch} range={historyRange} onRange={setHistoryRange} placeholder="Search history..." />

              {dayGroups.length === 0 && (
                <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-muted)', padding: '20px 0' }}>
                  No entries match your filters.
                </p>
              )}

              <div className="flex flex-col gap-3">
                {dayGroups.slice(0, visibleGroups).map(g => (
                  <Card key={g.date} noPadding>
                    <div className="flex items-center justify-between" style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-faint)' }}>
                      <div className="flex items-center gap-2">
                        <DropletIcon size={14} color="var(--accent)" />
                        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{formatDate(g.date)}</span>
                      </div>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-tertiary)' }}>
                        {g.totalOz.toFixed(0)}oz
                      </span>
                    </div>
                    <div className="flex flex-col">
                      {g.entries.map(e => (
                        <button
                          key={e.id}
                          onClick={() => { setEditEntry(e); setEditOz(String(e.oz)) }}
                          className="flex items-center justify-between text-left"
                          style={{ padding: '8px 14px', background: 'none', border: 'none', cursor: 'pointer' }}
                        >
                          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{formatTime(e.created_at)}</span>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-tertiary)', flexShrink: 0, marginLeft: 8 }}>
                            {Number(e.oz).toFixed(0)}oz
                          </span>
                        </button>
                      ))}
                    </div>
                  </Card>
                ))}
              </div>

              {dayGroups.length > visibleGroups && (
                <button
                  type="button"
                  onClick={() => setVisibleGroups(v => v + 20)}
                  className="w-full py-3 rounded-xl font-semibold mt-3"
                  style={{ background: 'var(--input-bg)', color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)', fontSize: 14 }}
                >
                  Show more
                </button>
              )}
            </>
          )}
        </div>

      </PageWrapper>
      {toast && <Toast message={toast} onUndo={toastUndo} onDone={() => { setToast(null); setToastUndo(undefined) }} />}
      {editEntry && (
        <EditModal
          title={`Edit — ${formatTime(editEntry.created_at)}`}
          onClose={() => setEditEntry(null)}
          onDelete={() => { deleteEntry(editEntry.id); setEditEntry(null) }}
          onSave={saveEdit}
          saving={saving}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Amount (oz)</label>
            <input
              type="number" value={editOz} onChange={e => setEditOz(e.target.value)}
              style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 12px', color: 'var(--text-primary)', fontSize: 16, width: '100%' }}
            />
          </div>
        </EditModal>
      )}
      {editingGoal && (
        <EditModal
          title="Set Daily Goal"
          onClose={() => setEditingGoal(false)}
          onSave={saveGoal}
          saving={false}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Daily goal (oz)</label>
            <input
              type="number" value={goalInput} onChange={e => setGoalInput(e.target.value)}
              placeholder="e.g. 64"
              autoFocus
              style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 12px', color: 'var(--text-primary)', fontSize: 16, width: '100%' }}
            />
            <p style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Your goal drives the ring and this page. The +50 XP bonus is always earned at 64oz so levels stay comparable.
            </p>
          </div>
        </EditModal>
      )}
    </>
  )
}
