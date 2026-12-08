import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { localDateStr } from '../lib/utils'
import { liftKey } from '../lib/liftNames'
import type { Goal } from '../types'

export interface MetricValues {
  squat_1rm:          number
  bench_1rm:          number
  deadlift_1rm:       number
  total_skate_miles:  number
  total_cardio_miles: number
  books_read:         number
  fn_wins:            number
  avg_sleep:          number
  meal_log_days:      number
  nutrition_full_days: number
  bb_games:           number
  bb_points:          number
  chess_rating:       number
  golf_best_vs_par:   number
  pb_wins:            number
  hike_miles:         number
}

export function useMetricValues() {
  const [vals, setVals] = useState<MetricValues | null>(null)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const thirtyDaysAgo = new Date()
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
      const cutoff = localDateStr(thirtyDaysAgo)

      const [prs, skate, cardio, books, wins, sleep, meals, basketball, chess, golf, pickleball, hiking] = await Promise.all([
        supabase.from('pr_history').select('lift, est_1rm').eq('user_id', user.id),
        supabase.from('skate_sessions').select('miles').eq('user_id', user.id),
        supabase.from('cardio_sessions').select('distance_miles').eq('user_id', user.id),
        supabase.from('books').select('id').eq('user_id', user.id).not('date_finished', 'is', null),
        supabase.from('fortnite_games').select('id').eq('user_id', user.id).eq('win', true),
        supabase.from('sleep_log').select('hours_slept').eq('user_id', user.id).eq('is_nap', false).gte('date', cutoff),
        supabase.from('meals').select('date').eq('user_id', user.id),
        supabase.from('basketball_sessions').select('points').eq('user_id', user.id),
        supabase.from('chess_games').select('rating_after').eq('user_id', user.id),
        supabase.from('golf_rounds').select('score, par').eq('user_id', user.id),
        supabase.from('pickleball_games').select('id').eq('user_id', user.id).eq('win', true),
        supabase.from('hiking_sessions').select('distance_miles').eq('user_id', user.id),
      ])

      const bestPR = (lift: string) =>
        (prs.data ?? [])
          .filter((r: { lift: string; est_1rm: number }) => liftKey(r.lift) === lift)
          .reduce((m: number, r: { lift: string; est_1rm: number }) => Math.max(m, r.est_1rm), 0)

      const sleepRows = sleep.data ?? []
      const avgSleep  = sleepRows.length
        ? sleepRows.reduce((s: number, r: { hours_slept: number }) => s + (r.hours_slept ?? 0), 0) / sleepRows.length
        : 0

      // meals table may not exist yet (phase7 migration) — error -> empty rows, degrades silently
      const mealsByDate: Record<string, number> = {}
      for (const r of (meals.data ?? []) as { date: string }[]) mealsByDate[r.date] = (mealsByDate[r.date] ?? 0) + 1
      const mealLogDays  = Object.keys(mealsByDate).length
      const fullDays     = Object.values(mealsByDate).filter(c => c >= 3).length

      const chessRatings = (chess.data ?? []).map((r: { rating_after: number | null }) => r.rating_after).filter((r): r is number => r != null)
      const bestChessRating = chessRatings.length ? Math.max(...chessRatings) : 0

      const golfVsPar = (golf.data ?? []).map((r: { score: number; par: number }) => r.par - r.score)
      const bestGolfVsPar = golfVsPar.length ? Math.max(...golfVsPar) : 0

      setVals({
        squat_1rm:          bestPR('Squat'),
        bench_1rm:          bestPR('Bench'),
        deadlift_1rm:       bestPR('Deadlift'),
        total_skate_miles:  (skate.data ?? []).reduce((s: number, r: { miles: number }) => s + r.miles, 0),
        total_cardio_miles: (cardio.data ?? []).reduce((s: number, r: { distance_miles: number }) => s + r.distance_miles, 0),
        books_read:         books.data?.length ?? 0,
        fn_wins:            wins.data?.length ?? 0,
        avg_sleep:          Math.round(avgSleep * 10) / 10,
        meal_log_days:      mealLogDays,
        nutrition_full_days: fullDays,
        bb_games:           basketball.data?.length ?? 0,
        bb_points:          (basketball.data ?? []).reduce((s: number, r: { points: number }) => s + (r.points ?? 0), 0),
        chess_rating:       bestChessRating,
        golf_best_vs_par:   bestGolfVsPar,
        pb_wins:            pickleball.data?.length ?? 0,
        hike_miles:         (hiking.data ?? []).reduce((s: number, r: { distance_miles: number }) => s + (r.distance_miles ?? 0), 0),
      })
    }
    load()
  }, [])

  return vals
}

export interface NewGoalInput {
  title: string
  metric_key: string
  target_value: number
  target_unit: string
  xp_reward: number
  status?: 'active'
}

export type InsertGoalResult = { kind: 'no-user' } | { kind: 'error' } | { kind: 'ok'; id: string }

export async function insertGoal(input: NewGoalInput): Promise<InsertGoalResult> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { kind: 'no-user' }
  const { data: inserted, error } = await supabase.from('goals').insert({
    user_id: user.id,
    ...input,
  }).select('id').single()
  if (error || !inserted) return { kind: 'error' }
  return { kind: 'ok', id: inserted.id }
}

export async function removeGoal(id: string): Promise<void> {
  await supabase.from('goals').delete().eq('id', id)
}

export async function markGoalComplete(id: string): Promise<boolean> {
  const { error } = await supabase.from('goals').update({ status: 'completed', completed_at: new Date().toISOString() }).eq('id', id)
  return !error
}

export function useGoalsList() {
  const [goals, setGoals] = useState<Goal[]>([])

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data } = await supabase.from('goals').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    setGoals((data ?? []) as Goal[])
  }, [])

  useEffect(() => { load() }, [load])

  return { goals, load }
}
