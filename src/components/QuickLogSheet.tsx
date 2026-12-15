import { fromDisplayDistance, distanceLabel, getDistanceUnit } from '../lib/units'
import { useEffect, useMemo, useRef, useState } from 'react'
import './overlays/desktopOverlays.css'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useStore } from '../store/useStore'
import { XP_RATES } from '../lib/xp'
import { today, localDateStr } from '../lib/utils'
import { getWaterGoal } from '../lib/dailyRing'
import { getLastUsed, setLastUsed } from '../lib/lastUsed'
import { playXPGain, playPR } from '../lib/sounds'
import { enqueueWrite } from '../lib/offlineQueue'
import { Toast } from './ui/Toast'
import { useModal } from '../hooks/useModal'
import {
  DumbbellIcon, RunIcon, MoonIcon, BrainIcon, DropletIcon, BookIcon,
  GamepadIcon, BasketballIcon, TargetIcon, PoolIcon, TableTennisIcon,
  VolleyballIcon, SpikeballIcon, ChessIcon, GolfIcon, DiscIcon,
  MountainIcon, SkateIcon, ChevronRightIcon, ChevronLeftIcon, CloseIcon, UtensilsIcon,
  type IconComponent,
} from './ui/Icon'

// ── Activity registry ─────────────────────────────────────────────
// `kind` drives which inline form renders. `link` activities navigate out.

type ActivityKind = 'water' | 'mood' | 'sleep' | 'cardio' | 'winloss' | 'skate' | 'hiking' | 'nutrition' | 'link'

interface QuickActivity {
  id: string
  label: string
  Icon: IconComponent
  color: string
  kind: ActivityKind
  /** table + latest-date detection key in rawRows for recency sorting */
  recencyDates?: () => string[]
  /** for winloss: table + which win column + optional selectField */
  table?: string
  /** navigate target for link kind (and the "log full" fallback) */
  to?: string
  /** win-loss reward */
  winXP?: (win: boolean) => number
  /** optional dropdown for winloss (game type) */
  select?: { key: string; label: string; options: string[] }
  /** whether the winloss table stores result as `win` boolean */
  buildInsert?: (win: boolean, sel: string, myScore: string, oppScore: string) => Record<string, unknown>
  scores?: boolean
}

const CARDIO_TYPES = [
  { key: 'run',  label: 'Run',  rate: XP_RATES.cardio_run_per_mile },
  { key: 'bike', label: 'Bike', rate: XP_RATES.cardio_bike_per_mile },
  { key: 'swim', label: 'Swim', rate: XP_RATES.cardio_swim_per_mile },
  { key: 'walk', label: 'Walk', rate: XP_RATES.cardio_walk_per_mile },
]

const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snack']

