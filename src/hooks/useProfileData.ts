import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { localDateStr } from '../lib/utils'

export function useActivityHeatmapData() {
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoaded(true); return }
      const year  = new Date().getFullYear()
      const start = `${year}-01-01`
      const end   = `${year}-12-31`

      const [lifting, skate, games, books, sleep, mood, cardio] = await Promise.all([
        supabase.from('lifting_log').select('date').eq('user_id', user.id).gte('date', start).lte('date', end),
        supabase.from('skate_sessions').select('date').eq('user_id', user.id).gte('date', start).lte('date', end),
        supabase.from('fortnite_games').select('date').eq('user_id', user.id).gte('date', start).lte('date', end),
        supabase.from('books').select('date_finished').eq('user_id', user.id).not('date_finished', 'is', null).gte('date_finished', start).lte('date_finished', end),
        supabase.from('sleep_log').select('date').eq('user_id', user.id).gte('date', start).lte('date', end),
        supabase.from('mood_log').select('date').eq('user_id', user.id).gte('date', start).lte('date', end),
        supabase.from('cardio_sessions').select('date').eq('user_id', user.id).gte('date', start).lte('date', end),
      ])

      const c: Record<string, number> = {}
      const bump = (d: string) => { c[d] = (c[d] ?? 0) + 1 }
      ;(lifting.data ?? []).forEach((r: { date: string }) => bump(r.date))
      ;(skate.data   ?? []).forEach((r: { date: string }) => bump(r.date))
      ;(games.data   ?? []).forEach((r: { date: string }) => bump(r.date))
      ;(books.data   ?? []).forEach((r: { date_finished: string }) => bump(r.date_finished))
      ;(sleep.data   ?? []).forEach((r: { date: string }) => bump(r.date))
      ;(mood.data    ?? []).forEach((r: { date: string }) => bump(r.date))
      ;(cardio.data  ?? []).forEach((r: { date: string }) => bump(r.date))

      setCounts(c)
      setLoaded(true)
    }
    load()
  }, [])

  return { counts, loaded }
}

export function useConsistencyScore() {
  const [score, setScore] = useState<number | null>(null)
  const [activeDays, setActiveDays] = useState(0)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      // Look at last 30 days (local dates)
      const now   = new Date()
      const e = localDateStr(now)
      const s = localDateStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29))

      const [lifting, skate, games, sleep] = await Promise.all([
        supabase.from('lifting_log').select('date').eq('user_id', user.id).gte('date', s).lte('date', e),
        supabase.from('skate_sessions').select('date').eq('user_id', user.id).gte('date', s).lte('date', e),
        supabase.from('fortnite_games').select('date').eq('user_id', user.id).gte('date', s).lte('date', e),
        supabase.from('sleep_log').select('date').eq('user_id', user.id).gte('date', s).lte('date', e),
      ])

      const days = new Set([
        ...(lifting.data ?? []).map((r: { date: string }) => r.date),
        ...(skate.data   ?? []).map((r: { date: string }) => r.date),
        ...(games.data   ?? []).map((r: { date: string }) => r.date),
        ...(sleep.data   ?? []).map((r: { date: string }) => r.date),
      ])

      const active = days.size
      setActiveDays(active)
      setScore(Math.round((active / 30) * 100))
    }
    load()
  }, [])

  return { score, activeDays }
}

export function useLifetimeStats() {
  const [s, setS] = useState({ totalSets: 0, totalMiles: 0, totalWins: 0, booksRead: 0, totalPRs: 0, memberSince: '' })

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const memberSince = user.created_at
        ? new Date(user.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
        : ''

      const [sets, miles, wins, books, prs] = await Promise.all([
        supabase.from('lifting_log').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('skate_sessions').select('miles').eq('user_id', user.id),
        supabase.from('fortnite_games').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('win', true),
        supabase.from('books').select('id', { count: 'exact', head: true }).eq('user_id', user.id).not('date_finished', 'is', null),
        supabase.from('pr_history').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
      ])

      setS({
        totalSets:  sets.count ?? 0,
        totalMiles: (miles.data ?? []).reduce((a: number, r: { miles: number }) => a + r.miles, 0),
        totalWins:  wins.count ?? 0,
        booksRead:  books.count ?? 0,
        totalPRs:   prs.count ?? 0,
        memberSince,
      })
    }
    load()
  }, [])

  return s
}

export function useProfileAccount() {
  const [avatarUrl,       setAvatarUrl]       = useState<string | null>(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [avatarError,     setAvatarError]     = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setAvatarUrl(user?.user_metadata?.avatar_url ?? null)
    })
  }, [])

  async function updateName(name: string): Promise<boolean> {
    const { error } = await supabase.auth.updateUser({ data: { name } })
    return !error
  }

  async function uploadAvatar(file: File) {
    setAvatarError(null)
    setUploadingAvatar(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { setAvatarError('Not signed in'); return }

      const form = new FormData()
      form.append('avatar', file)

      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/upload-avatar`,
        { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}` }, body: form },
      )
      const json = await res.json()
      if (!res.ok) { setAvatarError(json.error ?? 'Upload failed'); return }
      setAvatarUrl(json.url)
    } catch {
      setAvatarError('Upload failed — try again')
    } finally {
      setUploadingAvatar(false)
    }
  }

  return { avatarUrl, uploadingAvatar, avatarError, updateName, uploadAvatar }
}
