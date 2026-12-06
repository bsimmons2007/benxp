import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { PageWrapper } from '../components/layout/PageWrapper'
import { TopBar } from '../components/layout/TopBar'
import { Card } from '../components/ui/Card'
import { ProgressBar } from '../components/ui/ProgressBar'
import { useXP } from '../hooks/useXP'
import { useAchievements } from '../hooks/useAchievements'
import type { Badge } from '../hooks/useAchievements'
import { useSkills } from '../hooks/useSkills'
import { useUserName } from '../hooks/useUserName'
import { SkillCard } from '../components/ui/SkillCard'
import { supabase } from '../lib/supabase'
import { getLevelTitle, xpForLevel, seasonLevel, seasonProgress } from '../lib/xp'
import { getPref } from '../lib/prefs'
import { toRoman, today as appToday, localDateStr } from '../lib/utils'
import {
  PersonIcon, StarIcon, ZapIcon, FlameIcon, TrophyIcon, CheckIcon,
  SwordIcon, DumbbellIcon, SkateIcon, BookIcon, GamepadIcon, MoonIcon,
  BrainIcon, TargetIcon, CalendarIcon, ActivityIcon,
  CrownIcon, ShieldIcon, DiamondIcon, RocketIcon, MountainIcon,
  TrendingIcon, GridIcon, HeartIcon,
  BasketballIcon, GolfIcon, DiscIcon, TableTennisIcon, ChessIcon,
  VolleyballIcon, SpikeballIcon, PoolIcon,
  SwimIcon, SproutIcon, BirdIcon, UtensilsIcon,
  EditIcon, CloseIcon,
  type IconComponent,
} from '../components/ui/Icon'
import { useStore } from '../store/useStore'
import { usePageTitle } from '../hooks/usePageTitle'

const CATEGORY_LABELS: Record<Badge['category'], string> = {
  general:      'General',
  lifting:      'Lifting',
  skate:        'Skating',
  books:        'Books',
  fortnite:     'Fortnite',
  sleep:        'Sleep',
  challenges:   'Challenges',
  basketball:   'Hoops',
  pickleball:   'Pickleball',
  golf:         'Golf',
  disc_golf:    'Disc Golf',
  hiking:       'Hiking',
  table_tennis: 'Table Tennis',
  chess:        'Chess',
  pool:         'Pool',
  volleyball:   'Volleyball',
  spikeball:    'Spikeball',
  cardio:       'Cardio',
  nutrition:    'Nutrition',
  consistency:  'Consistency',
  wellness:     'Wellness',
  multisport:   'Multi-Sport',
}

const CATEGORY_ORDER: Badge['category'][] = [
  'general', 'lifting', 'skate', 'cardio', 'nutrition', 'books', 'sleep', 'challenges',
  'consistency', 'wellness', 'multisport',
  'fortnite', 'basketball', 'pickleball', 'golf', 'disc_golf', 'hiking',
  'table_tennis', 'chess', 'pool', 'volleyball', 'spikeball',
]