export function useQuickActivities(): QuickActivity[] {
  const rawRows = useStore(s => s.rawRows)

  return useMemo(() => {
    const r = rawRows
    const dates = (arr: { date: string }[] | undefined) => (arr ?? []).map(x => x.date)

    // Wellness basics — always present.
    const base: QuickActivity[] = [
      { id: 'sleep', label: 'Sleep', Icon: MoonIcon, color: 'var(--cat-sleep)', kind: 'sleep',
        recencyDates: () => dates(r?.sleepRows) },
      { id: 'water', label: 'Water', Icon: DropletIcon, color: 'var(--cat-wellness)', kind: 'water',
        recencyDates: () => dates(r?.waterRows) },
      { id: 'mood', label: 'Mood', Icon: BrainIcon, color: 'var(--cat-mood)', kind: 'mood',
        recencyDates: () => dates(r?.moodRows) },
      { id: 'nutrition', label: 'Meal', Icon: UtensilsIcon, color: 'var(--cat-wellness)', kind: 'nutrition',
        recencyDates: () => dates(r?.mealRows) },
      { id: 'cardio', label: 'Cardio', Icon: RunIcon, color: 'var(--cat-cardio)', kind: 'cardio',
        recencyDates: () => dates(r?.cardioRows) },
      { id: 'lifting', label: 'Lifting', Icon: DumbbellIcon, color: 'var(--accent)', kind: 'link', to: '/lifting',
        recencyDates: () => dates(r?.liftingRows) },
    ]

    // Optional — only shown if the user has data for them.
    const optional: (QuickActivity & { has: boolean })[] = [
      { id: 'books', label: 'Books', Icon: BookIcon, color: 'var(--cat-books)', kind: 'link', to: '/books',
        has: (r?.bookRows?.length ?? 0) > 0, recencyDates: () => (r?.bookRows ?? []).map(b => b.date_finished ?? '').filter(Boolean) },
      { id: 'skate', label: 'Skate', Icon: SkateIcon, color: 'var(--cat-cardio)', kind: 'skate',
        has: (r?.skateRows?.length ?? 0) > 0, recencyDates: () => dates(r?.skateRows) },
      { id: 'hiking', label: 'Hiking', Icon: MountainIcon, color: 'var(--cat-wellness)', kind: 'hiking',
        has: (r?.hikeRows?.length ?? 0) > 0, recencyDates: () => dates(r?.hikeRows) },
      { id: 'fortnite', label: 'Fortnite', Icon: GamepadIcon, color: 'var(--cat-gaming)', kind: 'winloss',
        table: 'fortnite_games', to: '/fortnite',
        select: { key: 'mode', label: 'Mode', options: ['Solos', 'Duos', 'Trios', 'Squads'] },
        winXP: w => (w ? XP_RATES.fortnite_win : 0),
        buildInsert: (w, sel) => ({ win: w, mode: sel, kills: 0, is_ranked: false, rank_name: null }),
        has: (r?.gameRows?.length ?? 0) > 0, recencyDates: () => dates(r?.gameRows) },
      { id: 'basketball', label: 'Hoops', Icon: BasketballIcon, color: 'var(--cat-sports)', kind: 'link', to: '/basketball',
        has: (r?.bbRows?.length ?? 0) > 0, recencyDates: () => dates(r?.bbRows) },
      { id: 'pickleball', label: 'Pickleball', Icon: TargetIcon, color: 'var(--cat-sports)', kind: 'winloss',
        table: 'pickleball_games', to: '/pickleball',
        select: { key: 'game_type', label: 'Game Type', options: ['Singles', 'Doubles'] }, scores: true,
        winXP: w => XP_RATES.pickleball_game + (w ? XP_RATES.pickleball_win : 0),
        buildInsert: (w, sel, my, opp) => ({ win: w, game_type: sel, my_score: my ? parseInt(my) : null, opp_score: opp ? parseInt(opp) : null }),
        has: (r?.pbRows?.length ?? 0) > 0, recencyDates: () => dates(r?.pbRows) },
      { id: 'pool', label: 'Pool', Icon: PoolIcon, color: 'var(--cat-sports)', kind: 'winloss',
        table: 'pool_games', to: '/pool',
        select: { key: 'game_type', label: 'Game Type', options: ['8-Ball', '9-Ball', 'Straight'] },
        winXP: w => XP_RATES.pool_game + (w ? XP_RATES.pool_win : 0),
        buildInsert: (w, sel) => ({ win: w, game_type: sel, break_and_run: false }),
        has: (r?.poolRows?.length ?? 0) > 0, recencyDates: () => dates(r?.poolRows) },
      { id: 'table_tennis', label: 'Table Tennis', Icon: TableTennisIcon, color: 'var(--cat-sports)', kind: 'winloss',
        table: 'table_tennis_games', to: '/table-tennis', scores: true,
        select: { key: 'game_type', label: 'Game Type', options: ['Singles', 'Doubles'] },
        winXP: w => XP_RATES.table_tennis_game + (w ? XP_RATES.table_tennis_win : 0),
        buildInsert: (w, sel, my, opp) => ({ win: w, game_type: sel, my_score: my ? parseInt(my) : null, opp_score: opp ? parseInt(opp) : null }),
        has: (r?.ttRows?.length ?? 0) > 0, recencyDates: () => dates(r?.ttRows) },
      { id: 'volleyball', label: 'Volleyball', Icon: VolleyballIcon, color: 'var(--cat-sports)', kind: 'winloss',
        table: 'volleyball_sessions', to: '/volleyball',
        select: { key: 'format', label: 'Format', options: ['Indoor', 'Sand'] },
        winXP: w => XP_RATES.volleyball_game + (w ? XP_RATES.volleyball_win : 0),
        buildInsert: (w, sel) => ({ win: w, format: sel }),
        has: (r?.vbRows?.length ?? 0) > 0, recencyDates: () => dates(r?.vbRows) },
      { id: 'spikeball', label: 'Spikeball', Icon: SpikeballIcon, color: 'var(--cat-sports)', kind: 'winloss',
        table: 'spikeball_games', to: '/spikeball', scores: true,
        winXP: w => XP_RATES.spikeball_game + (w ? XP_RATES.spikeball_win : 0),
        buildInsert: (w, _sel, my, opp) => ({ win: w, my_score: my ? parseInt(my) : null, opp_score: opp ? parseInt(opp) : null }),
        has: (r?.sbRows?.length ?? 0) > 0, recencyDates: () => dates(r?.sbRows) },
      { id: 'chess', label: 'Chess', Icon: ChessIcon, color: 'var(--cat-sports)', kind: 'winloss',
        table: 'chess_games', to: '/chess',
        select: { key: 'time_control', label: 'Time Control', options: ['Bullet', 'Blitz', 'Rapid', 'Classical'] },
        winXP: w => XP_RATES.chess_game + (w ? XP_RATES.chess_win : 0),
        buildInsert: (w, sel) => ({ result: w ? 'win' : 'loss', time_control: sel }),
        has: (r?.chessRows?.length ?? 0) > 0, recencyDates: () => dates(r?.chessRows) },
      { id: 'golf', label: 'Golf', Icon: GolfIcon, color: 'var(--cat-sports)', kind: 'link', to: '/golf',
        has: (r?.golfRows?.length ?? 0) > 0, recencyDates: () => dates(r?.golfRows) },
      { id: 'disc_golf', label: 'Disc Golf', Icon: DiscIcon, color: 'var(--cat-sports)', kind: 'link', to: '/disc-golf',
        has: (r?.dgRows?.length ?? 0) > 0, recencyDates: () => dates(r?.dgRows) },
    ]

    // Daily basics keep a fixed order (muscle memory); only optional activities sort by recency.
    const list = optional.filter(o => o.has)

    // Sort: most-recently-logged activities first, then the rest.
    const lastDate = (a: QuickActivity) => {
      const ds = a.recencyDates?.() ?? []
      return ds.length ? ds.reduce((m, d) => (d > m ? d : m), '') : ''
    }
    return [...base, ...list.sort((a, b) => lastDate(b).localeCompare(lastDate(a)))]
  }, [rawRows])
}

