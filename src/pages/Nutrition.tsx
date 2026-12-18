import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Card } from '../components/ui/Card'
import { fetchAll } from '../lib/fetchAll'
import { WeeklyReport } from '../components/nutrition/WeeklyReport'
import { QuickFood, guessMealType, type MealType } from '../components/nutrition/QuickFood'
import { ProteinHero } from '../components/nutrition/ProteinHero'
import { SavedMeals, useSavedMeals, SAVE_MSG } from '../components/nutrition/SavedMeals'
import { NutritionStreak } from '../components/nutrition/NutritionStreak'
import { Input } from '../components/ui/Input'
import { Toast } from '../components/ui/Toast'
import { EditModal } from '../components/ui/EditModal'
import { ProgressBar } from '../components/ui/ProgressBar'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { HistoryControls, useHistoryFilter } from '../components/ui/HistoryControls'
import { UtensilsIcon, EditIcon, ChevronIcon, FlameIcon } from '../components/ui/Icon'
import { CalorieVolumeChart } from '../components/charts/CalorieVolumeChart'
import { SurplusWeightChart } from '../components/charts/SurplusWeightChart'
import { IntakeTrendChart } from '../components/charts/IntakeTrendChart'
import { NutritionWellnessChart } from '../components/charts/NutritionWellnessChart'
import { supabase } from '../lib/supabase'
import { deleteWithUndo } from '../lib/deleteWithUndo'
import { today as appToday, formatDate, isMissingTableError } from '../lib/utils'
import { setLastUsed } from '../lib/lastUsed'
import { playXPGain } from '../lib/sounds'
import { XP_RATES } from '../lib/xp'
import {
  getNutritionProfile, setNutritionProfile, computeTargets, getTrainingAware, adjustTargetForDay, workoutDates, retarget, nutritionTargetDays, recordTargetSnapshot, NUTRITION_TARGET_DAY_XP,
  type GoalMode, type CalorieTargets,
} from '../lib/nutrition'
import { useStore } from '../store/useStore'
import { usePageTitle } from '../hooks/usePageTitle'
import type { Meal } from '../types'
import { DesktopLogHeader, LogColumns } from '../components/logs/desktopLog'
import { DeskCard, DeskRow, DeskBars, DeskInputLabel, DESK_FIELD, lastNDays } from '../components/logs/desktopCharts'
import { sumMicros, microText, microFields, shiftDate, mealInsert, insertMeals, type Micros } from '../lib/mealQuick'
import { burnOn } from '../lib/burn'

const MEAL_TYPES: Meal['meal_type'][] = ['Breakfast', 'Lunch', 'Dinner', 'Snack']
const GOALS: { key: GoalMode; label: string }[] = [
  { key: 'cut',      label: 'Cut' },
  { key: 'maintain', label: 'Maintain' },
  { key: 'bulk',     label: 'Bulk' },
]

function n(v: number | null | undefined): number { return typeof v === 'number' && isFinite(v) ? v : 0 }

interface DayGroup {
  date:     string
  meals:    Meal[]
  calories: number
  protein:  number
}