// Unique icon per badge — every badge gets its own identity
const BADGE_ICON: Record<string, IconComponent> = {
  // ── General XP ──────────────────────────────────────────
  first_login:         StarIcon,
  all_categories:      GridIcon,
  xp_500:              ZapIcon,
  xp_1000:             FlameIcon,
  xp_5000:             RocketIcon,
  xp_10000:            DiamondIcon,
  xp_25000:            CrownIcon,
  xp_50000:            StarIcon,
  xp_100000:           TrophyIcon,
  // ── Levels ──────────────────────────────────────────────
  level_5:             TrendingIcon,
  level_10:            TargetIcon,
  level_20:            ShieldIcon,
  level_25:            TrophyIcon,
  level_50:            CrownIcon,
  level_75:            DiamondIcon,
  level_100:           StarIcon,
  // ── Challenges ──────────────────────────────────────────
  challenges_1:        CheckIcon,
  challenges_5:        SwordIcon,
  challenges_10:       ShieldIcon,
  challenges_25:       TrophyIcon,
  challenges_50:       CrownIcon,
  challenges_75:       DiamondIcon,
  challenges_100:      StarIcon,
  // ── Lifting — Sets ──────────────────────────────────────
  lift_first:          DumbbellIcon,
  lift_50_sets:        ActivityIcon,
  lift_250_sets:       DumbbellIcon,
  lift_500_sets:       FlameIcon,
  lift_1000_sets:      ShieldIcon,
  lift_2000_sets:      CrownIcon,
  // ── Lifting — Days ──────────────────────────────────────
  lift_days_10:        CalendarIcon,
  lift_days_30:        CalendarIcon,
  lift_days_50:        TrendingIcon,
  lift_days_100:       TrophyIcon,
  lift_days_200:       ShieldIcon,
  lift_days_365:       CrownIcon,
  // ── Lifting — Streaks ───────────────────────────────────
  lift_streak_7:       FlameIcon,
  lift_streak_14:      FlameIcon,
  lift_streak_30:      RocketIcon,
  lift_streak_60:      DiamondIcon,
  // ── Lifting — PRs ───────────────────────────────────────
  lift_first_pr:       TrophyIcon,
  lift_10_prs:         TrophyIcon,
  lift_25_prs:         TargetIcon,
  lift_50_prs:         DiamondIcon,
  // ── Lifting — Volume ────────────────────────────────────
  vol_10k:             ActivityIcon,
  vol_50k:             TrendingIcon,
  vol_100k:            MountainIcon,
  vol_250k:            MountainIcon,
  vol_500k:            RocketIcon,
  vol_1m:              CrownIcon,
  // ── Powerlifting Total ───────────────────────────────────
  pl_total_1000:       TrophyIcon,
  pl_total_1500:       DiamondIcon,
  pl_total_2000:       CrownIcon,
  // ── Lifting — Bench ─────────────────────────────────────
  bench_95:            DumbbellIcon,
  bench_135:           DumbbellIcon,
  bench_185:           ShieldIcon,
  bench_225:           TrophyIcon,
  bench_275:           FlameIcon,
  bench_315:           DiamondIcon,
  bench_405:           CrownIcon,
  // ── Lifting — Squat ─────────────────────────────────────
  squat_135:           DumbbellIcon,
  squat_225:           FlameIcon,
  squat_315:           MountainIcon,
  squat_405:           DiamondIcon,
  squat_495:           CrownIcon,
  // ── Lifting — Deadlift ──────────────────────────────────
  dl_225:              DumbbellIcon,
  dl_315:              ActivityIcon,
  dl_405:              TrophyIcon,
  dl_500:              DiamondIcon,
  dl_600:              CrownIcon,
  // ── Lifting — Bodyweight ────────────────────────────────
  lift_all_three:      TrophyIcon,
  pullup_1:            ActivityIcon,
  pullup_5:            ActivityIcon,
  pullup_10:           TrophyIcon,
  pullup_15:           ShieldIcon,
  pullup_20:           CrownIcon,
  pushup_20:           ActivityIcon,
  pushup_50:           FlameIcon,
  pushup_100:          CrownIcon,
  // ── Skate ───────────────────────────────────────────────
  skate_first:         SkateIcon,
  skate_10_sessions:   SkateIcon,
  skate_50_sessions:   ZapIcon,
  skate_100_sessions:  FlameIcon,
  skate_200_sessions:  DiamondIcon,
  skate_3mi_session:   ZapIcon,
  skate_5mi_session:   RocketIcon,
  skate_10mi_session:  DiamondIcon,
  skate_10_miles:      SkateIcon,
  skate_20_miles:      TrendingIcon,
  skate_50_miles:      TrendingIcon,
  skate_100_miles:     TrophyIcon,
  skate_200_miles:     ShieldIcon,
  skate_500_miles:     RocketIcon,
  skate_1000_miles:    CrownIcon,
  skate_streak_7:      FlameIcon,
  skate_streak_30:     RocketIcon,
  // ── Books ───────────────────────────────────────────────
  book_first:          BookIcon,
  book_3:              TrendingIcon,
  book_5:              BookIcon,
  book_10:             BrainIcon,
  book_25:             BrainIcon,
  book_50:             StarIcon,
  book_100:            DiamondIcon,
  // ── Fortnite ────────────────────────────────────────────
  fn_10_games:         GamepadIcon,
  fn_50_games:         ShieldIcon,
  fn_100_games:        DiamondIcon,
  fn_first_win:        TrophyIcon,
  fn_5_wins:           TrophyIcon,
  fn_25_wins:          TargetIcon,
  fn_50_wins:          GamepadIcon,
  fn_100_wins:         SwordIcon,
  fn_500_wins:         CrownIcon,
  fn_100_kills:        SwordIcon,
  fn_500_kills:        SwordIcon,
  fn_1000_kills:       CrownIcon,
  fn_10_kills_game:    ZapIcon,
  fn_20_kills_game:    DiamondIcon,
  fn_accuracy_30:      TargetIcon,
  fn_accuracy_50:      DiamondIcon,
  fn_accuracy_70:      CrownIcon,
  // ── Sleep ───────────────────────────────────────────────
  sleep_first:         MoonIcon,
  sleep_7_nights:      MoonIcon,
  sleep_30_nights:     StarIcon,
  sleep_50_nights:     StarIcon,
  sleep_100_nights:    TrophyIcon,
  sleep_good_3:        MoonIcon,
  sleep_good_14:       ShieldIcon,
  sleep_good_30:       StarIcon,
  sleep_good_60:       TrophyIcon,
  sleep_good_90:       DiamondIcon,
  sleep_streak_7:      FlameIcon,
  sleep_streak_30:     DiamondIcon,
  sleep_perfect_5:     MoonIcon,
  sleep_perfect_10:    CrownIcon,
  sleep_perfect_20:    DiamondIcon,
  sleep_400h:          HeartIcon,
  sleep_1000h:         CrownIcon,
  // ── Basketball ──────────────────────────────────────────
  bb_first:            BasketballIcon,
  bb_10_sessions:      BasketballIcon,
  bb_century:          TrophyIcon,
  bb_buckets:          FlameIcon,
  bb_sharp:            TargetIcon,
  // ── Pickleball ──────────────────────────────────────────
  pb_first_win:        TargetIcon,
  pb_10_wins:          TargetIcon,
  pb_25_wins:          TrophyIcon,
  pb_50_wins:          CrownIcon,
  // ── Golf ────────────────────────────────────────────────
  golf_first:          GolfIcon,
  golf_18_holes:       GolfIcon,
  golf_10_rounds:      TrophyIcon,
  golf_under_par:      TargetIcon,
  golf_eagle_round:    CrownIcon,
  // ── Disc Golf ───────────────────────────────────────────
  dg_first:            DiscIcon,
  dg_10_rounds:        TrophyIcon,
  dg_under_par:        TargetIcon,
  dg_birdie_machine:   CrownIcon,
  // ── Hiking ──────────────────────────────────────────────
  hike_first:          MountainIcon,
  hike_10mi:           MountainIcon,
  hike_50mi:           TrophyIcon,
  hike_100mi:          CrownIcon,
  hike_summit:         RocketIcon,
  hike_vert_mile:      DiamondIcon,
  hike_expert:         ShieldIcon,
  // ── Table Tennis ────────────────────────────────────────
  tt_first_win:        TableTennisIcon,
  tt_10_wins:          TrophyIcon,
  tt_25_wins:          TrophyIcon,
  tt_50_wins:          CrownIcon,
  tt_shut_out:         DiamondIcon,
  // ── Chess ───────────────────────────────────────────────
  chess_first:         ChessIcon,
  chess_first_win:     TrophyIcon,
  chess_10_wins:       TrophyIcon,
  chess_draw_5:        ShieldIcon,
  chess_openings:      BrainIcon,
  chess_1500:          DiamondIcon,
  chess_1800:          CrownIcon,
  // ── Pool ────────────────────────────────────────────────
  pool_first_win:      PoolIcon,
  pool_first_bar:      TrophyIcon,
  pool_10_wins:        TrophyIcon,
  pool_25_wins:        ShieldIcon,
  pool_bar_10:         CrownIcon,
  // ── Volleyball ──────────────────────────────────────────
  vb_first_win:        VolleyballIcon,
  vb_10_wins:          TrophyIcon,
  vb_25_wins:          TrophyIcon,
  vb_beach_bum:        StarIcon,
  vb_net_master:       CrownIcon,
  // ── Spikeball ───────────────────────────────────────────
  sb_first_win:        SpikeballIcon,
  sb_10_wins:          TrophyIcon,
  sb_25_wins:          CrownIcon,
  // ── Cardio ──────────────────────────────────────────────
  cardio_first:        ActivityIcon,
  cardio_5k:           ZapIcon,
  cardio_10k:          RocketIcon,
  cardio_half:         CrownIcon,
  cardio_100mi:        TrophyIcon,
  // ── Consistency ─────────────────────────────────────────
  log_streak_3:        CalendarIcon,
  log_streak_7:        FlameIcon,
  log_streak_14:       RocketIcon,
  log_streak_30:       DiamondIcon,
  log_streak_100:      CrownIcon,
  // ── Multi-Sport ──────────────────────────────────────────
  sports_triple:       TrophyIcon,
  sports_five:         ShieldIcon,
  sports_eight:        DiamondIcon,
  sports_all:          CrownIcon,
  // ── Wellness ────────────────────────────────────────────
  mood_first:          BrainIcon,
  mood_14_logs:        BrainIcon,
  mood_30_logs:        StarIcon,
  mood_100_logs:       DiamondIcon,
  mood_avg_8:          RocketIcon,
  water_streak_7:      ZapIcon,
  water_streak_30:     CrownIcon,
}

