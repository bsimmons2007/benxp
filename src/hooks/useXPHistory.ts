import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export function fetchXPSources(userId: string) {
  return Promise.all([
    supabase.from('lifting_log').select('date').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('pr_history').select('date, lift, est_1rm').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('books').select('date_finished, title').eq('user_id', userId).not('date_finished', 'is', null).order('date_finished', { ascending: false }).limit(500),
    supabase.from('skate_sessions').select('date, miles').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('fortnite_games').select('date, kills, mode').eq('user_id', userId).eq('win', true).order('date', { ascending: false }).limit(500),
    supabase.from('sleep_log').select('date, hours_slept').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('challenges').select('challenge_name, xp_reward, completed_at').eq('user_id', userId).in('status', ['completed', 'claimed']).not('completed_at', 'is', null).order('completed_at', { ascending: false }).limit(500),
    supabase.from('cardio_sessions').select('date, activity, distance_miles').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('goals').select('title, xp_reward, completed_at').eq('user_id', userId).eq('status', 'completed').not('completed_at', 'is', null).order('completed_at', { ascending: false }).limit(500),
    supabase.from('basketball_sessions').select('date, points').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('pickleball_games').select('date, win').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('golf_rounds').select('date, score, par').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('disc_golf_rounds').select('date, score, par').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('hiking_sessions').select('date, distance_miles, elevation_gain_ft, trail').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('table_tennis_games').select('date, win').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('chess_games').select('date, result').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('volleyball_sessions').select('date, win').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('spikeball_games').select('date, win').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('pool_games').select('date, win, break_and_run').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('mood_log').select('date').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('water_log').select('date, oz').eq('user_id', userId).order('date', { ascending: false }).limit(500),
    supabase.from('body_measurements').select('date').eq('user_id', userId).order('date', { ascending: false }).limit(500),
  ])
}

export type XPSources = Awaited<ReturnType<typeof fetchXPSources>>

export function useXPHistory<T>(build: (sources: XPSources, userId: string) => T[]) {
  const [events, setEvents] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  const load = useCallback(async () => {
    setLoadError(false)
    setLoading(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }
      const sources = await fetchXPSources(user.id)
      setEvents(build(sources, user.id))
      setLoading(false)
    } catch {
      setLoadError(true)
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { load() }, [load])

  return { events, loading, loadError, reload: load }
}
