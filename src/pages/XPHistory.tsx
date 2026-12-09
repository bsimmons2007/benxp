import { toDisplayDistance, distanceLabel } from '../lib/units'
import { useMemo, useState } from 'react'
import { fmtWeight } from '../lib/units'
import { HistoryControls, HistoryShowMore, useHistoryFilter, HISTORY_RANGES } from '../components/ui/HistoryControls'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { SearchIcon } from '../components/ui/Icon'
import type { ReactNode } from 'react'
import { useXPHistory } from '../hooks/useXPHistory'
import type { XPSources } from '../hooks/useXPHistory'
import { XP_RATES } from '../lib/xp'
import { useXP } from '../hooks/useXP'
import { useStore } from '../store/useStore'
import { computeRing, loadRingSegments, RING_START } from '../lib/dailyRing'
import {
  DumbbellIcon, TrophyIcon, BookIcon, SkateIcon, GamepadIcon, MoonIcon, TargetIcon,
  ActivityIconComp, BasketballIcon, GolfIcon, DiscIcon, MountainIcon, TableTennisIcon,
  ChessIcon, PoolIcon, VolleyballIcon, SpikeballIcon, BrainIcon, DropletIcon, RulerIcon,
  ZapIcon,
} from '../components/ui/Icon'

const CAT_COLORS = {
  lift     : { icon: 'var(--accent)', bg: 'color-mix(in srgb, var(--accent) 14%, transparent)' },
  pr       : { icon: 'var(--gold)', bg: 'color-mix(in srgb, var(--gold) 14%, transparent)' },
  book     : { icon: 'var(--cat-books)', bg: 'color-mix(in srgb, var(--cat-books) 14%, transparent)' },
  skate    : { icon: 'var(--cat-cardio)', bg: 'color-mix(in srgb, var(--cat-cardio) 14%, transparent)' },
  gaming   : { icon: 'var(--cat-gaming)', bg: 'color-mix(in srgb, var(--cat-gaming) 14%, transparent)' },
  sleep    : { icon: 'var(--cat-sleep)', bg: 'color-mix(in srgb, var(--cat-sleep) 14%, transparent)' },
  challenge: { icon: 'var(--cat-wellness)', bg: 'color-mix(in srgb, var(--cat-wellness) 14%, transparent)' },
  cardio   : { icon: 'var(--cat-cardio)', bg: 'color-mix(in srgb, var(--cat-cardio) 14%, transparent)' },
  goal     : { icon: 'var(--gold)', bg: 'color-mix(in srgb, var(--gold) 14%, transparent)' },
  sport    : { icon: 'var(--cat-sports)', bg: 'color-mix(in srgb, var(--cat-sports) 14%, transparent)' },
  mood     : { icon: 'var(--cat-mood)', bg: 'color-mix(in srgb, var(--cat-mood) 14%, transparent)' },
  water    : { icon: 'var(--cat-cardio)', bg: 'color-mix(in srgb, var(--cat-cardio) 14%, transparent)' },
  measure  : { icon: 'var(--text-tertiary)', bg: 'color-mix(in srgb, var(--text-tertiary) 14%, transparent)' },
}

export interface XPEvent {
  date:      string
  label:     string
  icon:      ReactNode
  xp:        number
  key:       string
  iconBg:    string
}