const CATEGORY_DEFAULT: Record<Badge['category'], IconComponent> = {
  general:      StarIcon,
  lifting:      DumbbellIcon,
  skate:        SkateIcon,
  books:        BookIcon,
  fortnite:     GamepadIcon,
  sleep:        MoonIcon,
  challenges:   SwordIcon,
  basketball:   BasketballIcon,
  pickleball:   TargetIcon,
  golf:         GolfIcon,
  disc_golf:    DiscIcon,
  hiking:       MountainIcon,
  table_tennis: TableTennisIcon,
  chess:        ChessIcon,
  pool:         PoolIcon,
  volleyball:   VolleyballIcon,
  spikeball:    SpikeballIcon,
  cardio:       ActivityIcon,
  nutrition:    UtensilsIcon,
  consistency:  CalendarIcon,
  wellness:     BrainIcon,
  multisport:   TrophyIcon,
}

function badgeIcon(badge: Badge, size = 22): ReactNode {
  const Comp = BADGE_ICON[badge.id] ?? CATEGORY_DEFAULT[badge.category] ?? StarIcon
  return <Comp size={size} color="var(--accent)" />
}

function BadgeTile({ badge }: { badge: Badge }) {
  const [hover, setHover] = useState(false)

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        position: 'relative',
        width: 56, height: 56, borderRadius: 14,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: badge.earned
          ? 'var(--surface-1)'
          : 'var(--surface-0)',
        border: badge.earned
          ? '1px solid var(--border)'
          : '1px solid var(--border-faint)',
        boxShadow: badge.earned ? 'var(--shadow-md)' : 'none',
        filter: badge.earned ? 'none' : 'grayscale(1) brightness(0.55)',
        transition: 'transform 0.15s ease, box-shadow 0.15s ease',
        transform: hover && badge.earned ? 'translateY(-2px) scale(1.05)' : 'none',
        cursor: 'default',
      }}
    >
      {badgeIcon(badge)}

      {/* Tooltip */}
      {hover && (
        <div style={{
          position: 'absolute', bottom: 'calc(100% + 8px)', left: '50%',
          transform: 'translateX(-50%)',
          background: 'var(--surface-2)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 8, padding: '6px 10px',
          whiteSpace: 'nowrap', zIndex: 50,
          pointerEvents: 'none',
          boxShadow: 'var(--shadow-md)',
        }}>
          <p style={{ color: 'var(--text-primary)', fontSize: 12, fontWeight: 700, marginBottom: 2 }}>{badge.name}</p>
          <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{badge.description}</p>
          {badge.earned && badge.earnedDate && (
            <p style={{ color: 'var(--accent)', fontSize: 11, marginTop: 2 }}>
              Earned {badge.earnedDate}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

const HEATMAP_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const CELL = 11
const GAP  = 2

function ActivityHeatmap() {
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

  const year  = new Date().getFullYear()
  const today = appToday()

  const { weeks, monthCols } = useMemo(() => {
    const allDays: string[] = []
    const cur = new Date(Date.UTC(year, 0, 1))
    while (cur.getUTCFullYear() === year) {
      allDays.push(cur.toISOString().split('T')[0])
      cur.setUTCDate(cur.getUTCDate() + 1)
    }

    const startDow = new Date(Date.UTC(year, 0, 1)).getUTCDay()
    const padded: (string | null)[] = [...Array(startDow).fill(null), ...allDays]
    while (padded.length % 7 !== 0) padded.push(null)

    const weeks: (string | null)[][] = []
    for (let i = 0; i < padded.length; i += 7) weeks.push(padded.slice(i, i + 7))

    const monthCols: { label: string; col: number }[] = []
    let lastMonth = -1
    weeks.forEach((week, wi) => {
      const first = week.find(d => d !== null)
      if (!first) return
      const m = parseInt(first.split('-')[1]) - 1
      if (m !== lastMonth) { monthCols.push({ label: HEATMAP_MONTHS[m], col: wi }); lastMonth = m }
    })

    return { weeks, monthCols }
  }, [year])

  function cellBg(date: string | null): string {
    if (!date)        return 'transparent'
    if (date > today) return 'var(--border-subtle)'
    const n = counts[date] ?? 0
    if (n === 0) return 'var(--border-subtle)'
    if (n === 1) return 'color-mix(in srgb, var(--accent) 30%, transparent)'
    if (n === 2) return 'color-mix(in srgb, var(--accent) 55%, transparent)'
    if (n === 3) return 'color-mix(in srgb, var(--accent) 75%, transparent)'
    return 'var(--accent)'
  }

  function cellGlow(date: string | null): string | undefined {
    if (!date || date > today) return undefined
    const n = counts[date] ?? 0
    if (n >= 3) return '0 0 6px color-mix(in srgb, var(--accent) 50%, transparent)'
    if (n >= 2) return '0 0 4px color-mix(in srgb, var(--accent) 30%, transparent)'
    return undefined
  }

  return (
    <Card className="mb-5">
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
        <p style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-serif)', fontSize: 14, fontWeight: 700, letterSpacing: '0.05em' }}>
          {year} Activity
        </p>
        {loaded && (
          <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>
            {Object.keys(counts).length} active days
          </p>
        )}
      </div>
      {!loaded ? (
        <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>Loading…</p>
      ) : (
        <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
          <div style={{ display: 'block', width: 'fit-content', margin: '0 auto' }}>
            {/* Month labels */}
            <div style={{ display: 'flex', marginBottom: 4 }}>
              {weeks.map((_, wi) => {
                const mc = monthCols.find(m => m.col === wi)
                return (
                  <div key={wi} style={{ width: CELL + GAP, flexShrink: 0, position: 'relative' }}>
                    {mc && <span style={{ fontSize: 11, color: 'var(--text-muted)', userSelect: 'none', position: 'absolute', whiteSpace: 'nowrap' }}>{mc.label}</span>}
                  </div>
                )
              })}
            </div>
            {/* 7 rows × N week columns */}
            {[0,1,2,3,4,5,6].map(dow => (
              <div key={dow} style={{ display: 'flex', gap: GAP, marginBottom: GAP }}>
                {weeks.map((week, wi) => {
                  const date    = week[dow]
                  const isToday = date === today
                  return (
                    <div
                      key={wi}
                      title={date ?? undefined}
                      style={{
                        width: CELL, height: CELL, borderRadius: 3, flexShrink: 0,
                        background: cellBg(date),
                        outline: isToday ? '1.5px solid var(--accent)' : 'none',
                        outlineOffset: '-1px',
                        boxShadow: cellGlow(date),
                        transition: 'background 0.2s ease',
                      }}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}
      {/* Legend */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 8, justifyContent: 'flex-end' }}>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Less</span>
        {['var(--border-subtle)','color-mix(in srgb, var(--accent) 30%, transparent)','color-mix(in srgb, var(--accent) 55%, transparent)','color-mix(in srgb, var(--accent) 75%, transparent)','color-mix(in srgb, var(--accent) 95%, transparent)'].map((bg, i) => (
          <div key={i} style={{ width: CELL, height: CELL, borderRadius: 2, background: bg }} />
        ))}
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>More</span>
      </div>
    </Card>
  )
}

function useConsistencyScore() {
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

function useLifetimeStats() {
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

// ── Level avatar tiers ────────────────────────────────────────
const AVATAR_TIERS: { minLevel: number; Icon: IconComponent; title: string; desc: string; aura: string }[] = [
  { minLevel:  1, Icon: SproutIcon,  title: 'Seedling',  desc: 'Just starting out. Every rep counts.',   aura: 'var(--green)' },
  { minLevel:  6, Icon: SwordIcon,   title: 'Warrior',   desc: 'You fight for every gain.',              aura: 'var(--silver)' },
  { minLevel: 11, Icon: ShieldIcon,  title: 'Knight',    desc: 'Discipline is your armor.',              aura: '#60a5fa' },
  { minLevel: 21, Icon: FlameIcon,   title: 'Blazer',    desc: 'Momentum catches fire.',                 aura: '#fb923c' },
  { minLevel: 31, Icon: ZapIcon,     title: 'Striker',   desc: 'You move with electric purpose.',        aura: '#facc15' },
  { minLevel: 41, Icon: SwimIcon,    title: 'Tidal',     desc: 'Unstoppable, consistent force.',         aura: '#38bdf8' },
  { minLevel: 51, Icon: BirdIcon,    title: 'Apex',      desc: 'Above the grind. Soaring.',              aura: '#a78bfa' },
  { minLevel: 66, Icon: StarIcon,    title: 'Legend',    desc: 'Your name echoes in the gym.',           aura: 'var(--gold)' },
  { minLevel: 81, Icon: CrownIcon,   title: 'Sovereign', desc: 'You rule your domain.',                  aura: 'var(--bronze)' },
  { minLevel: 96, Icon: DiamondIcon, title: 'Godlike',   desc: 'Transcendent. Few reach this height.',   aura: '#e879f9' },
]

function getAvatarTier(level: number) {
  for (let i = AVATAR_TIERS.length - 1; i >= 0; i--) {
    if (level >= AVATAR_TIERS[i].minLevel) return { ...AVATAR_TIERS[i], index: i }
  }
  return { ...AVATAR_TIERS[0], index: 0 }
}

function LevelAvatar({ level }: { level: number }) {
  const tier     = getAvatarTier(level)
  const nextTier = AVATAR_TIERS[tier.index + 1]
  const pctToNext = nextTier
    ? ((level - tier.minLevel) / (nextTier.minLevel - tier.minLevel)) * 100
    : 100

  return (
    <div className="rounded-xl p-4 mb-4" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-subtle)' }}>
      <div className="flex items-center gap-4">
        {/* Avatar orb */}
        <div style={{
          position: 'relative', flexShrink: 0,
          width: 72, height: 72, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div style={{
            position: 'absolute', inset: 0, borderRadius: '50%',
            background: `color-mix(in srgb, ${tier.aura} 12%, transparent)`,
            animation: 'pulse 3s ease-in-out infinite',
          }} />
          <tier.Icon size={36} color={tier.aura} style={{ position: 'relative', zIndex: 1 }} />
        </div>

        {/* Tier info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="flex items-center gap-2 mb-0.5">
            <p style={{ fontSize: 15, fontWeight: 700, color: tier.aura }}>{tier.title}</p>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', background: 'var(--input-bg)', padding: '1px 6px', borderRadius: 4 }}>Tier {tier.index + 1}</span>
          </div>
          <p style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.4, marginBottom: 6 }}>{tier.desc}</p>
          {nextTier && (
            <>
              <div style={{ height: 3, borderRadius: 2, background: 'var(--input-bg)', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${pctToNext}%`, background: tier.aura, borderRadius: 2, transition: 'width 0.8s ease' }} />
              </div>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 3 }}>
                Lv {nextTier.minLevel} → <nextTier.Icon size={10} /> {nextTier.title}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export function Profile() {
  usePageTitle('Profile')
  const { totalXP, seasonXP, level, progress } = useXP()
  const seasonLvl = seasonLevel(seasonXP)
  const seasonPct = Math.round(seasonProgress(seasonXP) * 100)
  const seasonYear = new Date().getFullYear()
  const { badges, earned, loading }  = useAchievements()
  const [openCats, setOpenCats] = useState<Set<string>>(new Set())
  const { skills, loading: skillsLoading } = useSkills()
  const userName   = useUserName()
  const stats      = useLifetimeStats()
  const title      = getLevelTitle(level)
  const toNext     = xpForLevel(level + 1) - totalXP
  const levelStyle = getPref<'number' | 'roman'>('levelStyle', 'number')
  const displayLevel = levelStyle === 'roman' ? toRoman(level) : String(level)

  const { score: consistencyScore, activeDays } = useConsistencyScore()
  const [avatarUrl,       setAvatarUrl]       = useState<string | null>(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [avatarError,     setAvatarError]     = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const refreshUser = useStore(s => s.refreshUser)
  const [editingName, setEditingName] = useState(false)
  const [nameInput,   setNameInput]   = useState('')
  const [nameSaving,  setNameSaving]  = useState(false)

  async function saveName() {
    if (!nameInput.trim()) return
    setNameSaving(true)
    const { error } = await supabase.auth.updateUser({ data: { name: nameInput.trim() } })
    setNameSaving(false)
    if (!error) { setEditingName(false); refreshUser() }
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setAvatarUrl(user?.user_metadata?.avatar_url ?? null)
    })
  }, [])

  async function handleAvatarUpload(file: File) {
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

  const byCategory = CATEGORY_ORDER.map(cat => ({
    cat,
    label: CATEGORY_LABELS[cat],
    items: badges.filter(b => b.category === cat),
    earnedCount: badges.filter(b => b.category === cat && b.earned).length,
  })).filter(g => g.items.length > 0)

  return (
    <>
      <TopBar title="Profile" />
      <PageWrapper>

        {/* Hero card */}
        <div className="mb-5" style={{
          background: 'var(--surface-1)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 18, padding: '20px 18px',
        }}>
          <div className="flex items-center gap-4">
            {/* Avatar with decorative accent ring — tap to upload */}
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                style={{ display: 'none' }}
                onChange={e => {
                  const file = e.target.files?.[0]
                  if (file) handleAvatarUpload(file)
                  e.target.value = ''
                }}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                style={{
                  position: 'relative', width: 76, height: 76, borderRadius: '50%',
                  background: 'var(--input-bg)', overflow: 'hidden',
                  border: '2px solid var(--accent)',
                  cursor: uploadingAvatar ? 'wait' : 'pointer',
                  padding: 0,
                }}
                title="Change avatar"
              >
                {avatarUrl
                  ? <img src={avatarUrl} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : <PersonIcon size={32} color="var(--text-secondary)" />
                }
                {/* Camera overlay on hover */}
                <div style={{
                  position: 'absolute', inset: 0, borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: uploadingAvatar ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0)',
                  transition: 'background 0.15s ease',
                }}
                  onMouseEnter={e => { if (!uploadingAvatar) e.currentTarget.style.background = 'rgba(0,0,0,0.4)' }}
                  onMouseLeave={e => { if (!uploadingAvatar) e.currentTarget.style.background = 'rgba(0,0,0,0)' }}
                >
                  {uploadingAvatar
                    ? <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" style={{ animation: 'spin 0.8s linear infinite' }}><path d="M10 2a8 8 0 1 0 8 8" /></svg>
                    : <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0, transition: 'opacity 0.15s' }} className="avatar-cam"><path d="M1 7c0-1.1.9-2 2-2h1.2L6 3h8l1.8 2H17a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7Z"/><circle cx="10" cy="11" r="3"/></svg>
                  }
                </div>
              </button>
              {/* Level badge pill */}
              <div style={{
                position: 'absolute', bottom: -4, right: -4,
                background: 'var(--accent)', borderRadius: 10,
                padding: '2px 7px', border: '2px solid var(--base-bg)',
              }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--base-bg)' }}>
                  {displayLevel}
                </span>
              </div>
            </div>
            {avatarError && (
              <p style={{ position: 'absolute', fontSize: 11, color: 'var(--red)', marginTop: 2 }}>
                {avatarError}
              </p>
            )}

            {/* Name + title + member since */}
            <div style={{ flex: 1, minWidth: 0 }}>
              {editingName ? (
                <div className="flex items-center gap-2" style={{ marginBottom: 3 }}>
                  <input
                    autoFocus
                    value={nameInput}
                    onChange={e => setNameInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') saveName(); if (e.key === 'Escape') setEditingName(false) }}
                    placeholder="Your name"
                    style={{
                      flex: 1, minWidth: 0, padding: '4px 10px', borderRadius: 8,
                      fontSize: 16, fontWeight: 700, outline: 'none',
                      background: 'var(--input-bg)', border: '1px solid var(--accent)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    onClick={saveName}
                    disabled={nameSaving}
                    style={{ padding: '5px 10px', borderRadius: 8, fontSize: 11, fontWeight: 700, background: 'var(--accent)', color: 'var(--base-bg)', border: 'none', cursor: 'pointer', flexShrink: 0 }}
                  >
                    {nameSaving ? '…' : 'Save'}
                  </button>
                  <button
                    type="button"
                    aria-label="Cancel"
                    onClick={() => setEditingName(false)}
                    style={{ padding: 5, borderRadius: 8, background: 'var(--input-bg)', border: 'none', cursor: 'pointer', flexShrink: 0, display: 'flex' }}
                  >
                    <CloseIcon size={13} color="var(--text-muted)" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2" style={{ marginBottom: 3 }}>
                  <h2 style={{ fontSize: 20, fontWeight: 700,
                    color: 'var(--text-primary)', lineHeight: 1.1,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {userName || 'Player'}
                  </h2>
                  <button
                    aria-label="Edit name"
                    onClick={() => { setNameInput(userName || ''); setEditingName(true) }}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      width: 24, height: 24, borderRadius: 6, flexShrink: 0,
                      background: 'var(--input-bg)', border: 'none', cursor: 'pointer',
                    }}
                  >
                    <EditIcon size={11} color="var(--text-muted)" />
                  </button>
                </div>
              )}
              <p style={{ fontSize: 13, fontWeight: 700,
                color: 'var(--accent)', letterSpacing: '0.1em', textTransform: 'uppercase', fontFamily: 'var(--font-mono)', marginBottom: 4 }}>
                {title}
              </p>
              {stats.memberSince && (
                <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Since {stats.memberSince}
                </p>
              )}
            </div>
          </div>

          {/* XP bar */}
          <div className="mt-5">
            <div className="flex justify-between mb-2" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              <span>Lv {displayLevel}</span>
              <span>{totalXP.toLocaleString()} XP · Lv {level + 1}</span>
            </div>
            <ProgressBar value={progress} height={5} />
            <p style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4, textAlign: 'right' }}>
              {toNext.toLocaleString()} XP to next level
            </p>

            {/* Season level — XP earned this calendar year */}
            <div className="flex items-center justify-between mt-3" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              <span className="font-mono" style={{ color: 'var(--accent)' }}>SEASON {seasonYear}</span>
              <span className="font-mono">Lv {seasonLvl} · {seasonXP.toLocaleString()} XP · {seasonPct}%</span>
            </div>
            <ProgressBar value={seasonProgress(seasonXP)} height={4} />
          </div>
        </div>

        <LevelAvatar level={level} />

        {/* Activity Heatmap — hero position */}
        <ActivityHeatmap />

        {/* Consistency Score */}
        {consistencyScore !== null && (
          <Card className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <div>
                <p className="text-xs uppercase tracking-widest font-mono" style={{ color: 'var(--text-muted)' }}>Consistency Score</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{activeDays} active days in the last 30</p>
              </div>
              <span style={{
                fontSize: 32, fontWeight: 700,
                color: consistencyScore >= 70 ? 'var(--green)' : consistencyScore >= 40 ? 'var(--accent)' : 'var(--text-muted)', lineHeight: 1,
              }}>
                {consistencyScore}%
              </span>
            </div>
            <div style={{ height: 8, background: 'var(--input-bg)', borderRadius: 999, overflow: 'hidden' }}>
              <div style={{
                height: '100%',
                width: `${consistencyScore}%`,
                borderRadius: 999,
                background: consistencyScore >= 70
                  ? 'linear-gradient(90deg, color-mix(in srgb, var(--green) 70%, black), var(--green))'
                  : consistencyScore >= 40
                  ? 'linear-gradient(90deg, var(--accent), var(--gold))'
                  : 'var(--border-default)',
                transition: 'width 0.8s ease',
              }} />
            </div>
          </Card>
        )}

        {/* Lifetime stats — 2-col */}
        <div className="grid grid-cols-2 gap-2 mb-5">
          {[
            { label: 'Total Sets',  value: stats.totalSets.toLocaleString() },
            { label: 'Miles',       value: stats.totalMiles.toFixed(1) },
            { label: 'FN Wins',     value: stats.totalWins },
            { label: 'Books Read',  value: stats.booksRead },
            { label: 'Total PRs',   value: stats.totalPRs },
            { label: 'Badges',      value: `${earned.length}/${badges.filter(b => !b.secret).length}` },
          ].map(s => (
            <div key={s.label} style={{
              background: 'var(--surface-1)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 12, padding: '12px 14px',
            }}>
              <p className="section-label" style={{ marginBottom: 4 }}>{s.label}</p>
              <p style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700,
                color: 'var(--text-primary)', lineHeight: 1 }}>{s.value}</p>
            </div>
          ))}
        </div>

        {/* Skill Mastery */}
        <div className="mb-2">
          <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)',
            letterSpacing: '-0.015em', marginBottom: 12 }}>Skill Mastery</p>
          {skillsLoading ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading skills…</p>
          ) : (
            <div className="flex flex-col gap-2">
              {skills.map(s => <SkillCard key={s.key} skill={s} />)}
            </div>
          )}
        </div>

        {/* Badges by category */}
        {loading ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', paddingTop: 20 }}>Loading badges…</p>
        ) : (
          byCategory.map(({ cat, label, items, earnedCount }) => (
            <Card key={cat} className="mb-3">
              <button
                type="button"
                onClick={() => setOpenCats(prev => { const n = new Set(prev); if (n.has(cat)) n.delete(cat); else n.add(cat); return n })}
                aria-expanded={openCats.has(cat)}
                className="w-full flex items-center justify-between"
                style={{ minHeight: 44, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
              >
                <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>{label}</h3>
                <span className="font-mono" style={{ color: earnedCount === items.length ? 'var(--accent)' : 'var(--text-muted)', fontSize: 11 }}>
                  {earnedCount} of {items.length} earned
                </span>
              </button>
              {openCats.has(cat) && (
                <div className="flex flex-wrap gap-2" style={{ marginTop: 8 }}>
                  {items.map(b => (
                    <BadgeTile key={b.id} badge={b} />
                  ))}
                </div>
              )}
            </Card>
          ))
        )}
      </PageWrapper>
    </>
  )
}