export function Nutrition() {
  usePageTitle('Nutrition')

  const stats     = useStore(s => s.stats)
  const refreshXP = useStore(s => s.refreshXP)
  const refreshActivity = useStore(s => s.refreshActivity)

  const [userId,   setUserId]   = useState<string | null>(null)
  const [allMeals, setAllMeals] = useState<Meal[]>([])
  const [loading,  setLoading]  = useState(true)
  const [loadError,   setLoadError]   = useState(false)
  const [missingTable, setMissingTable] = useState(false)

  const [goal, setGoal] = useState<GoalMode>(() => getNutritionProfile().goal)

  const [calories, setCalories] = useState('')
  const [showDetails, setShowDetails] = useState(false)
  const [name,    setName]    = useState('')
  const [protein, setProtein] = useState('')
  const [carbs,   setCarbs]   = useState('')
  const [fat,     setFat]     = useState('')
  const [fiber,   setFiber]   = useState('')
  const [sugar,   setSugar]   = useState('')
  const [sodium,  setSodium]  = useState('')
  const [notes,   setNotes]   = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [toast,      setToast]      = useState<string | null>(null)
  const [toastUndo,  setToastUndo]  = useState<(() => void) | undefined>(undefined)
  const toastSeqRef = useRef(0)
  // Fresh key per toast so a second log inside the first one's window gets its own timer and Undo.
  const toastSeq = useMemo(() => ++toastSeqRef.current, [toast, toastUndo])   // eslint-disable-line react-hooks/exhaustive-deps

  const [editMeal,  setEditMeal]  = useState<Meal | null>(null)
  const [editVals,  setEditVals]  = useState({ meal_type: 'Breakfast', name: '', calories: '', protein_g: '', carbs_g: '', fat_g: '', fiber_g: '', sugar_g: '', sodium_mg: '', notes: '' })
  const [savingEdit, setSavingEdit] = useState(false)

  const [visibleGroups, setVisibleGroups] = useState(10)

  const todayStr = appToday()
  const [logDate, setLogDate] = useState(todayStr)
  const [pickedType, setPickedType] = useState<MealType | null>(null)
  const logType: MealType = pickedType ?? (logDate === todayStr ? guessMealType() : 'Dinner')
  const mealType: Meal['meal_type'] = logType
  const setMealType = (t: Meal['meal_type']) => setPickedType(t)
  const savedList = useSavedMeals()
  const saveAsUsual = (m: Parameters<typeof savedList.save>[0]) => { setToast(SAVE_MSG[savedList.save(m)]); setToastUndo(undefined) }

  const rawRows = useStore(s => s.rawRows)
  const targets: CalorieTargets | null = useMemo(() => {
    const base = computeTargets(stats.latestWeight, stats.latestBodyFat, { ...getNutritionProfile(), goal })
    if (!base || !getTrainingAware()) return base
    return retarget(base, adjustTargetForDay(base, workoutDates(rawRows ?? {}).has(todayStr)), getNutritionProfile().fatPct)
  }, [stats.latestWeight, stats.latestBodyFat, goal, rawRows, todayStr])

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(false)
    setMissingTable(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }
    setUserId(user.id)
    const { data: rows, error } = await fetchAll<Meal>(() => supabase.from('meals').select('*').eq('user_id', user.id))
    const data = rows ? [...rows].sort((a, b) => (b.date + (b.created_at ?? '')).localeCompare(a.date + (a.created_at ?? ''))) : null
    if (error) {
      if (isMissingTableError(error)) setMissingTable(true)
      else setLoadError(true)
      setLoading(false)
      return
    }
    setAllMeals((data ?? []) as Meal[])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const todayMeals = useMemo(() => allMeals.filter(m => m.date === todayStr), [allMeals, todayStr])
  const caloriesToday = useMemo(() => todayMeals.reduce((s, m) => s + n(m.calories), 0), [todayMeals])
  useEffect(() => { recordTargetSnapshot(todayStr, targets) }, [targets, todayStr])
  const onTargetToday = useMemo(() => !!targets && nutritionTargetDays(todayMeals, targets).includes(todayStr), [targets, todayMeals, todayStr])
  const burnToday = useMemo(() => burnOn(rawRows, todayStr, stats.latestWeight), [rawRows, todayStr, stats.latestWeight])
  const carbsToday = useMemo(() => todayMeals.reduce((s, m) => s + n(m.carbs_g), 0), [todayMeals])
  const fatToday = useMemo(() => todayMeals.reduce((s, m) => s + n(m.fat_g), 0), [todayMeals])
  const hasTwoWeeks = useMemo(() => {
    if (allMeals.length === 0) return false
    const dates = allMeals.map(m => m.date).sort()
    return (new Date(dates[dates.length - 1] + 'T12:00:00').getTime() - new Date(dates[0] + 'T12:00:00').getTime()) / 86400000 >= 13
  }, [allMeals])
  const microToday = useMemo(() => {
    const m = sumMicros(todayMeals)
    const prof = getNutritionProfile()
    const parts: string[] = []
    if (m.fiber_g != null) parts.push(`Fiber ${Math.round(m.fiber_g)} / ${prof.fiberGoal}g`)
    if (m.sugar_g != null) parts.push(`Sugar ${Math.round(m.sugar_g)}g`)
    if (m.sodium_mg != null) parts.push(`Sodium ${Math.round(m.sodium_mg).toLocaleString()} / ${prof.sodiumLimit.toLocaleString()}mg`)
    return parts.length ? parts.join(' · ') : microText(m)
  }, [todayMeals])
  const proteinToday  = useMemo(() => todayMeals.reduce((s, m) => s + n(m.protein_g), 0), [todayMeals])

  async function logAgain(m: Meal) {
    if (!userId) return
    const row = mealInsert({ name: m.name, meal_type: logType, calories: m.calories, protein_g: m.protein_g, carbs_g: m.carbs_g, fat_g: m.fat_g, fiber_g: m.fiber_g, sugar_g: m.sugar_g, sodium_mg: m.sodium_mg }, userId, logDate)
    const { ids, error } = await insertMeals([row])
    if (error) { setToast('Could not log that again. Try again.'); setToastUndo(undefined); return }
    setEditMeal(null)
    setToast(`+${XP_RATES.meal_logged} XP · ${m.name ?? logType} logged again`)
    setToastUndo(() => async () => { await supabase.from('meals').delete().in('id', ids); await load(); refreshXP(['meals']); refreshActivity() })
    await load(); refreshXP(['meals']); refreshActivity()
  }

  async function copyDay(meals: Meal[]) {
    if (!userId || meals.length === 0) return
    const rows = meals.map(m => mealInsert({ name: m.name, meal_type: m.meal_type, calories: m.calories, protein_g: m.protein_g, carbs_g: m.carbs_g, fat_g: m.fat_g, fiber_g: m.fiber_g, sugar_g: m.sugar_g, sodium_mg: m.sodium_mg }, userId, logDate))
    const { ids, error } = await insertMeals(rows)
    if (error) { setToast('Could not copy. Try again.'); setToastUndo(undefined); return }
    playXPGain()
    setToast(`+${XP_RATES.meal_logged * Math.min(meals.length, 4)} XP · ${meals.length} ${meals.length === 1 ? 'meal' : 'meals'} copied`)
    setToastUndo(() => async () => { await supabase.from('meals').delete().in('id', ids); await load(); refreshXP(['meals']); refreshActivity() })
    await load(); refreshXP(['meals']); refreshActivity()
  }

  function pickGoal(next: GoalMode) {
    setGoal(next)
    setNutritionProfile({ goal: next })
  }

  async function addMeal() {
    if (!userId) return
    const cals = parseFloat(calories)
    if (!isFinite(cals) || cals <= 0) { setToast('Enter calories above 0 to log a meal'); setToastUndo(undefined); return }
    setSubmitting(true)
    const row = {
      user_id:   userId,
      date:      logDate,
      meal_type: mealType,
      name:      name.trim() || null,
      calories:  Math.round(cals),
      protein_g: protein ? Math.round(parseFloat(protein)) : null,
      carbs_g:   carbs   ? Math.round(parseFloat(carbs))   : null,
      fat_g:     fat     ? Math.round(parseFloat(fat))     : null,
      notes:     notes.trim() || null,
      ...microFields({ fiber_g: fiber, sugar_g: sugar, sodium_mg: sodium }),
    }
    let { data, error } = await supabase.from('meals').insert(row).select().single()
    if (error && ('fiber_g' in row || 'sugar_g' in row || 'sodium_mg' in row)) {
      const { fiber_g: _f, sugar_g: _s, sodium_mg: _n, ...plain } = row as typeof row & Micros
      ;({ data, error } = await supabase.from('meals').insert(plain).select().single())
    }
    setSubmitting(false)
    if (error) { setToast('Failed to log — try again'); setToastUndo(undefined); return }

    setLastUsed('meal_type', mealType)
    playXPGain()
    const inserted = data as Meal
    setToast(`+${XP_RATES.meal_logged} XP · ${mealType} logged`)
    setToastUndo(() => async () => {
      await supabase.from('meals').delete().eq('id', inserted.id)
      await load()
      refreshXP()
      refreshActivity()
    })

    setCalories(''); setName(''); setProtein(''); setCarbs(''); setFat(''); setFiber(''); setSugar(''); setSodium(''); setNotes('')
    setShowDetails(false)
    await load()
    refreshXP()
    refreshActivity()
  }

  function openEdit(m: Meal) {
    setEditVals({
      meal_type: m.meal_type,
      name:      m.name ?? '',
      calories:  String(m.calories ?? ''),
      protein_g: m.protein_g != null ? String(m.protein_g) : '',
      carbs_g:   m.carbs_g   != null ? String(m.carbs_g)   : '',
      fat_g:     m.fat_g     != null ? String(m.fat_g)     : '',
      fiber_g:   m.fiber_g   != null ? String(m.fiber_g)   : '',
      sugar_g:   m.sugar_g   != null ? String(m.sugar_g)   : '',
      sodium_mg: m.sodium_mg != null ? String(m.sodium_mg) : '',
      notes:     m.notes ?? '',
    })
    setEditMeal(m)
  }

  async function saveEdit() {
    if (!editMeal) return
    setSavingEdit(true)
    const edited = {
      meal_type: editVals.meal_type,
      name:      editVals.name.trim() || null,
      calories:  (() => { const c = parseFloat(editVals.calories); return Math.round(isFinite(c) ? c : editMeal.calories) })(),
      protein_g: editVals.protein_g ? Math.round(parseFloat(editVals.protein_g)) : null,
      carbs_g:   editVals.carbs_g   ? Math.round(parseFloat(editVals.carbs_g))   : null,
      fat_g:     editVals.fat_g     ? Math.round(parseFloat(editVals.fat_g))     : null,
      notes:     editVals.notes.trim() || null,
    }
    const micros = microFields({ fiber_g: editVals.fiber_g, sugar_g: editVals.sugar_g, sodium_mg: editVals.sodium_mg }, true)
    let { error } = await supabase.from('meals').update({ ...edited, ...micros }).eq('id', editMeal.id)
    if (error) ({ error } = await supabase.from('meals').update(edited).eq('id', editMeal.id))
    setSavingEdit(false)
    if (!error) { setEditMeal(null); await load(); refreshXP(); refreshActivity() }
  }

  async function deleteMeal() {
    if (!editMeal) return
    if (await deleteWithUndo('meals', editMeal.id, load)) { setEditMeal(null); await load(); refreshXP(); refreshActivity() }
  }

  // History — grouped by day, searched + range-filtered
  const { search, setSearch, range, setRange, filtered } = useHistoryFilter<Meal>(
    allMeals,
    ['name', 'meal_type', 'notes'],
  )

  const dayGroups = useMemo<DayGroup[]>(() => {
    const byDate: Record<string, Meal[]> = {}
    for (const m of filtered) (byDate[m.date] ??= []).push(m)
    return Object.entries(byDate)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, meals]) => ({
        date,
        meals,
        calories: meals.reduce((s, m) => s + n(m.calories), 0),
        protein:  meals.reduce((s, m) => s + n(m.protein_g), 0),
      }))
  }, [filtered])

  const calBars = useMemo(() => {
    const byDate: Record<string, number> = {}
    for (const m of allMeals) byDate[m.date] = (byDate[m.date] ?? 0) + n(m.calories)
    return lastNDays(7, todayStr).map((d, i, arr) => ({ label: d.label, value: byDate[d.iso] ?? 0, highlight: i === arr.length - 1 }))
  }, [allMeals, todayStr])

  const calRemaining = targets ? targets.target - caloriesToday : null

  return (
    <>
      <TopBar title="Nutrition" />
      <PageWrapper>

        <DesktopLogHeader
          title="Nutrition"
          sub={`Today: ${caloriesToday.toLocaleString()} cal`}
          stats={[
            { label: 'Calories', value: caloriesToday.toLocaleString(), color: 'var(--cat-nutrition)' },
            { label: 'Protein', value: Math.round(proteinToday), unit: 'g' },
            { label: 'Carbs', value: Math.round(todayMeals.reduce((sum, m) => sum + n(m.carbs_g), 0)), unit: 'g' },
            { label: 'Meals', value: todayMeals.length },
          ]}
        />


        <DeskRow>
          <div style={{ flex: 1.5, minWidth: 0 }}>
            <DeskCard label="Calories, 7 days">
              <DeskBars color="var(--cat-nutrition)" goal={targets?.target} ariaLabel="Calories, last 7 days" data={calBars} />
            </DeskCard>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <DeskCard label="Add">
              <form onSubmit={e => { e.preventDefault(); addMeal() }}>
                <div style={{ display: 'flex', gap: 4, marginBottom: 12, flexWrap: 'wrap' }}>
                  {MEAL_TYPES.map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setMealType(t)}
                      aria-pressed={mealType === t}
                      style={{
                        minHeight: 36, padding: '0 12px', borderRadius: 18, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                        background: mealType === t ? 'var(--cat-nutrition)' : 'transparent',
                        color: mealType === t ? 'var(--color-ink)' : 'var(--text-primary)',
                        border: `1.5px solid ${mealType === t ? 'var(--cat-nutrition)' : 'var(--border-default)'}`,
                      }}
                    >{t}</button>
                  ))}
                </div>
                <label style={{ display: 'block' }}>
                  <DeskInputLabel>Meal</DeskInputLabel>
                  <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Chicken bowl" style={{ ...DESK_FIELD, fontFamily: 'var(--font-sans)' }} />
                </label>
                <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                  <label style={{ flex: 1, minWidth: 0 }}>
                    <DeskInputLabel>Calories</DeskInputLabel>
                    <input type="number" inputMode="numeric" value={calories} onChange={e => setCalories(e.target.value)} placeholder="620" style={DESK_FIELD} />
                  </label>
                  <label style={{ flex: 1, minWidth: 0 }}>
                    <DeskInputLabel>Protein (g)</DeskInputLabel>
                    <input type="number" inputMode="numeric" value={protein} onChange={e => setProtein(e.target.value)} placeholder="45" style={DESK_FIELD} />
                  </label>
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                  <label style={{ flex: 1, minWidth: 0 }}>
                    <DeskInputLabel>Carbs (g)</DeskInputLabel>
                    <input type="number" inputMode="numeric" value={carbs} onChange={e => setCarbs(e.target.value)} style={DESK_FIELD} />
                  </label>
                  <label style={{ flex: 1, minWidth: 0 }}>
                    <DeskInputLabel>Fat (g)</DeskInputLabel>
                    <input type="number" inputMode="numeric" value={fat} onChange={e => setFat(e.target.value)} style={DESK_FIELD} />
                  </label>
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                  <label style={{ flex: 1, minWidth: 0 }}>
                    <DeskInputLabel>Fiber (g)</DeskInputLabel>
                    <input type="number" inputMode="decimal" value={fiber} onChange={e => setFiber(e.target.value)} style={DESK_FIELD} />
                  </label>
                  <label style={{ flex: 1, minWidth: 0 }}>
                    <DeskInputLabel>Sugar (g)</DeskInputLabel>
                    <input type="number" inputMode="decimal" value={sugar} onChange={e => setSugar(e.target.value)} style={DESK_FIELD} />
                  </label>
                  <label style={{ flex: 1, minWidth: 0 }}>
                    <DeskInputLabel>Sodium (mg)</DeskInputLabel>
                    <input type="number" inputMode="numeric" value={sodium} onChange={e => setSodium(e.target.value)} style={DESK_FIELD} />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={submitting || !calories || parseFloat(calories) < 0 || !userId}
                  style={{
                    width: '100%', height: 46, borderRadius: 23, border: 0, marginTop: 12, fontSize: 15, fontWeight: 700,
                    background: (!submitting && calories && parseFloat(calories) > 0) ? 'var(--accent)' : 'var(--input-bg)',
                    color: (!submitting && calories && parseFloat(calories) > 0) ? 'var(--color-ink)' : 'var(--text-muted)',
                    cursor: (!submitting && calories) ? 'pointer' : 'default',
                  }}
                >
                  {submitting ? 'Logging...' : 'Add meal'}
                </button>
              </form>
            </DeskCard>
          </div>
        </DeskRow>

        <NutritionStreak dates={allMeals.map(m => m.date)} todayStr={todayStr} />

        <LogColumns
          mainFirst
          main={<>
        <ProteinHero protein={proteinToday} calories={caloriesToday} proteinTarget={targets ? targets.proteinTarget : null} calorieTarget={targets ? targets.target : null} />

        {microToday && (
          <p className="font-mono mb-4" style={{ fontSize: 12, color: 'var(--text-secondary)', textAlign: 'center' }}>Today: {microToday}</p>
        )}

        <div className="mb-3 flex items-center gap-2 flex-wrap" role="group" aria-label="Logging for">
          <span className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Logging for</span>
          {([['Today', todayStr], ['Yesterday', shiftDate(todayStr, -1)]] as const).map(([label, d]) => (
            <button key={label} type="button" aria-pressed={logDate === d} onClick={() => setLogDate(d)}
              style={{ minHeight: 44, padding: '0 14px', borderRadius: 22, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                background: logDate === d ? 'var(--text-primary)' : 'transparent', color: logDate === d ? 'var(--surface-0)' : 'var(--text-primary)',
                border: `1.5px solid ${logDate === d ? 'var(--text-primary)' : 'var(--border-default)'}` }}>{label}</button>
          ))}
          <input type="date" aria-label="Pick a date to log for" value={logDate} max={todayStr} onChange={e => { if (e.target.value && e.target.value <= todayStr) setLogDate(e.target.value) }}
            className="font-mono" style={{ minHeight: 44, borderRadius: 14, padding: '0 10px', fontSize: 13, background: 'var(--input-bg)', border: '1px solid var(--border-default)', color: 'var(--text-primary)' }} />
          <div role="group" aria-label="Meal type" className="flex gap-1.5 flex-wrap" style={{ width: '100%' }}>
            {MEAL_TYPES.map(t => (
              <button key={t} type="button" aria-pressed={logType === t} onClick={() => setPickedType(t)}
                style={{ minHeight: 44, padding: '0 14px', borderRadius: 22, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                  background: logType === t ? 'var(--text-primary)' : 'transparent', color: logType === t ? 'var(--surface-0)' : 'var(--text-secondary)',
                  border: `1.5px solid ${logType === t ? 'var(--text-primary)' : 'var(--border-default)'}` }}>{t}</button>
            ))}
          </div>
        </div>

        <QuickFood
          onSaveDraft={saveAsUsual}
          userId={userId}
          meals={allMeals}
          todayStr={logDate}
          yesterdayStr={shiftDate(logDate, -1)}
          mealType={logType}
          onLogged={(msg, undo) => {
            playXPGain(); setToast(msg)
            setToastUndo(undo ? () => async () => { await undo(); await load(); refreshXP(['meals']); refreshActivity() } : undefined)
            void load(); refreshXP(['meals']); refreshActivity()
          }}
        />

        <SavedMeals list={savedList} userId={userId} todayStr={logDate} mealType={logType}
          onLogged={(msg, undo) => {
            playXPGain(); setToast(msg)
            setToastUndo(undo ? () => async () => { await undo(); await load(); refreshXP(['meals']); refreshActivity() } : undefined)
            void load(); refreshXP(['meals']); refreshActivity()
          }} />

        {/* TODAY HERO */}
        <Card className="mb-4">
          <div className="flex items-center justify-between mb-3">
            <p className="card-title">Today</p>
            <div style={{ display: 'flex', gap: 4 }}>
              {GOALS.map(g => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => pickGoal(g.key)}
                  style={{
                    minHeight: 44, padding: '0 12px', borderRadius: 999, fontSize: 12, fontWeight: 700,
                    fontFamily: 'var(--font-mono)',
                    background: goal === g.key ? 'var(--text-primary)' : 'transparent',
                    color: goal === g.key ? 'var(--surface-0)' : 'var(--text-secondary)',
                    border: `1.5px solid ${goal === g.key ? 'var(--text-primary)' : 'var(--border-default)'}`,
                    cursor: 'pointer',
                  }}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          {targets ? (
            <>
              {getTrainingAware() && (
                <p className="font-mono" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
                  {workoutDates(rawRows ?? {}).has(todayStr) ? 'Training day target' : 'Rest day target'}
                  <span style={{ fontWeight: 500, color: 'var(--text-secondary)' }}> (goal {GOALS.find(g => g.key === goal)?.label ?? goal})</span>
                </p>
              )}
              <p className="font-mono" style={{ fontSize: 12, fontWeight: onTargetToday ? 700 : 500, color: onTargetToday ? 'var(--green-text)' : 'var(--text-tertiary)', marginBottom: 8 }}>
                {onTargetToday ? `On target today, +${NUTRITION_TARGET_DAY_XP} XP` : `On-target day: protein 90%+ and calories within 15% earns +${NUTRITION_TARGET_DAY_XP} XP`}
              </p>
              <div className="flex items-end justify-between mb-2">
                <div>
                  <p className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Calories</p>
                  <p style={{ fontSize: 40, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
                    {caloriesToday.toLocaleString()}<span className="font-mono" style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginLeft: 3 }}>/ {targets.target.toLocaleString()}</span>
                  </p>
                </div>
                {calRemaining != null && calRemaining >= 0 && (
                  <span className="font-mono" style={{ display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 10px', borderRadius: 13, background: 'var(--cat-nutrition)', color: 'var(--color-ink)', fontSize: 12, fontWeight: 700 }}>
                    {calRemaining.toLocaleString()} left
                  </span>
                )}
              </div>
              <ProgressBar label="Calories today" value={targets.target > 0 ? caloriesToday / targets.target : 0} height={10} color="var(--cat-nutrition)" />
              <p style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: (calRemaining ?? 0) >= 0 ? 'var(--text-tertiary)' : 'var(--red)', marginTop: 6 }}>
                {calRemaining != null && calRemaining >= 0
                  ? `${calRemaining.toLocaleString()} cal remaining`
                  : `${Math.abs(calRemaining ?? 0).toLocaleString()} cal over`}
              </p>
              {burnToday > 0 && (
                <p style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4 }}>
                  Training burn about {burnToday.toLocaleString()} cal (estimate, net {(caloriesToday - burnToday).toLocaleString()}). Your target already assumes an activity level.
                </p>
              )}

              <div className="flex items-baseline justify-between mb-1.5 mt-4">
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Protein</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 14, color: 'var(--text-primary)', fontWeight: 700 }}>
                  {Math.round(proteinToday)}g <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>/ {targets.proteinTarget}g</span>
                </span>
              </div>
              <ProgressBar label="Protein today" value={targets.proteinTarget > 0 ? proteinToday / targets.proteinTarget : 0} height={12} color="var(--chart-alt)" />

              {([['Carbs', carbsToday, targets.carbTarget], ['Fat', fatToday, targets.fatTarget]] as const).map(([label, val, tgt]) => (
                <div key={label}>
                  <div className="flex items-baseline justify-between mb-1.5 mt-3">
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{label}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--text-primary)', fontWeight: 700 }}>
                      {Math.round(val)}g <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>/ {tgt}g</span>
                    </span>
                  </div>
                  <ProgressBar label={`${label} today`} value={tgt > 0 ? val / tgt : 0} height={8} color="var(--text-tertiary)" />
                </div>
              ))}

              <div className="grid grid-cols-3 gap-2 mt-4">
                {([
                  { label: 'BMR',  value: targets.bmr.toLocaleString() },
                  { label: 'TDEE', value: targets.tdee.toLocaleString() },
                  { label: 'Formula', value: targets.formula === 'katch' ? 'Body fat %' : 'Mifflin' },
                ]).map(s => (
                  <div key={s.label} className="rounded-xl p-2.5 text-center" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-subtle)' }}>
                    <p style={{ fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1 }}>{s.value}</p>
                    <p className="section-label mt-1">{s.label}</p>
                  </div>
                ))}
              </div>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8, textAlign: 'center' }}>
                {targets.formula === 'katch' ? 'BMR from body fat % (Katch-McArdle)' : 'BMR from Mifflin-St Jeor'}
              </p>
              <details style={{ marginTop: 8 }}>
                <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>How is this calculated?</summary>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6, display: 'grid', gap: 6 }}>
                  <p><b>BMR</b> is what your body burns at rest, worked out from your weight (and body fat if you logged it, otherwise height, age and sex).</p>
                  <p><b>TDEE</b> is BMR times your activity level: roughly what you burn in a normal day.</p>
                  <p><b>Your target</b> is TDEE adjusted for your goal: a bit more to build, a bit less to cut. With training-aware on, lifting or cardio days get extra calories and rest days get fewer.</p>
                  <p><b>Protein, fat and carbs</b> come from your body weight and the fat share in Settings, with carbs filling what is left.</p>
                  <p><b>On-target day</b> means protein reached at least 90% of target and calories landed within 15% of target. It earns {NUTRITION_TARGET_DAY_XP} XP.</p>
                </div>
              </details>
            </>
          ) : (
            <div className="rounded-xl p-4" style={{ background: 'var(--surface-1)', border: '1px dashed var(--border)' }}>
              <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Set up your calorie targets
              </p>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                You need two things: your weight, logged in <Link to="/measurements" style={{ color: 'var(--accent)', fontWeight: 600 }}>Measurements</Link>, and either a body-fat % there too, or your height, age and sex under{' '}
                <Link to="/settings" style={{ color: 'var(--accent)', fontWeight: 600 }}>Settings &rarr; Nutrition Profile</Link>. You can still log meals below.
              </p>
            </div>
          )}
        </Card>

          </>}
          side={<>
        {/* TODAY'S MEALS */}
        {todayMeals.length > 0 && (
          <Card className="mb-4">
            <p className="card-title mb-3">Today's Meals</p>
            <div className="flex flex-col gap-2">
              {todayMeals.map(m => (
                <div
                  key={m.id}
                  className="flex items-center justify-between"
                  style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--input-bg)', border: '1px solid var(--border-faint)' }}
                >
                  <div style={{ minWidth: 0 }}>
                    <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {m.name || m.meal_type}
                    </p>
                    <p style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      {m.meal_type} · {n(m.calories)} cal{m.protein_g != null ? ` · ${m.protein_g}g P` : ''}
                    </p>
                    {microText(m) && <p style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{microText(m)}</p>}
                  </div>
                  <button
                    onClick={() => saveAsUsual(m)}
                    aria-label="Save as usual"
                    style={{ minHeight: 44, minWidth: 44, padding: '0 10px', marginLeft: 'auto', marginRight: 2, borderRadius: 8, flexShrink: 0, fontSize: 11, fontWeight: 700, background: 'var(--surface-1)', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
                  >
                    Save
                  </button>
                  <button
                    onClick={() => openEdit(m)}
                    aria-label="Edit meal"
                    style={{ width: 44, height: 44, borderRadius: 8, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--surface-1)', border: 'none', cursor: 'pointer' }}
                  >
                    <EditIcon size={13} color="var(--text-muted)" />
                  </button>
                </div>
              ))}
            </div>
          </Card>
        )}

          </>}
        />

        <WeeklyReport meals={allMeals} today={todayStr} proteinTarget={targets?.proteinTarget ?? 0} />

        {/* ADD MEAL (phone; desktop uses the inline Add card above) */}
        <Card className="mb-4 xl:hidden">
          <p className="font-mono mb-2" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Add a meal</p>

          <div style={{ display: 'flex', gap: 4, marginBottom: 12, flexWrap: 'wrap' }}>
            {MEAL_TYPES.map(t => (
              <button
                key={t}
                type="button"
                onClick={() => setMealType(t)}
                style={{
                  minHeight: 44, padding: '0 14px', borderRadius: 22, fontSize: 13, fontWeight: 700,
                  background: mealType === t ? 'var(--cat-nutrition)' : 'transparent',
                  color: mealType === t ? 'var(--color-ink)' : 'var(--text-primary)',
                  border: `1.5px solid ${mealType === t ? 'var(--cat-nutrition)' : 'var(--border-default)'}`,
                  cursor: 'pointer',
                }}
              >
                {t}
              </button>
            ))}
          </div>

          <Input
            label="Calories"
            type="number"
            placeholder="e.g. 600"
            value={calories}
            onChange={e => setCalories(e.target.value)}
          />

          <button
            type="button"
            onClick={() => setShowDetails(v => !v)}
            style={{
              display: 'flex', alignItems: 'center', gap: 4, marginTop: 12,
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--accent)', fontSize: 13, fontWeight: 600, padding: 0,
            }}
          >
            <ChevronIcon size={14} color="var(--accent)" style={{ transform: showDetails ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            Add details
          </button>

          {showDetails && (
            <div className="flex flex-col gap-3 mt-3">
              <Input label="Name" type="text" placeholder="Chicken and rice" value={name} onChange={e => setName(e.target.value)} />
              <div className="grid grid-cols-3 gap-2">
                <Input label="Protein (g)" type="number" value={protein} onChange={e => setProtein(e.target.value)} />
                <Input label="Carbs (g)"   type="number" value={carbs}   onChange={e => setCarbs(e.target.value)} />
                <Input label="Fat (g)"     type="number" value={fat}     onChange={e => setFat(e.target.value)} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Input label="Fiber (g)"   type="number" value={fiber}  onChange={e => setFiber(e.target.value)} />
                <Input label="Sugar (g)"   type="number" value={sugar}  onChange={e => setSugar(e.target.value)} />
                <Input label="Sodium (mg)" type="number" value={sodium} onChange={e => setSodium(e.target.value)} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="section-label">Notes</label>
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  rows={2}
                  placeholder="Optional"
                  className="px-3 py-2 rounded-xl outline-none resize-none text-sm"
                  style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={addMeal}
            disabled={submitting || !calories || parseFloat(calories) < 0 || !userId}
            className="w-full mt-4 font-bold"
            style={{
              height: 52, borderRadius: 26, fontSize: 15,
              background: (!submitting && calories && parseFloat(calories) > 0) ? 'var(--cat-nutrition)' : 'var(--input-bg)',
              color: (!submitting && calories && parseFloat(calories) > 0) ? 'var(--color-ink)' : 'var(--text-muted)',
              border: 'none', cursor: (!submitting && calories) ? 'pointer' : 'default',
            }}
          >
            {submitting ? 'Logging…' : 'Log meal'}
          </button>
        </Card>

        {/* CORRELATION CHARTS: only once there are two weeks of meals, so a new account sees one line instead of four empty cards */}
        {!hasTwoWeeks && (
          <Card className="mb-4">
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Trend charts unlock after about two weeks of logging meals.
            </p>
          </Card>
        )}
        {hasTwoWeeks && <>
        <Card className="mb-4">
          <p className="card-title mb-2">Calories vs Training Volume</p>
          <CalorieVolumeChart />
        </Card>

        <Card className="mb-4">
          <p className="card-title mb-2">Surplus vs Bodyweight</p>
          <SurplusWeightChart target={targets ? targets.target : null} />
        </Card>

        <Card className="mb-4">
          <p className="card-title mb-2">12-Week Intake Trend</p>
          <IntakeTrendChart />
        </Card>

        <Card className="mb-4">
          <p className="card-title mb-2">Fuel vs Recovery</p>
          <NutritionWellnessChart />
        </Card>
        </>}

        {/* HISTORY */}
        <div>
          <p className="card-title mb-3">History</p>

          {loading && (
            <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-muted)', padding: '24px 0' }}>Loading…</p>
          )}

          {!loading && missingTable && (
            <EmptyState
              icon={<UtensilsIcon size={40} color="var(--text-muted)" />}
              title="Nutrition not set up yet"
              sub="Meal logging is not available right now. Try again later."
            />
          )}

          {!loading && !missingTable && loadError && (
            <ErrorState
              icon={<UtensilsIcon size={40} color="var(--text-muted)" />}
              title="Could not load meals"
              sub="Something went wrong fetching your meal history."
              onRetry={load}
            />
          )}

          {!loading && !missingTable && !loadError && allMeals.length === 0 && (
            <EmptyState
              icon={<UtensilsIcon size={40} color="var(--text-muted)" />}
              title="No meals logged yet"
              sub="Log your first meal above to start tracking calories and macros."
            />
          )}

          {!loading && !missingTable && !loadError && allMeals.length > 0 && (
            <>
              <HistoryControls
                search={search}
                onSearch={setSearch}
                range={range}
                onRange={setRange}
                placeholder="Search meals..."
              />

              {dayGroups.length === 0 && (
                <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-muted)', padding: '20px 0' }}>
                  No meals match your filters.
                </p>
              )}

              <div className="flex flex-col gap-3">
                {dayGroups.slice(0, visibleGroups).map(g => (
                  <Card key={g.date} noPadding>
                    <div
                      className="flex items-center justify-between flex-wrap gap-x-3"
                      style={{ padding: '6px 14px', borderBottom: '1px solid var(--border-faint)' }}
                    >
                      <div className="flex items-center gap-2">
                        <FlameIcon size={14} color="var(--accent)" />
                        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{formatDate(g.date)}</span>
                      </div>
                      <span className="flex items-center gap-2 flex-wrap">
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-tertiary)' }}>
                          {g.calories.toLocaleString()} cal · {Math.round(g.protein)}g P
                        </span>
                        {g.date !== logDate && (
                          <button type="button" onClick={() => void copyDay(g.meals)} aria-label={`Copy ${formatDate(g.date)} to ${logDate === todayStr ? 'today' : formatDate(logDate)}`}
                            style={{ minHeight: 44, padding: '0 10px', borderRadius: 10, fontSize: 11, fontWeight: 700, background: 'var(--surface-1)', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                            Copy to {logDate === todayStr ? 'today' : formatDate(logDate)}
                          </button>
                        )}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      {g.meals.map(m => (
                        <button
                          key={m.id}
                          onClick={() => openEdit(m)}
                          className="flex items-center justify-between text-left"
                          style={{ padding: '8px 14px', background: 'none', border: 'none', cursor: 'pointer' }}
                        >
                          <span style={{ fontSize: 12, color: 'var(--text-secondary)', minWidth: 0 }}>
                            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>{m.meal_type}</span>
                            {m.name ? ` · ${m.name}` : ''}
                          </span>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-tertiary)', flexShrink: 0, marginLeft: 8 }}>
                            {n(m.calories)} cal
                          </span>
                        </button>
                      ))}
                    </div>
                  </Card>
                ))}
              </div>

              {dayGroups.length > visibleGroups && (
                <button
                  onClick={() => setVisibleGroups(v => v + 20)}
                  className="w-full mt-3 py-2.5 rounded-xl font-semibold text-sm"
                  style={{ background: 'var(--input-bg)', color: 'var(--accent)', border: '1px solid var(--border)', cursor: 'pointer' }}
                >
                  Show more
                </button>
              )}
            </>
          )}
        </div>

      </PageWrapper>

      {toast && <Toast key={toastSeq} message={toast} onDone={() => { setToast(null); setToastUndo(undefined) }} onUndo={toastUndo} />}

      {editMeal && (
        <EditModal
          title={`Edit — ${formatDate(editMeal.date)}`}
          onClose={() => setEditMeal(null)}
          onDelete={deleteMeal}
          onSave={saveEdit}
          saving={savingEdit}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {editMeal && (
              <button type="button" onClick={() => void logAgain(editMeal)}
                style={{ minHeight: 44, borderRadius: 12, fontSize: 14, fontWeight: 700, background: 'var(--surface-1)', border: '1.5px solid var(--border-default)', color: 'var(--text-primary)', cursor: 'pointer' }}>
                Log again {logDate === todayStr ? 'today' : `on ${formatDate(logDate)}`} as {logType}
              </button>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 13, color: 'var(--text-muted)' }}>Meal</label>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {MEAL_TYPES.map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setEditVals(v => ({ ...v, meal_type: t }))}
                    style={{
                      flex: 1, minWidth: 64, padding: '6px 4px', borderRadius: 8, fontSize: 11, fontWeight: 700,
                      background: editVals.meal_type === t ? 'var(--accent)' : 'var(--input-bg)',
                      color: editVals.meal_type === t ? 'var(--base-bg)' : 'var(--text-muted)',
                      border: `1px solid ${editVals.meal_type === t ? 'var(--accent)' : 'var(--border)'}`,
                      cursor: 'pointer',
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            {([
              { label: 'Name',        key: 'name'      as const, type: 'text' },
              { label: 'Calories',    key: 'calories'  as const, type: 'number' },
              { label: 'Protein (g)', key: 'protein_g' as const, type: 'number' },
              { label: 'Carbs (g)',   key: 'carbs_g'   as const, type: 'number' },
              { label: 'Fat (g)',     key: 'fat_g'     as const, type: 'number' },
              { label: 'Fiber (g)',   key: 'fiber_g'   as const, type: 'number' },
              { label: 'Sugar (g)',   key: 'sugar_g'   as const, type: 'number' },
              { label: 'Sodium (mg)', key: 'sodium_mg' as const, type: 'number' },
            ]).map(({ label, key, type }) => (
              <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 13, color: 'var(--text-muted)' }}>{label}</label>
                <input
                  type={type}
                  value={editVals[key]}
                  onChange={e => setEditVals(v => ({ ...v, [key]: e.target.value }))}
                  style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text-primary)', fontSize: 14, width: '100%' }}
                />
              </div>
            ))}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 13, color: 'var(--text-muted)' }}>Notes</label>
              <textarea
                value={editVals.notes}
                onChange={e => setEditVals(v => ({ ...v, notes: e.target.value }))}
                rows={2}
                style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text-primary)', fontSize: 14, width: '100%', resize: 'none' }}
              />
            </div>
          </div>
        </EditModal>
      )}
    </>
  )
}
