import { useMemo, useRef, useState } from 'react'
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
import { SkillTile } from '../components/stats-pages/SkillTile'
import { TONES, MONO_LABEL } from '../components/stats-pages/ledger'
import { useActivityHeatmapData, useConsistencyScore, useLifetimeStats, useProfileAccount } from '../hooks/useProfileData'
import { getLevelTitle, xpForLevel, seasonLevel, seasonProgress } from '../lib/xp'
import { getPref } from '../lib/prefs'
import { toRoman, today as appToday } from '../lib/utils'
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
import { Link } from 'react-router-dom'
import '../components/overlays/desktopPages.css'
import { useStore } from '../store/useStore'
import { usePageTitle } from '../hooks/usePageTitle'
import { toDisplayDistance, getDistanceUnit } from '../lib/units'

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

function badgeIcon(badge: Badge, size = 28, color = 'var(--accent)'): ReactNode {
  const Comp = BADGE_ICON[badge.id] ?? CATEGORY_DEFAULT[badge.category] ?? StarIcon
  return <Comp size={size} color={color} />
}

const BADGE_TONE_ORDER = [0, 1, 5, 6, 4, 3]

function BadgeTile({ badge, index }: { badge: Badge; index: number }) {
  const [hover, setHover] = useState(false)
  const t = TONES[BADGE_TONE_ORDER[index % BADGE_TONE_ORDER.length]]

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      title={`${badge.name}: ${badge.description}`}
      style={{
        position: 'relative',
        aspectRatio: '1', borderRadius: 18,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: badge.earned ? t.bg : 'color-mix(in srgb, var(--border-default) 45%, var(--surface-0))',
        border: badge.earned ? '2px solid var(--color-ink)' : '1px solid var(--border-default)',
        opacity: badge.earned ? 1 : 0.6,
        cursor: 'default',
      }}
    >
      {badgeIcon(badge, 28, badge.earned ? t.fg : 'var(--text-secondary)')}

      {/* Tooltip */}
      {hover && (
        <div style={{
          position: 'absolute', bottom: 'calc(100% + 8px)', left: '50%',
          transform: 'translateX(-50%)',
          background: 'var(--surface-1)',
          border: '1px solid var(--border-default)',
          borderRadius: 10, padding: '6px 10px',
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
  const { counts, loaded } = useActivityHeatmapData()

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

// ── Level avatar tiers ────────────────────────────────────────
const AVATAR_TIERS: { minLevel: number; Icon: IconComponent; title: string; desc: string; aura: string }[] = [
  { minLevel:  1, Icon: SproutIcon,  title: 'Seedling',  desc: 'Just starting out. Every rep counts.',   aura: 'var(--green)' },
  { minLevel:  6, Icon: SwordIcon,   title: 'Warrior',   desc: 'You fight for every gain.',              aura: 'var(--silver)' },
  { minLevel: 11, Icon: ShieldIcon,  title: 'Knight',    desc: 'Discipline is your armor.',              aura: 'var(--cat-cardio)' },
  { minLevel: 21, Icon: FlameIcon,   title: 'Blazer',    desc: 'Momentum catches fire.',                 aura: 'var(--cat-sports)' },
  { minLevel: 31, Icon: ZapIcon,     title: 'Striker',   desc: 'You move with electric purpose.',        aura: 'var(--gold)' },
  { minLevel: 41, Icon: SwimIcon,    title: 'Tidal',     desc: 'Unstoppable, consistent force.',         aura: 'var(--cat-cardio)' },
  { minLevel: 51, Icon: BirdIcon,    title: 'Apex',      desc: 'Above the grind. Soaring.',              aura: 'var(--cat-gaming)' },
  { minLevel: 66, Icon: StarIcon,    title: 'Legend',    desc: 'Your name echoes in the gym.',           aura: 'var(--gold)' },
  { minLevel: 81, Icon: CrownIcon,   title: 'Sovereign', desc: 'You rule your domain.',                  aura: 'var(--bronze)' },
  { minLevel: 96, Icon: DiamondIcon, title: 'Godlike',   desc: 'Transcendent. Few reach this height.',   aura: 'var(--cat-mood)' },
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
  const { avatarUrl, uploadingAvatar, avatarError, updateName, uploadAvatar: handleAvatarUpload } = useProfileAccount()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const refreshUser = useStore(s => s.refreshUser)
  const [editingName, setEditingName] = useState(false)
  const [nameInput,   setNameInput]   = useState('')
  const [nameSaving,  setNameSaving]  = useState(false)

  async function saveName() {
    if (!nameInput.trim()) return
    setNameSaving(true)
    const ok = await updateName(nameInput.trim())
    setNameSaving(false)
    if (ok) { setEditingName(false); refreshUser() }
  }

  const byCategory = CATEGORY_ORDER.map(cat => ({
    cat,
    label: CATEGORY_LABELS[cat],
    items: badges.filter(b => b.category === cat),
    earnedCount: badges.filter(b => b.category === cat && b.earned).length,
  })).filter(g => g.items.length > 0)

  const statsGrid = (
<div className="grid grid-cols-3 gap-2 mb-5">
          {[
            { label: 'Sets',        value: stats.totalSets.toLocaleString() },
            { label: getDistanceUnit() === 'km' ? 'Km' : 'Miles', value: toDisplayDistance(stats.totalMiles).toFixed(1) },
            { label: 'FN wins',     value: stats.totalWins },
            { label: 'Books',       value: stats.booksRead },
            { label: 'PRs',         value: stats.totalPRs },
            { label: 'Badges',      value: `${earned.length}/${badges.filter(b => !b.secret).length}` },
          ].map(s => (
            <div key={s.label} className="text-center" style={{
              background: 'var(--surface-1)',
              border: '1px solid var(--border-default)',
              borderRadius: 16, padding: '10px 4px',
            }}>
              <p style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700,
                color: 'var(--text-primary)', lineHeight: 1.1 }}>{s.value}</p>
              <p className="font-mono" style={{ fontSize: 10, fontWeight: 500, color: 'var(--text-secondary)', textTransform: 'uppercase', marginTop: 3 }}>{s.label}</p>
            </div>
          ))}
        </div>
  )

  const latestBadges = [...earned].sort((x, y) => (y.earnedDate ?? '').localeCompare(x.earnedDate ?? '')).slice(0, 6)

  return (
    <>
      <TopBar title="Profile" />
      <PageWrapper>
      <div className="dp-cols dp-profile">
      <div className="dp-col">

        {/* Hero card */}
        <div className="mb-4" style={{
          background: 'var(--color-ink)',
          color: 'var(--color-paper)',
          borderRadius: 28, padding: '20px 18px',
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
                  background: uploadingAvatar ? 'color-mix(in srgb, var(--color-ink) 45%, transparent)' : 'transparent',
                  transition: 'background 0.15s ease',
                }}
                  onMouseEnter={e => { if (!uploadingAvatar) e.currentTarget.style.background = 'color-mix(in srgb, var(--color-ink) 40%, transparent)' }}
                  onMouseLeave={e => { if (!uploadingAvatar) e.currentTarget.style.background = 'transparent' }}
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
                padding: '2px 7px', border: '2px solid var(--color-ink)',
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
                  <h2 style={{ fontSize: 26, fontWeight: 700,
                    color: 'var(--color-paper)', lineHeight: 1.1,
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
                color: 'var(--gold)', letterSpacing: '0.1em', textTransform: 'uppercase', fontFamily: 'var(--font-mono)', marginBottom: 4 }}>
                Level {displayLevel} / {title}
              </p>
              {stats.memberSince && (
                <p style={{ fontSize: 11, color: 'color-mix(in srgb, var(--color-paper) 70%, transparent)' }}>
                  Since {stats.memberSince}
                </p>
              )}
            </div>
          </div>

          {/* XP bar */}
          <div className="mt-5">
            <div className="flex justify-between mb-2" style={{ fontSize: 11, color: 'color-mix(in srgb, var(--color-paper) 70%, transparent)' }}>
              <span>Lv {displayLevel}</span>
              <span>{totalXP.toLocaleString()} XP · Lv {level + 1}</span>
            </div>
            <ProgressBar value={progress} height={5} />
            <p style={{ fontSize: 11, color: 'color-mix(in srgb, var(--color-paper) 55%, transparent)', marginTop: 4, textAlign: 'right' }}>
              {toNext.toLocaleString()} XP to next level
            </p>

            {/* Season level — XP earned this calendar year */}
            <div className="flex items-center justify-between mt-3" style={{ fontSize: 11, color: 'color-mix(in srgb, var(--color-paper) 70%, transparent)' }}>
              <span className="font-mono" style={{ display: 'inline-flex', alignItems: 'center', height: 22, padding: '0 10px', borderRadius: 11, background: 'var(--accent)', color: 'var(--color-ink)', fontWeight: 700 }}>SEASON {seasonYear}</span>
              <span className="font-mono">Lv {seasonLvl} · {seasonXP.toLocaleString()} XP · {seasonPct}%</span>
            </div>
            <ProgressBar value={seasonProgress(seasonXP)} height={4} />
          </div>
        </div>

        <LevelAvatar level={level} />

        <div className="hidden xl:block">{statsGrid}</div>
      </div>
      <div className="dp-col">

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

        <div className="xl:hidden">{statsGrid}</div>

        {/* Skill Mastery */}
        <div className="mb-2">
          <p style={{ ...MONO_LABEL, letterSpacing: '0.12em', color: 'var(--text-secondary)', marginBottom: 10 }}>Skill mastery</p>
          {skillsLoading ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading skills…</p>
          ) : (
            <div className="grid grid-cols-3 xl:grid-cols-2 gap-2">
              {skills.map((s, i) => <SkillTile key={s.key} skill={s} index={i} />)}
            </div>
          )}
        </div>

        {latestBadges.length > 0 && (
          <Card className="mb-3 hidden xl:block">
            <p style={{ ...MONO_LABEL, letterSpacing: '0.12em', color: 'var(--text-secondary)', marginBottom: 10 }}>Latest badges</p>
            <div className="flex gap-2.5">
              {latestBadges.map((b, i) => <div key={b.id} style={{ width: 64 }}><BadgeTile badge={b} index={i} /></div>)}
            </div>
          </Card>
        )}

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
                <div className="grid grid-cols-4 gap-2.5" style={{ marginTop: 10 }}>
                  {items.map((b, bi) => (
                    <BadgeTile key={b.id} badge={b} index={bi} />
                  ))}
                </div>
              )}
            </Card>
          ))
        )}
        {new Date().getMonth() === 11 && (
        <Link to="/wrapped" className="font-mono" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: 8, fontSize: 12, fontWeight: 700, letterSpacing: '0.1em', color: 'var(--text-secondary)' }}>
          YOUR {new Date().getFullYear()} WRAPPED
        </Link>
        )}
      </div>
      </div>
      </PageWrapper>
    </>
  )
}
