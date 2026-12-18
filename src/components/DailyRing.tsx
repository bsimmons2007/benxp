import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useStore } from '../store/useStore'
import { useNavStore } from '../store/useNavStore'
import { today } from '../lib/utils'
import { computeRing, loadRingSegments, getWaterGoal, markRestDay, unmarkRestDay, REST_DAYS_PER_WEEK, type RingSegment } from '../lib/dailyRing'
import { XP_RATES } from '../lib/xp'
import { getPref } from '../lib/prefs'
import { Toast } from './ui/Toast'
import { Confetti } from './ui/Confetti'
import { playGoalComplete } from '../lib/sounds'
import { CheckIcon, MoonIcon, DropletIcon, DumbbellIcon, FlameIcon, BrainIcon, UtensilsIcon, type IconComponent } from './ui/Icon'
import { usualMeals } from '../lib/mealQuick'
import { toDisplayDistance, distanceLabel } from '../lib/units'

const R = 46
const CIRC = 2 * Math.PI * R

const SEG_META: Record<RingSegment, { label: string; Icon: IconComponent; color: string }> = {
  sleep: { label: 'Sleep', Icon: MoonIcon,     color: 'var(--cat-sleep)' },
  water: { label: 'Water', Icon: DropletIcon,  color: 'var(--cat-wellness)' },
  mood:  { label: 'Mood',  Icon: BrainIcon,    color: 'var(--cat-mood)' },
  move:  { label: 'Move',  Icon: DumbbellIcon, color: 'var(--accent)' },
  fuel:  { label: 'Meals',  Icon: UtensilsIcon, color: 'var(--cat-nutrition, var(--cat-mood))' },
}

const chip: React.CSSProperties = {
  padding: '0 14px', minHeight: 44, borderRadius: 22, fontSize: 13, fontWeight: 700, cursor: 'pointer',
  background: 'transparent', border: '1.5px solid var(--text-primary)', color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center',
}