export function buildXPEvents(sources: XPSources): XPEvent[] {
  const [
    lifting, prs, books, skate, games, sleep, challenges, cardio, goals,
    basketball, pickleball, golf, discGolf, hiking, tableTennis, chess,
    volleyball, spikeball, pool, mood, water, measurements,
  ] = sources

  const events: XPEvent[] = []

  // Lifting: group by date → one "Gym Day" event per day
  const liftByDay = new Map<string, number>()
  for (const r of (lifting.data ?? []) as { date: string }[]) {
    liftByDay.set(r.date, (liftByDay.get(r.date) ?? 0) + 1)
  }
  liftByDay.forEach((sets, date) => {
    events.push({
      date,
      label: `Gym Day — ${sets} set${sets !== 1 ? 's' : ''}`,
      icon: <DumbbellIcon size={18} color={CAT_COLORS.lift.icon} />,
      xp: sets * XP_RATES.per_set + XP_RATES.workout_day,
      key: `lift-${date}`,
      iconBg: CAT_COLORS.lift.bg,
    })
  })

  // PRs
  for (const r of (prs.data ?? []) as { date: string; lift: string; est_1rm: number }[]) {
    events.push({
      date: r.date,
      label: `New PR — ${r.lift} ${fmtWeight(r.est_1rm, undefined, 0)}`,
      icon: <TrophyIcon size={18} color={CAT_COLORS.pr.icon} />,
      xp: XP_RATES.new_pr,
      key: `pr-${r.date}-${r.lift}`,
      iconBg: CAT_COLORS.pr.bg,
    })
  }

  // Books
  for (const r of (books.data ?? []) as { date_finished: string; title: string }[]) {
    events.push({
      date: r.date_finished,
      label: r.title,
      icon: <BookIcon size={18} color={CAT_COLORS.book.icon} />,
      xp: XP_RATES.book_finished,
      key: `book-${r.date_finished}-${r.title}`,
      iconBg: CAT_COLORS.book.bg,
    })
  }

  // Skate sessions
  for (const r of (skate.data ?? []) as { date: string; miles: number }[]) {
    events.push({
      date: r.date,
      label: `${toDisplayDistance(r.miles)} ${distanceLabel() === 'km' ? 'km' : 'miles'} skated`,
      icon: <SkateIcon size={18} color={CAT_COLORS.skate.icon} />,
      xp: Math.round(r.miles * XP_RATES.skate_per_mile),
      key: `skate-${r.date}-${r.miles}`,
      iconBg: CAT_COLORS.skate.bg,
    })
  }

  // Fortnite wins — blitz rate + kill XP + index key to avoid same-day duplicates
  ;(games.data ?? []).forEach((r: { date: string; kills: number; mode: string | null }, i: number) => {
    const isBlitz = r.mode === 'Blitz' || (typeof r.mode === 'string' && r.mode.startsWith('Blitz '))
    const winXP   = isBlitz ? XP_RATES.fortnite_blitz_win : XP_RATES.fortnite_win
    events.push({
      date: r.date,
      label: `Fortnite Win${r.kills ? ` — ${r.kills} kills` : ''}${isBlitz ? ' · Blitz' : ''}`,
      icon: <GamepadIcon size={18} color={CAT_COLORS.gaming.icon} />,
      xp: winXP + (r.kills ?? 0) * XP_RATES.fortnite_kill,
      key: `fn-${r.date}-${i}`,
      iconBg: CAT_COLORS.gaming.bg,
    })
  })

  // Sleep logs
  for (const r of (sleep.data ?? []) as { date: string; hours_slept: number | null }[]) {
    const quality = (r.hours_slept ?? 0) >= 7
    events.push({
      date: r.date,
      label: `Sleep — ${r.hours_slept ?? '?'}h${quality ? ' · quality bonus' : ''}`,
      icon: <MoonIcon size={18} color={CAT_COLORS.sleep.icon} />,
      xp: XP_RATES.sleep_log + (quality ? XP_RATES.sleep_quality_bonus : 0),
      key: `sleep-${r.date}`,
      iconBg: CAT_COLORS.sleep.bg,
    })
  }

  // Challenges / Quests
  for (const r of (challenges.data ?? []) as { challenge_name: string; xp_reward: number; completed_at: string }[]) {
    events.push({
      date: r.completed_at.split('T')[0],
      label: r.challenge_name,
      icon: <TargetIcon size={18} color={CAT_COLORS.challenge.icon} />,
      xp: r.xp_reward ?? 0,
      key: `challenge-${r.completed_at}-${r.challenge_name}`,
      iconBg: CAT_COLORS.challenge.bg,
    })
  }

  // Cardio sessions
  for (const r of (cardio.data ?? []) as { date: string; activity: string; distance_miles: number }[]) {
    const actLabel = r.activity.charAt(0).toUpperCase() + r.activity.slice(1)
    const cardioRate = r.activity === 'run'  ? XP_RATES.cardio_run_per_mile
                     : r.activity === 'bike' ? XP_RATES.cardio_bike_per_mile
                     : r.activity === 'swim' ? XP_RATES.cardio_swim_per_mile
                     : r.activity === 'walk' ? XP_RATES.cardio_walk_per_mile
                     : XP_RATES.cardio_per_mile
    events.push({
      date: r.date,
      label: `${actLabel} — ${toDisplayDistance(r.distance_miles).toFixed(2)} ${distanceLabel()}`,
      icon: <ActivityIconComp activityKey={r.activity} size={18} color={CAT_COLORS.cardio.icon} />,
      xp: Math.round(r.distance_miles * cardioRate),
      key: `cardio-${r.date}-${r.activity}-${r.distance_miles}`,
      iconBg: CAT_COLORS.cardio.bg,
    })
  }

  // Goal completions
  ;(goals.data ?? []).forEach((r: { title: string; xp_reward: number; completed_at: string }, i: number) => {
    events.push({
      date: r.completed_at.split('T')[0],
      label: `Goal: ${r.title}`,
      icon: <TrophyIcon size={18} color={CAT_COLORS.goal.icon} />,
      xp: r.xp_reward ?? 0,
      key: `goal-${r.completed_at}-${i}`,
      iconBg: CAT_COLORS.goal.bg,
    })
  })

  // Basketball
  ;(basketball.data ?? []).forEach((r: { date: string; points: number }, i: number) => {
    events.push({
      date: r.date,
      label: `Basketball — ${r.points ?? 0} pts`,
      icon: <BasketballIcon size={18} color={CAT_COLORS.sport.icon} />,
      xp: XP_RATES.basketball_session + (r.points ?? 0) * XP_RATES.basketball_per_point,
      key: `bb-${r.date}-${i}`,
      iconBg: CAT_COLORS.sport.bg,
    })
  })

  // Pickleball
  ;(pickleball.data ?? []).forEach((r: { date: string; win: boolean }, i: number) => {
    events.push({
      date: r.date,
      label: `Pickleball — ${r.win ? 'Win' : 'Loss'}`,
      icon: <TargetIcon size={18} color={CAT_COLORS.sport.icon} />,
      xp: XP_RATES.pickleball_game + (r.win ? XP_RATES.pickleball_win : 0),
      key: `pb-${r.date}-${i}`,
      iconBg: CAT_COLORS.sport.bg,
    })
  })

  // Golf
  ;(golf.data ?? []).forEach((r: { date: string; score: number; par: number }, i: number) => {
    const vspar = r.score - r.par
    const vsStr = vspar === 0 ? 'E' : vspar > 0 ? `+${vspar}` : String(vspar)
    events.push({
      date: r.date,
      label: `Golf — ${vsStr} vs par`,
      icon: <GolfIcon size={18} color={CAT_COLORS.sport.icon} />,
      xp: XP_RATES.golf_round + (vspar < 0 ? Math.abs(vspar) * XP_RATES.golf_under_par : 0),
      key: `golf-${r.date}-${i}`,
      iconBg: CAT_COLORS.sport.bg,
    })
  })

  // Disc Golf
  ;(discGolf.data ?? []).forEach((r: { date: string; score: number; par: number }, i: number) => {
    const vspar = r.score - r.par
    const vsStr = vspar === 0 ? 'E' : vspar > 0 ? `+${vspar}` : String(vspar)
    events.push({
      date: r.date,
      label: `Disc Golf — ${vsStr} vs par`,
      icon: <DiscIcon size={18} color={CAT_COLORS.sport.icon} />,
      xp: XP_RATES.disc_golf_round + (vspar < 0 ? Math.abs(vspar) * XP_RATES.disc_golf_under_par : 0),
      key: `dg-${r.date}-${i}`,
      iconBg: CAT_COLORS.sport.bg,
    })
  })

  // Hiking
  ;(hiking.data ?? []).forEach((r: { date: string; distance_miles: number; elevation_gain_ft: number | null; trail: string | null }, i: number) => {
    const elevXP = Math.floor((r.elevation_gain_ft ?? 0) / 500) * XP_RATES.hiking_per_500ft
    events.push({
      date: r.date,
      label: `Hike${r.trail ? ` — ${r.trail}` : ''} · ${toDisplayDistance(r.distance_miles).toFixed(1)} ${distanceLabel()}`,
      icon: <MountainIcon size={18} color={CAT_COLORS.sport.icon} />,
      xp: Math.round(r.distance_miles * XP_RATES.hiking_per_mile + elevXP),
      key: `hike-${r.date}-${i}`,
      iconBg: CAT_COLORS.sport.bg,
    })
  })

  // Table Tennis
  ;(tableTennis.data ?? []).forEach((r: { date: string; win: boolean }, i: number) => {
    events.push({
      date: r.date,
      label: `Table Tennis — ${r.win ? 'Win' : 'Loss'}`,
      icon: <TableTennisIcon size={18} color={CAT_COLORS.sport.icon} />,
      xp: XP_RATES.table_tennis_game + (r.win ? XP_RATES.table_tennis_win : 0),
      key: `tt-${r.date}-${i}`,
      iconBg: CAT_COLORS.sport.bg,
    })
  })

  // Chess
  ;(chess.data ?? []).forEach((r: { date: string; result: string }, i: number) => {
    events.push({
      date: r.date,
      label: `Chess — ${r.result.charAt(0).toUpperCase() + r.result.slice(1)}`,
      icon: <ChessIcon size={18} color={CAT_COLORS.sport.icon} />,
      xp: XP_RATES.chess_game + (r.result === 'win' ? XP_RATES.chess_win : r.result === 'draw' ? XP_RATES.chess_draw : 0),
      key: `chess-${r.date}-${i}`,
      iconBg: CAT_COLORS.sport.bg,
    })
  })

  // Volleyball
  ;(volleyball.data ?? []).forEach((r: { date: string; win: boolean }, i: number) => {
    events.push({
      date: r.date,
      label: `Volleyball — ${r.win ? 'Win' : 'Loss'}`,
      icon: <VolleyballIcon size={18} color={CAT_COLORS.sport.icon} />,
      xp: XP_RATES.volleyball_game + (r.win ? XP_RATES.volleyball_win : 0),
      key: `vb-${r.date}-${i}`,
      iconBg: CAT_COLORS.sport.bg,
    })
  })

  // Spikeball
  ;(spikeball.data ?? []).forEach((r: { date: string; win: boolean }, i: number) => {
    events.push({
      date: r.date,
      label: `Spikeball — ${r.win ? 'Win' : 'Loss'}`,
      icon: <SpikeballIcon size={18} color={CAT_COLORS.sport.icon} />,
      xp: XP_RATES.spikeball_game + (r.win ? XP_RATES.spikeball_win : 0),
      key: `sb-${r.date}-${i}`,
      iconBg: CAT_COLORS.sport.bg,
    })
  })

  // Pool
  ;(pool.data ?? []).forEach((r: { date: string; win: boolean; break_and_run: boolean }, i: number) => {
    events.push({
      date: r.date,
      label: `Pool — ${r.win ? 'Win' : 'Loss'}${r.break_and_run ? ' · B&R' : ''}`,
      icon: <PoolIcon size={18} color={CAT_COLORS.sport.icon} />,
      xp: XP_RATES.pool_game + (r.win ? XP_RATES.pool_win : 0) + (r.break_and_run ? XP_RATES.pool_break_and_run : 0),
      key: `pool-${r.date}-${i}`,
      iconBg: CAT_COLORS.sport.bg,
    })
  })

  // Mood logs
  ;(mood.data ?? []).forEach((r: { date: string }, i: number) => {
    events.push({
      date: r.date,
      label: 'Mood logged',
      icon: <BrainIcon size={18} color={CAT_COLORS.mood.icon} />,
      xp: XP_RATES.mood_log,
      key: `mood-${r.date}-${i}`,
      iconBg: CAT_COLORS.mood.bg,
    })
  })

  // Water goal — group by date, award XP for days hitting 64 oz
  const waterByDate: Record<string, number> = {}
  for (const r of (water.data ?? []) as { date: string; oz: number }[]) {
    waterByDate[r.date] = (waterByDate[r.date] ?? 0) + Number(r.oz)
  }
  for (const [date, oz] of Object.entries(waterByDate)) {
    if (oz >= 64) {
      events.push({
        date,
        label: `Water goal · ${oz} oz`,
        icon: <DropletIcon size={18} color={CAT_COLORS.water.icon} />,
        xp: XP_RATES.water_goal_reached,
        key: `water-${date}`,
        iconBg: CAT_COLORS.water.bg,
      })
    }
  }

  // Body measurements
  ;(measurements.data ?? []).forEach((r: { date: string }, i: number) => {
    events.push({
      date: r.date,
      label: 'Body measurements logged',
      icon: <RulerIcon size={18} color={CAT_COLORS.measure.icon} />,
      xp: XP_RATES.measurement_log,
      key: `meas-${r.date}-${i}`,
      iconBg: CAT_COLORS.measure.bg,
    })
  })

  return events.sort((a, b) => b.date.localeCompare(a.date))
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1)
  if (date.getTime() === today.getTime()) return 'Today'
  if (date.getTime() === yesterday.getTime()) return 'Yesterday'
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const CAT_BY_PREFIX: Record<string, string> = {
  lift: 'Lifting', pr: 'Lifting', book: 'Books', skate: 'Cardio', cardio: 'Cardio', fn: 'Gaming', sleep: 'Sleep',
  challenge: 'Quests', goal: 'Quests', bb: 'Sports', pb: 'Sports', golf: 'Sports', dg: 'Sports', hike: 'Cardio',
  tt: 'Sports', chess: 'Sports', vb: 'Sports', sb: 'Sports', pool: 'Sports', mood: 'Wellness', water: 'Wellness',
  meas: 'Wellness', ring: 'Ring',
}