// ── Result segmented control (matches GameLogPage) ─────────────────
function ResultPick({ value, onChange }: { value: boolean | null; onChange: (w: boolean) => void }) {
  const opts: { win: boolean; label: string; color: string }[] = [
    { win: true,  label: 'Win',  color: 'var(--green)' },
    { win: false, label: 'Loss', color: 'var(--red)' },
  ]
  return (
    <div className="flex gap-2">
      {opts.map(o => {
        const active = value === o.win
        return (
          <button
            key={o.label}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.win)}
            style={{
              flex: 1, textAlign: 'center', padding: '10px 4px', borderRadius: 10, cursor: 'pointer',
              background: active ? `color-mix(in srgb, ${o.color} 15%, transparent)` : 'var(--input-bg)',
              border: `1px solid ${active ? o.color : 'var(--border)'}`,
              color: active ? o.color : 'var(--text-muted)',
              fontWeight: active ? 700 : 500, fontSize: 13, transition: 'all 0.15s',
            }}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  background: 'var(--input-bg)', border: '1px solid var(--border)',
  color: 'var(--text-primary)', borderRadius: 10, padding: '10px 12px',
  fontSize: 14, outline: 'none', width: '100%',
}
const labelCls = 'section-label'

// ── Inline form per activity ───────────────────────────────────────
function InlineForm({ act, onSaved }: { act: QuickActivity; onSaved: (msg: string, undo: (() => Promise<void>) | undefined, isPR: boolean, keepOpen?: boolean) => void }) {
  const rawRows         = useStore(s => s.rawRows)
  const refreshXP       = useStore(s => s.refreshXP)
  const refreshActivity = useStore(s => s.refreshActivity)

  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const [showDetails, setShowDetails] = useState(false)

  // Shared field state
  const [resultState, setResult]     = useState<boolean | null>(null)
  const [sel, setSel]           = useState(() => act.select ? getLastUsed(`${act.id}-${act.select.key}`, act.select.options[0]) : '')
  const [myScore, setMyScore]   = useState('')
  const [oppScore, setOppScore] = useState('')
  const [notes, setNotes]       = useState('')
  const [miles, setMiles]       = useState('')
  const [cardioType, setCardioType] = useState(() => getLastUsed('cardio-type', 'run'))
  const [hours, setHours]       = useState('')
  const [bedtime, setBedtime]   = useState('')
  const [wake, setWake]         = useState('')
  const [mealType, setMealType] = useState(() => getLastUsed('meal_type', 'Lunch'))
  const [calories, setCalories] = useState('')
  const [mealName, setMealName] = useState('')
  const [customOz, setCustomOz] = useState('')
  const [moodPick, setMoodPick] = useState<number | null>(null)
  const [sleepDay, setSleepDay] = useState<'today' | 'yesterday'>('today')
  const [protein, setProtein]   = useState('')
  const [carbs, setCarbs]       = useState('')
  const [fat, setFat]           = useState('')

  async function withUser(fn: (uid: string) => Promise<void>) {
    if (savingRef.current) return
    savingRef.current = true
    setSaving(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await fn(user.id)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  function finish(msg: string, table: string, id: string, isPR: boolean, keepOpen = false) {
    const undo = async () => {
      await supabase.from(table).delete().eq('id', id)
      await refreshXP([table]); refreshActivity()
    }
    if (isPR) playPR(); else playXPGain()
    refreshXP([table]).then(() => refreshActivity())
    onSaved(msg, undo, isPR, keepOpen)
  }

  // Offline fallback: queues the write and surfaces a toast with no undo
  // (the row has no id yet). Online failures keep the prior silent-return behavior.
  function queueIfOffline(table: string, payload: Record<string, unknown>): boolean {
    if (navigator.onLine) return false
    enqueueWrite(table, payload)
    onSaved('Saved offline - will sync when online', undefined, false)
    return true
  }

  // ── Water ──
  async function addWater(oz: number) {
    if (!isFinite(oz) || oz <= 0 || oz > 200) return
    await withUser(async uid => {
      const payload = { user_id: uid, date: today(), oz }
      const { data, error } = await supabase.from('water_log')
        .insert(payload).select('id').single()
      if (error || !data) { queueIfOffline('water_log', payload); return }
      setCustomOz('')
      finish(`+${oz}oz logged`, 'water_log', data.id, false, true)
    })
  }

  // ── Mood ──
  async function saveMood(score: number) {
    setMoodPick(null)
    await withUser(async uid => {
      const payload = { user_id: uid, date: today(), mood: score, notes: notes || null }
      const { data, error } = await supabase.from('mood_log')
        .insert(payload).select('id').single()
      if (error || !data) { queueIfOffline('mood_log', payload); return }
      finish(`+${XP_RATES.mood_log} XP · Mood logged`, 'mood_log', data.id, false)
    })
  }

  // ── Sleep ──
  async function saveSleep(quickHours?: number) {
    let hrs = quickHours ?? (hours ? parseFloat(hours) : null)
    if (hrs == null && bedtime && wake) {
      const [bh, bm] = bedtime.split(':').map(Number)
      const [wh, wm] = wake.split(':').map(Number)
      const bed = bh * 60 + bm
      let up = wh * 60 + wm
      if (up <= bed) up += 24 * 60
      hrs = Math.round(((up - bed) / 60) * 10) / 10
    }
    if (hrs == null || !isFinite(hrs) || hrs <= 0 || hrs > 24) return
    await withUser(async uid => {
      const sleepDate = (() => { if (sleepDay !== 'yesterday') return today(); const d = new Date(today() + 'T12:00:00'); d.setDate(d.getDate() - 1); return localDateStr(d) })()
      const payload = { user_id: uid, date: sleepDate, hours_slept: hrs, bedtime: bedtime || null, wake_time: wake || null }
      const { data, error } = await supabase.from('sleep_log')
        .insert(payload).select('id').single()
      if (error || !data) { queueIfOffline('sleep_log', payload); return }
      const xp = XP_RATES.sleep_log + ((hrs ?? 0) >= 7 ? XP_RATES.sleep_quality_bonus : 0)
      finish(`+${xp} XP · ${hrs}h sleep`, 'sleep_log', data.id, (hrs ?? 0) >= 8.5)
    })
  }

  // ── Cardio ──
  async function saveCardio() {
    const shown = parseFloat(miles)
    const m = fromDisplayDistance(shown)
    if (!isFinite(m) || m <= 0 || m > 500) return
    setLastUsed('cardio-type', cardioType)
    const rate = CARDIO_TYPES.find(c => c.key === cardioType)?.rate ?? XP_RATES.cardio_per_mile
    await withUser(async uid => {
      const payload = { user_id: uid, date: today(), activity: cardioType, distance_miles: m, notes: notes || null }
      const { data, error } = await supabase.from('cardio_sessions')
        .insert(payload).select('id').single()
      if (error || !data) { queueIfOffline('cardio_sessions', payload); return }
      finish(`+${Math.round(m * rate)} XP · ${shown} ${distanceLabel()} logged`, 'cardio_sessions', data.id, false)
    })
  }

  // ── Skate ──
  async function saveSkate() {
    const shown = parseFloat(miles)
    const m = fromDisplayDistance(shown)
    if (!isFinite(m) || m <= 0 || m > 500) return
    await withUser(async uid => {
      const payload = { user_id: uid, date: today(), miles: m }
      const { data, error } = await supabase.from('skate_sessions')
        .insert(payload).select('id').single()
      if (error || !data) { queueIfOffline('skate_sessions', payload); return }
      finish(`+${Math.round(m * XP_RATES.skate_per_mile)} XP · ${shown} ${distanceLabel()} skated`, 'skate_sessions', data.id, false)
    })
  }

  // ── Hiking ──
  async function saveHiking() {
    const shown = parseFloat(miles)
    const m = fromDisplayDistance(shown)
    if (!isFinite(m) || m <= 0 || m > 500) return
    await withUser(async uid => {
      const payload = { user_id: uid, date: today(), distance_miles: m }
      const { data, error } = await supabase.from('hiking_sessions')
        .insert(payload).select('id').single()
      if (error || !data) { queueIfOffline('hiking_sessions', payload); return }
      finish(`+${Math.round(m * XP_RATES.hiking_per_mile)} XP · ${shown} ${distanceLabel()} hiked`, 'hiking_sessions', data.id, false)
    })
  }

  // ── Nutrition ──
  async function saveMeal() {
    const cals = parseFloat(calories)
    if (!isFinite(cals) || cals <= 0 || cals > 10000) return
    setLastUsed('meal_type', mealType)
    await withUser(async uid => {
      const payload = {
        user_id: uid, date: today(), meal_type: mealType, name: mealName || null,
        calories: Math.round(cals), protein_g: protein ? Math.round(parseFloat(protein)) : null,
        carbs_g: carbs ? Math.round(parseFloat(carbs)) : null, fat_g: fat ? Math.round(parseFloat(fat)) : null,
      }
      const { data, error } = await supabase.from('meals')
        .insert(payload).select('id').single()
      if (error || !data) { queueIfOffline('meals', payload); return }
      finish(`+${Math.round(cals)} cal logged`, 'meals', data.id, false)
    })
  }

  // ── Win/Loss sports ──
  async function saveWinLoss(picked?: boolean) {
    const result = picked ?? resultState
    if (result == null || !act.table || !act.buildInsert || !act.winXP) return
    if (act.select) setLastUsed(`${act.id}-${act.select.key}`, sel)
    const payload = { user_id: '', date: today(), ...act.buildInsert(result, sel, myScore, oppScore), notes: notes || null }
    await withUser(async uid => {
      payload.user_id = uid
      const { data, error } = await supabase.from(act.table!).insert(payload).select('id').single()
      if (error || !data) { queueIfOffline(act.table!, payload); return }
      const xp = act.winXP!(result)
      finish(`+${xp} XP · ${result ? 'Win' : 'Loss'} logged`, act.table!, data.id, result)
    })
  }

  // ── Renders ──
  if (act.kind === 'water') {
    const todayStr = today()
    const todayOz = Math.round((rawRows?.waterRows ?? []).filter(w => w.date === todayStr).reduce((n, w) => n + Number(w.oz), 0))
    const goal = getWaterGoal()
    const customVal = parseFloat(customOz)
    return (
      <div className="flex flex-col gap-3 pt-1">
        <p className="font-mono" aria-live="polite" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          <span style={{ color: todayOz >= goal ? 'var(--green)' : 'var(--text-primary)', fontWeight: 700 }}>{todayOz}</span>/{goal}oz today
        </p>
        <div className="grid grid-cols-3 gap-2">
          {[8, 16, 24].map(oz => (
            <button
              key={oz}
              type="button"
              disabled={saving}
              onClick={() => addWater(oz)}
              className="font-mono"
              style={{ ...inputStyle, textAlign: 'center', cursor: 'pointer', fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-subtle)', border: '1.5px solid var(--accent-dim)', fontSize: 16, padding: '14px 0' }}
            >
              +{oz}oz
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input value={customOz} onChange={e => setCustomOz(e.target.value)} type="number" inputMode="decimal" placeholder="Custom oz" aria-label="Custom ounces" style={inputStyle} />
          <button
            type="button"
            disabled={saving || !isFinite(customVal) || customVal <= 0}
            onClick={() => addWater(customVal)}
            style={{ minWidth: 80, borderRadius: 10, border: 'none', cursor: 'pointer', background: 'var(--accent)', color: 'var(--base-bg)', fontWeight: 700, fontSize: 14, opacity: (!isFinite(customVal) || customVal <= 0) ? 0.5 : 1 }}
          >
            Add
          </button>
        </div>
      </div>
    )
  }

  if (act.kind === 'mood') {
    return (
      <div className="flex flex-col gap-3 pt-1">
        <span className={labelCls}>How do you feel? (1-10)</span>
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
            <button
              key={n}
              type="button"
              disabled={saving}
              aria-label={`Mood ${n}`}
              aria-pressed={moodPick === n}
              onClick={() => (showDetails ? setMoodPick(n) : saveMood(n))}
              className="font-mono"
              style={{ padding: '12px 0', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontSize: 13, background: moodPick === n ? 'var(--accent-subtle)' : 'var(--input-bg)', border: `1px solid ${moodPick === n ? 'var(--accent)' : 'var(--border)'}`, color: moodPick === n ? 'var(--accent)' : 'var(--text-secondary)' }}
            >
              {n}
            </button>
          ))}
        </div>
        <DetailsToggle label="Add a note" open={showDetails} onToggle={() => { setShowDetails(v => !v); setMoodPick(null) }} />
        {showDetails && (
          <>
            <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Notes (optional)" style={inputStyle} />
            <SaveBtn saving={saving} onClick={() => moodPick != null && saveMood(moodPick)} disabled={moodPick == null} />
          </>
        )}
      </div>
    )
  }

  if (act.kind === 'sleep') {
    return (
      <div className="flex flex-col gap-3 pt-1">
        <div className="flex gap-2" role="group" aria-label="Which night">
          {(['today', 'yesterday'] as const).map(d => (
            <button key={d} type="button" aria-pressed={sleepDay === d} onClick={() => setSleepDay(d)}
              style={{ flex: 1, minHeight: 40, borderRadius: 10, cursor: 'pointer', fontSize: 13, fontWeight: sleepDay === d ? 700 : 500, textTransform: 'capitalize',
                background: sleepDay === d ? 'var(--accent-subtle)' : 'var(--input-bg)', border: `1px solid ${sleepDay === d ? 'var(--accent)' : 'var(--border)'}`,
                color: sleepDay === d ? 'var(--accent)' : 'var(--text-muted)' }}>
              {d === 'today' ? 'Last night' : 'Night before'}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-5 gap-2">
          {[6, 7, 7.5, 8, 9].map(h => (
            <button
              key={h}
              type="button"
              disabled={saving}
              onClick={() => saveSleep(h)}
              className="font-mono"
              style={{ ...inputStyle, textAlign: 'center', cursor: 'pointer', fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-subtle)', border: '1.5px solid var(--accent-dim)', fontSize: 16, padding: '14px 0' }}
            >
              {h}h
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-1">
          <span className={labelCls}>Or exact hours</span>
          <input value={hours} onChange={e => setHours(e.target.value)} type="number" step="0.1" inputMode="decimal" placeholder="7.5" style={inputStyle} />
        </div>
        <DetailsToggle label="Add bedtime / wake" open={showDetails} onToggle={() => setShowDetails(v => !v)} />
        {showDetails && (
          <div className="flex gap-2">
            <div className="flex flex-col gap-1 flex-1">
              <span className={labelCls}>Bedtime</span>
              <input value={bedtime} onChange={e => setBedtime(e.target.value)} type="time" style={inputStyle} />
            </div>
            <div className="flex flex-col gap-1 flex-1">
              <span className={labelCls}>Wake</span>
              <input value={wake} onChange={e => setWake(e.target.value)} type="time" style={inputStyle} />
            </div>
          </div>
        )}
        <SaveBtn saving={saving} onClick={() => saveSleep()} disabled={!hours && !(bedtime && wake)} />
      </div>
    )
  }

  if (act.kind === 'cardio') {
    return (
      <div className="flex flex-col gap-3 pt-1">
        <div className="grid grid-cols-4 gap-2">
          {CARDIO_TYPES.map(c => {
            const on = cardioType === c.key
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setCardioType(c.key)}
                style={{ padding: '9px 0', borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: on ? 700 : 500,
                  background: on ? 'var(--accent-subtle)' : 'var(--input-bg)', border: `1px solid ${on ? 'var(--accent)' : 'var(--border)'}`,
                  color: on ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                {c.label}
              </button>
            )
          })}
        </div>
        <div className="flex flex-col gap-1">
          <span className={labelCls}>{getDistanceUnit() === 'km' ? 'Kilometers' : 'Miles'}</span>
          <input value={miles} onChange={e => setMiles(e.target.value)} type="number" step="0.01" inputMode="decimal" placeholder="3.1" style={inputStyle} />
        </div>
        <DetailsToggle open={showDetails} onToggle={() => setShowDetails(v => !v)} />
        {showDetails && (
          <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Notes (optional)" style={inputStyle} />
        )}
        <SaveBtn saving={saving} onClick={saveCardio} disabled={!miles} />
      </div>
    )
  }

  if (act.kind === 'skate' || act.kind === 'hiking') {
    const save = act.kind === 'skate' ? saveSkate : saveHiking
    return (
      <div className="flex flex-col gap-3 pt-1">
        <div className="flex flex-col gap-1">
          <span className={labelCls}>{getDistanceUnit() === 'km' ? 'Kilometers' : 'Miles'}</span>
          <input value={miles} onChange={e => setMiles(e.target.value)} type="number" step="0.01" inputMode="decimal" placeholder="3.0" style={inputStyle} />
        </div>
        <SaveBtn saving={saving} onClick={save} disabled={!miles} />
      </div>
    )
  }

  if (act.kind === 'nutrition') {
    return (
      <div className="flex flex-col gap-3 pt-1">
        <div className="grid grid-cols-4 gap-2">
          {MEAL_TYPES.map(m => {
            const on = mealType === m
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMealType(m)}
                style={{ padding: '9px 0', borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: on ? 700 : 500,
                  background: on ? 'var(--accent-subtle)' : 'var(--input-bg)', border: `1px solid ${on ? 'var(--accent)' : 'var(--border)'}`,
                  color: on ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                {m}
              </button>
            )
          })}
        </div>
        <div className="flex flex-col gap-1">
          <span className={labelCls}>Calories</span>
          <input value={calories} onChange={e => setCalories(e.target.value)} type="number" inputMode="numeric" placeholder="600" style={inputStyle} />
        </div>
        <DetailsToggle open={showDetails} onToggle={() => setShowDetails(v => !v)} />
        {showDetails && (
          <div className="flex flex-col gap-2">
            <input value={mealName} onChange={e => setMealName(e.target.value)} placeholder="Meal name (optional)" style={inputStyle} />
            <div className="grid grid-cols-3 gap-2">
              <input value={protein} onChange={e => setProtein(e.target.value)} type="number" inputMode="decimal" placeholder="Protein g" style={inputStyle} />
              <input value={carbs} onChange={e => setCarbs(e.target.value)} type="number" inputMode="decimal" placeholder="Carbs g" style={inputStyle} />
              <input value={fat} onChange={e => setFat(e.target.value)} type="number" inputMode="decimal" placeholder="Fat g" style={inputStyle} />
            </div>
          </div>
        )}
        <SaveBtn saving={saving} onClick={saveMeal} disabled={!calories || parseFloat(calories) <= 0} />
      </div>
    )
  }

  // winloss
  return (
    <div className="flex flex-col gap-3 pt-1">
      {act.select && (
        <div className="flex flex-col gap-1">
          <span className={labelCls}>{act.select.label}</span>
          <select value={sel} onChange={e => setSel(e.target.value)} style={inputStyle}>
            {act.select.options.map(o => <option key={o}>{o}</option>)}
          </select>
        </div>
      )}
      <div className="flex flex-col gap-1">
        <span className={labelCls}>Result</span>
        <ResultPick value={resultState} onChange={w => { if (showDetails) setResult(w); else saveWinLoss(w) }} />
      </div>
      <DetailsToggle label="Add score or notes" open={showDetails} onToggle={() => setShowDetails(v => !v)} />
      {showDetails && (
        <div className="flex flex-col gap-2">
          {act.scores && (
            <div className="flex gap-2">
              <input value={myScore} onChange={e => setMyScore(e.target.value)} type="number" inputMode="numeric" placeholder="My score" style={inputStyle} />
              <input value={oppScore} onChange={e => setOppScore(e.target.value)} type="number" inputMode="numeric" placeholder="Opp score" style={inputStyle} />
            </div>
          )}
          <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Notes (optional)" style={inputStyle} />
        </div>
      )}
      {showDetails && <SaveBtn saving={saving} onClick={() => saveWinLoss()} disabled={resultState == null} />}
    </div>
  )
}

function DetailsToggle({ open, onToggle, label = 'Add details...' }: { open: boolean; onToggle: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      style={{ alignSelf: 'flex-start', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', fontSize: 12, fontWeight: 600, padding: '2px 0' }}
    >
      {open ? 'Hide details' : label}
    </button>
  )
}

function SaveBtn({ saving, onClick, disabled }: { saving: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <div style={{
      position: 'sticky', bottom: 0, zIndex: 1, marginTop: 8,
      padding: '12px 12px calc(12px + env(safe-area-inset-bottom))',
      background: 'var(--card-bg)', borderTop: '1px solid var(--border-default)',
      borderBottomLeftRadius: 24, borderBottomRightRadius: 24,
    }}>
      <button
        type="button"
        disabled={saving || disabled}
        onClick={onClick}
        className="w-full"
        style={{ background: 'var(--accent)', color: 'var(--text-primary)', border: 'none', borderRadius: 999, height: 52, cursor: (saving || disabled) ? 'default' : 'pointer', opacity: (saving || disabled) ? 0.5 : 1, fontSize: 15, fontWeight: 700 }}
      >
        {saving ? 'Logging...' : 'Log'}
      </button>
    </div>
  )
}

// ── Sheet host ─────────────────────────────────────────────────────
export function QuickLogSheet({ open, onClose, initialActivity }: {
  open: boolean; onClose: () => void; initialActivity?: string | null
}) {
  const navigate    = useNavigate()
  const activities  = useQuickActivities()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [toast, setToast] = useState<{ id: number; msg: string; undo?: () => Promise<void> } | null>(null)
  const scrimRef = useRef<HTMLDivElement>(null)

  // Deep-link: open a specific activity (or just the sheet) when asked.
  useEffect(() => {
    if (!open) { setExpanded(null); return }
    if (initialActivity && initialActivity !== 'open') {
      const found = activities.find(a => a.id === initialActivity)
      if (found) {
        if (found.kind === 'link' && found.to) { navigate(found.to); onClose(); return }
        setExpanded(found.id)
      }
    }
  }, [open, initialActivity]) // eslint-disable-line react-hooks/exhaustive-deps

  const sheetRef = useRef<HTMLDivElement>(null)
  const dragStartY = useRef<number | null>(null)
  const dirtyRef = useRef(false)
  const [discardArmed, setDiscardArmed] = useState(false)
  useModal(open, sheetRef, onClose)

  useEffect(() => { dirtyRef.current = false; setDiscardArmed(false) }, [open, expanded])

  function handleScrim() {
    if (dirtyRef.current && expanded && !discardArmed) { setDiscardArmed(true); return }
    onClose()
  }

  function handleTile(a: QuickActivity) {
    if (a.kind === 'link' && a.to) { navigate(a.to); onClose(); return }
    setExpanded(prev => (prev === a.id ? null : a.id))
  }

  function handleSaved(msg: string, undo?: () => Promise<void>, _isPR?: boolean, keepOpen?: boolean) {
    setToast({ id: Date.now(), msg, undo })
    if (!keepOpen) onClose()
  }

  const activeAct = activities.find(a => a.id === expanded)

  return (
    <>
      {open && (
      <>
      <div
        ref={scrimRef}
        onClick={handleScrim}
        className="dx-scrim"
        style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'var(--overlay)' }}
      />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label="Quick log"
        className="quicklog-sheet dx-sheet"
        style={{
          position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 301,
          background: 'var(--surface-0)',
          borderTopLeftRadius: 24, borderTopRightRadius: 24,
          borderTop: '1px solid var(--border-default)',
          boxShadow: 'var(--shadow-lg)',
          paddingBottom: 'calc(16px + env(safe-area-inset-bottom))',
          maxHeight: '85dvh', overflowY: 'auto',
          animation: 'slideUpSheet 0.28s cubic-bezier(0.22,1,0.36,1) both',
        }}
      >
        {/* Drag handle */}
        <div
          className="dx-handle"
          onTouchStart={e => { dragStartY.current = e.touches[0].clientY }}
          onTouchEnd={e => {
            if (dragStartY.current != null && e.changedTouches[0].clientY - dragStartY.current > 60) onClose()
            dragStartY.current = null
          }}
          style={{ display: 'flex', justifyContent: 'center', padding: '14px 0 8px', touchAction: 'none' }}
        >
          <div style={{ width: 40, height: 4, borderRadius: 3, background: 'var(--border-strong)' }} />
        </div>

        <div style={{ padding: '4px 18px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <p style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>
            {activeAct ? activeAct.label : 'Quick Log'}
          </p>
          <button
            type="button"
            aria-label={activeAct ? 'Back to activities' : 'Close'}
            onClick={activeAct ? () => setExpanded(null) : onClose}
            style={{ background: 'var(--input-bg)', border: 'none', borderRadius: 10, width: 44, height: 44, margin: '-7px -7px -7px 0', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            {activeAct ? <ChevronLeftIcon size={18} /> : <CloseIcon size={16} />}
          </button>
        </div>

        <div
          style={{ padding: '4px 18px 8px' }}
          onInput={() => { dirtyRef.current = true; setDiscardArmed(false) }}
        >
          {discardArmed && (
            <p role="status" className="font-mono" style={{ fontSize: 12, color: 'var(--red)', marginBottom: 8 }}>
              Unsaved entry. Tap outside again to discard.
            </p>
          )}
          {activeAct ? (
            <InlineForm act={activeAct} onSaved={handleSaved} />
          ) : (
            <div className="grid grid-cols-4 gap-2" style={{ paddingTop: 4 }}>
              {activities.map(a => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => handleTile(a)}
                  aria-label={a.kind === 'link' ? `Open ${a.label} page` : `Log ${a.label}`}
                  className="dx-tile"
                  style={{ ['--tile' as string]: a.color,
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                    padding: '14px 4px', borderRadius: 16, cursor: 'pointer', minHeight: 76, justifyContent: 'center',
                    background: 'var(--surface-1)', border: '1px solid var(--border-default)',
                    position: 'relative',
                  }}
                >
                  <a.Icon size={22} color={a.color} />
                  <span className="font-mono" style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', textAlign: 'center', lineHeight: 1.1, textTransform: 'uppercase' }}>
                    {a.label}
                  </span>
                  {a.kind === 'link' && (
                    <span style={{ position: 'absolute', top: 4, right: 4 }}>
                      <ChevronRightIcon size={12} color="var(--text-secondary)" />
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      </>
      )}

      {toast && (
        <Toast
          key={toast.id}
          message={toast.msg}
          onUndo={toast.undo ? () => toast.undo!() : undefined}
          onDone={() => setToast(null)}
        />
      )}
    </>
  )
}