export function DailyRing() {
  const rawRows         = useStore(s => s.rawRows)
  const refreshXP       = useStore(s => s.refreshXP)
  const refreshActivity = useStore(s => s.refreshActivity)
  const openQuickLog    = useNavStore(s => s.openQuickLog)
  const [busy, setBusy]   = useState(false)
  const busyRef = useRef(false)
  const [toast, setToast] = useState<{ id?: number; msg: string; undo?: () => void; kind?: 'xp' | 'pr' | 'silent' } | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const [restTick, setRestTick] = useState(0)
  const wasClosed = useRef<boolean | null>(null)

  const calm = getPref<boolean>('ringCalm', false)
  const todayStr = today()
  const ring = useMemo(
    () => rawRows ? computeRing(rawRows, todayStr, loadRingSegments()) : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rawRows, todayStr, restTick],
  )
  const closedNow = ring?.today.closed ?? null
  useEffect(() => {
    if (closedNow === null) return
    if (wasClosed.current === false && closedNow) {
      if (!getPref<boolean>('ringCalm', false)) {
        setCelebrate(true)
        playGoalComplete()
      }
      setToast({ id: Date.now(), msg: getPref<boolean>('ringCalm', false) ? 'Ring closed' : `Ring closed! +${XP_RATES.ring_day} XP bonus`, kind: 'silent' })
    }
    wasClosed.current = closedNow
  }, [closedNow])

  if (!ring) return null

  const { today: t, segments, current, best } = ring
  const n = segments.length
  const gap = n > 1 ? 6 : 0
  const arc = CIRC / n - gap
  const doneCount = segments.filter(s => t[s] >= 1).length

  async function insert(table: string, extra: Record<string, unknown>, msg: string, kind?: 'xp' | 'pr' | 'silent') {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { busyRef.current = false; setBusy(false); return }
    const { data, error } = await supabase.from(table)
      .insert({ user_id: user.id, date: todayStr, ...extra }).select('id').single()
    busyRef.current = false
    setBusy(false)
    if (error || !data) { setToast({ id: Date.now(), msg: 'Could not save. Try again.', kind: 'silent' }); return }
    const id = data.id as string
    setToast({
      id: Date.now(), msg, kind,
      undo: async () => { await supabase.from(table).delete().eq('id', id); await refreshXP([table]); refreshActivity() },
    })
    await refreshXP([table]); refreshActivity()
  }

  const logSleep = (h: number) => insert('sleep_log', { hours_slept: h },
    `+${XP_RATES.sleep_log + (h >= 7 ? XP_RATES.sleep_quality_bonus : 0)} XP · ${h}h sleep`)
  const lastCardio = (rawRows?.cardioRows ?? []).reduce<{ date: string; distance_miles: number; activity: string } | null>(
    (best, r) => (!best || r.date > best.date ? r : best), null)
  const CARDIO_RATE: Record<string, number> = {
    run: XP_RATES.cardio_run_per_mile, bike: XP_RATES.cardio_bike_per_mile,
    swim: XP_RATES.cardio_swim_per_mile, walk: XP_RATES.cardio_walk_per_mile,
  }
  const repeatCardio = () => {
    if (!lastCardio) return
    const m = Number(lastCardio.distance_miles)
    const xp = Math.round(m * (CARDIO_RATE[lastCardio.activity] ?? XP_RATES.cardio_per_mile))
    insert('cardio_sessions', { activity: lastCardio.activity, distance_miles: m }, `+${xp} XP · ${toDisplayDistance(m)} ${distanceLabel()} ${lastCardio.activity}`)
  }
  const usuals = usualMeals(rawRows?.mealRows ?? [], 2)
  const logUsual = (u: typeof usuals[number]) => {
    const hr = new Date().getHours()
    const meal_type = hr < 11 ? 'Breakfast' : hr < 15 ? 'Lunch' : hr < 21 ? 'Dinner' : 'Snack'
    return insert('meals', { meal_type, name: u.name, calories: u.calories, protein_g: u.protein_g, carbs_g: u.carbs_g, fat_g: u.fat_g }, `+${XP_RATES.meal_logged} XP · ${u.name}`)
  }
  const logMood = (score: number) => insert('mood_log', { mood: score }, `+${XP_RATES.mood_log} XP · Mood ${score}/10`)
  const toggleRest = () => {
    if (ring?.today.rest) { unmarkRestDay(todayStr); setRestTick(x => x + 1); return }
    if (markRestDay(todayStr) === 'capped') {
      setToast({ id: Date.now(), msg: `Rest days are limited to ${REST_DAYS_PER_WEEK} per week`, kind: 'silent' })
      return
    }
    setRestTick(x => x + 1)
  }
  const logWater = (oz: number) => insert('water_log', { oz }, `+${oz}oz · ${Math.round(t.waterOz + oz)}/${getWaterGoal()}oz`, 'silent')

  return (
    <div data-tutorial="daily-ring" className="mb-4" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 16 }}>
      <div className="flex items-center gap-4">
        <div style={{ position: 'relative', width: 112, height: 112, flexShrink: 0 }}>
          <svg viewBox="0 0 112 112" width="112" height="112" aria-hidden="true">
            {segments.map((s, i) => {
              const start = (360 / n) * i - 90 + (gap / CIRC) * 180
              const common = { cx: 56, cy: 56, r: R, fill: 'none', strokeWidth: 10, strokeLinecap: 'round' as const }
              const rot = `rotate(${start} 56 56)`
              return (
                <g key={s} transform={rot}>
                  <circle {...common} stroke="var(--border-default)" strokeDasharray={`${arc} ${CIRC}`} />
                  <circle {...common} stroke={SEG_META[s].color}
                    strokeDasharray={`${arc * Math.min(1, t[s])} ${CIRC}`}
                    style={{ transition: 'stroke-dasharray 0.6s ease' }} />
                </g>
              )
            })}
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            {t.closed
              ? <CheckIcon size={30} color="var(--green)" />
              : <span className="font-mono" style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-primary)' }}>{doneCount}/{n}</span>}
          </div>
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 22, lineHeight: 1.15, fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--text-primary)' }}>
            {t.closed ? 'Day closed' : `${doneCount} of ${n} closed`}
          </p>
          <p className="flex items-center gap-1.5" style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 3 }}>
            <FlameIcon size={13} color={current > 0 ? 'var(--accent)' : 'var(--text-disabled)'} />
            <span className="font-mono">Ring streak: {current} {current === 1 ? 'day' : 'days'}</span>
            {best > current && <span className="font-mono" style={{ color: 'var(--text-muted)' }}> - best {best}</span>}
          </p>
          {!calm && (t.closed
            ? <p className="font-mono" style={{ fontSize: 11, color: 'var(--green)', marginTop: 4 }}>+{XP_RATES.ring_day} XP bonus earned</p>
            : <p className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Close it for +{XP_RATES.ring_day} XP</p>)}
        </div>
      </div>

      <div style={{ marginTop: 10 }}>
        {segments.map(s => {
          const { label, Icon, color } = SEG_META[s]
          const done = t[s] >= 1
          return (
            <div key={s} className="flex items-center gap-3" style={{ minHeight: 64, flexWrap: 'wrap', borderBottom: '1px solid var(--border-default)', padding: '6px 0' }}>
              <span style={{
                width: 40, height: 40, borderRadius: 13, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: done ? 'var(--green)' : color,
              }}>
                <Icon size={20} color="var(--surface-1)" />
              </span>
              <div style={{ flex: 1, minWidth: 90 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{label}</div>
                <div className="font-mono" style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>
                  {s === 'sleep' && (t.sleepHours != null ? `Logged, ${t.sleepHours}h` : 'Not logged')}
                  {s === 'water' && `${Math.round(t.waterOz)} of ${getWaterGoal()} oz`}
                  {s === 'mood' && (done ? 'Logged' : 'Not logged')}
                  {s === 'fuel' && `${t.meals} of 3 meals`}
                  {s === 'move' && (t.rest ? 'Rest day' : done ? 'Done' : 'Any workout or sport')}
                </div>
              </div>
              {done && (
                <span style={{ width: 30, height: 30, borderRadius: 15, background: 'var(--green)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckIcon size={16} color="var(--surface-1)" />
                </span>
              )}
              {!done && s === 'sleep' && (
                <div className="flex gap-1.5" style={{ marginLeft: 'auto' }}>
                  {[5, 6, 7, 8].map(h => (
                    <button key={h} type="button" disabled={busy} onClick={() => logSleep(h)} className="font-mono" style={chip} aria-label={`Log ${h} hours of sleep`}>{h}h</button>
                  ))}
                </div>
              )}
              {!done && s === 'water' && (
                <div className="flex gap-1.5" style={{ marginLeft: 'auto' }}>
                  {[8, 16, 24].map(oz => (
                    <button key={oz} type="button" disabled={busy} onClick={() => logWater(oz)} className="font-mono" style={chip} aria-label={`Add ${oz} ounces of water`}>+{oz}</button>
                  ))}
                </div>
              )}
              {!done && s === 'mood' && (
                <div className="flex gap-1.5" style={{ marginLeft: 'auto' }}>
                  {[2, 4, 7, 9].map(v => (
                    <button key={v} type="button" disabled={busy} onClick={() => logMood(v)} className="font-mono" style={chip} aria-label={`Log mood ${v} out of 10`}>{v}</button>
                  ))}
                </div>
              )}
              {!done && s === 'fuel' && (
                <div className="flex gap-1.5" style={{ marginLeft: 'auto', flexWrap: 'wrap' }}>
                  {usuals.map(u => (
                    <button key={u.name + u.calories} type="button" disabled={busy} onClick={() => logUsual(u)} className="font-mono" style={chip} aria-label={`Log ${u.name} again`}>{u.name.length > 14 ? u.name.slice(0, 13) + '...' : u.name}</button>
                  ))}
                  <Link to="/nutrition" className="font-mono" style={{ ...chip, textDecoration: 'none' }}>Log meal</Link>
                </div>
              )}
              {s === 'move' && t.rest && (
                <button type="button" onClick={toggleRest} className="font-mono" style={{ ...chip, marginLeft: 'auto' }}>Undo rest</button>
              )}
              {!done && s === 'move' && (
                <div className="flex gap-1.5" style={{ marginLeft: 'auto' }}>
                  <Link to="/lifting" className="font-mono" style={{ ...chip, textDecoration: 'none' }}>Lift</Link>
                  {lastCardio && Number(lastCardio.distance_miles) > 0 && (
                    <button type="button" disabled={busy} onClick={repeatCardio} className="font-mono" style={chip}
                      aria-label={`Repeat last ${lastCardio.activity} of ${toDisplayDistance(Number(lastCardio.distance_miles))} ${distanceLabel() === 'km' ? 'kilometers' : 'miles'}`}>
                      {lastCardio.activity} {toDisplayDistance(Number(lastCardio.distance_miles))}{distanceLabel()}
                    </button>
                  )}
                  <button type="button" onClick={() => openQuickLog('cardio')} className="font-mono" style={chip}>Cardio</button>
                  <button type="button" onClick={toggleRest} className="font-mono" style={chip}
                    aria-label={`Take a rest day, ${ring.restLeft} left this week`}>Rest ({ring.restLeft})</button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="font-mono" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
        <Link to="/settings" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, fontSize: 13, fontWeight: 600, color: 'var(--accent)', textDecoration: 'none' }}>Edit segments</Link>
      </div>

      {celebrate && <Confetti onDone={() => setCelebrate(false)} />}
      {toast && <Toast key={toast.id} message={toast.msg} kind={toast.kind} onUndo={toast.undo} onDone={() => setToast(null)} />}
    </div>
  )
}