export function xpCategory(key: string): string {
  return CAT_BY_PREFIX[key.split('-')[0]] ?? 'Other'
}

/** All XP events (fetched sources + daily-ring bonuses), newest first. */
export function useXPEvents() {
  const { events: fetched, loading, loadError, reload } = useXPHistory<XPEvent>(buildXPEvents)
  const rawRows = useStore(s => s.rawRows)
  const events = useMemo(() => {
    if (!rawRows) return fetched
    const ring = computeRing(rawRows, '9999-12-31', loadRingSegments()).closedDates
      .filter(d => d >= RING_START)
      .map<XPEvent>(date => ({
        date,
        label: 'Daily ring closed',
        icon: <TargetIcon size={18} color="var(--green)" />,
        xp: XP_RATES.ring_day,
        key: `ring-${date}`,
        iconBg: 'color-mix(in srgb, var(--green) 14%, transparent)',
      }))
    return [...fetched, ...ring].sort((a, b) => b.date.localeCompare(a.date))
  }, [fetched, rawRows])
  return { events, loading, loadError, reload }
}

const SEARCH_FIELDS: (keyof XPEvent)[] = ['label']

export function XPHistoryContent() {
  const { events, loading, loadError, reload: load } = useXPEvents()
  const [visibleCount, setVisibleCount] = useState(20)
  const { totalXP, level, loading: xpLoading } = useXP()
  const { search, setSearch, range, setRange, filtered } = useHistoryFilter(events, SEARCH_FIELDS)
  const desktop = useIsDesktop()

  // Group events by date for visual separators (paginated)
  const visibleEvents = filtered.slice(0, visibleCount)
  const grouped: { date: string; items: XPEvent[]; dayTotal: number }[] = []
  for (const ev of visibleEvents) {
    const last = grouped[grouped.length - 1]
    if (last && last.date === ev.date) {
      last.items.push(ev)
      last.dayTotal += ev.xp
    } else {
      grouped.push({ date: ev.date, items: [ev], dayTotal: ev.xp })
    }
  }

  return (
    <>
        {!desktop && (
          <>
            <h2 style={{ fontFamily: 'var(--font-sans)', fontSize: 44, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
              History<span style={{ color: 'var(--accent)' }}>.</span>
            </h2>
            <p className="font-mono" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-tertiary)', margin: '8px 0 16px' }}>
              {xpLoading ? '-' : totalXP.toLocaleString()} XP / LEVEL {level} / {loading ? '-' : events.length.toLocaleString()} EVENTS
            </p>
            <HistoryControls
              search={search} onSearch={v => { setSearch(v); setVisibleCount(20) }}
              range={range} onRange={r => { setRange(r); setVisibleCount(20) }}
              placeholder="Search XP events..."
            />
          </>
        )}
        {desktop && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16, marginBottom: 14 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <span style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
                <SearchIcon size={16} color="var(--text-secondary)" />
              </span>
              <input
                type="search" value={search} aria-label="Search history" placeholder="Search your history"
                onChange={e => { setSearch(e.target.value); setVisibleCount(20) }}
                style={{ width: '100%', height: 48, padding: '0 16px 0 40px', borderRadius: 24, fontSize: 15, fontWeight: 500, background: 'var(--surface-1)', border: '1.5px solid var(--border-default)', color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box' }}
              />
            </div>
            {HISTORY_RANGES.map(r => {
              const on = range === r.key
              return (
                <button key={r.key} type="button" aria-pressed={on} onClick={() => { setRange(r.key); setVisibleCount(20) }}
                  style={{
                    height: 36, padding: '0 14px', borderRadius: 18, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                    background: on ? 'var(--text-primary)' : 'transparent', color: on ? 'var(--surface-0)' : 'var(--text-primary)',
                    border: `1.5px solid ${on ? 'var(--text-primary)' : 'var(--border-default)'}`,
                  }}>{r.label}</button>
              )
            })}
          </div>
        )}

        {/* Event list */}
        {loadError ? (
          <div className="flex flex-col items-center py-12 gap-3 fade-in">
            <p style={{ color: 'var(--text-tertiary)', fontSize: 14 }}>Could not load XP history</p>
            <button
              onClick={load}
              style={{ padding: '8px 20px', borderRadius: 10, fontSize: 13, fontWeight: 600, background: 'var(--accent)', color: 'var(--surface-0)', border: 'none', cursor: 'pointer' }}
            >
              Try again
            </button>
          </div>
        ) : loading ? (
          <p style={{ color: 'var(--text-tertiary)', textAlign: 'center', paddingTop: 40 }}>Loading…</p>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center py-16 fade-in" style={{ textAlign: 'center' }}>
            <div style={{ marginBottom: 16, opacity: 0.3 }}><ZapIcon size={48} color="var(--text-secondary)" /></div>
            <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>{events.length === 0 ? 'No XP earned yet' : 'No events match'}</p>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 240, lineHeight: 1.6 }}>
              {events.length === 0 ? 'Log a workout, finish a book, or get some sleep — every action earns XP.' : 'Try a different search or a wider range.'}
            </p>
          </div>
        ) : (
          <div>
            {grouped.map(group => desktop ? (
              <div key={group.date} style={{ display: 'flex', gap: 18, marginBottom: 16 }}>
                <div style={{ width: 150, flexShrink: 0, paddingTop: 12 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{formatDate(group.date)}</div>
                  <div style={{ fontSize: 36, lineHeight: 1.1, fontWeight: 700, letterSpacing: '-0.03em', color: 'var(--accent)' }}>+{group.dayTotal.toLocaleString()}</div>
                </div>
                <div style={{ flex: 1, minWidth: 0, background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: '4px 20px' }}>
                  {group.items.map((ev, idx) => (
                    <div key={ev.key} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, borderTop: idx === 0 ? 'none' : '1px solid var(--border-default)' }}>
                      <span style={{ width: 36, height: 36, borderRadius: 12, background: ev.iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{ev.icon}</span>
                      <div style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ev.label}</div>
                      <div className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>+{ev.xp}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div key={group.date} className="mb-3">
                {/* Date header with day total */}
                <div className="flex items-center justify-between px-1 mb-1.5">
                  <p className="section-label">{formatDate(group.date)}</p>
                  <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
                    +{group.dayTotal.toLocaleString()} XP
                  </p>
                </div>

                {/* Events for that day */}
                <div className="flex flex-col" style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, overflow: 'hidden' }}>
                  {group.items.map((ev, idx) => (
                    <div
                      key={ev.key}
                      className="flex items-center gap-3 px-3"
                      style={{ minHeight: 52, borderTop: idx === 0 ? 'none' : '1px solid var(--border-default)' }}
                    >
                      <div style={{
                        width: 32, height: 32, borderRadius: 16, flexShrink: 0,
                        background: ev.iconBg,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {ev.icon}
                      </div>
                      <span className="flex-1 text-sm" style={{ color: 'var(--text-primary)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ev.label}</span>
                      <span
                        className="font-bold shrink-0"
                        style={{ color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontSize: 22, letterSpacing: '-0.03em' }}
                      >
                        +{ev.xp}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {visibleCount < filtered.length && (
              <HistoryShowMore left={filtered.length - visibleCount} onClick={() => setVisibleCount(c => c + 20)} />
            )}
          </div>
        )}
    </>
  )
}
