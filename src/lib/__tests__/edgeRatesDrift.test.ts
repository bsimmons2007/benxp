import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { XP_RATES } from '../xp'

// edge function key -> XP_RATES key. Every edge key must be mapped, and every
// mapped pair must hold the same number, so a rate change in xp.ts that is not
// copied to supabase/functions/send-notifications fails here.
const MAP: Record<string, keyof typeof XP_RATES> = {
  per_set: 'per_set', workout_day: 'workout_day', new_pr: 'new_pr', book: 'book_finished',
  skate_mi: 'skate_per_mile', fn_win: 'fortnite_win', fn_blitz_win: 'fortnite_blitz_win', fn_kill: 'fortnite_kill',
  sleep: 'sleep_log', sleep_bonus: 'sleep_quality_bonus',
  cardio_run: 'cardio_run_per_mile', cardio_bike: 'cardio_bike_per_mile', cardio_swim: 'cardio_swim_per_mile',
  cardio_walk: 'cardio_walk_per_mile', cardio_other: 'cardio_per_mile',
  mood: 'mood_log', measurement: 'measurement_log', water_goal: 'water_goal_reached',
  bb_session: 'basketball_session', bb_point: 'basketball_per_point',
  pb_game: 'pickleball_game', pb_win: 'pickleball_win',
  golf_round: 'golf_round', golf_under_par: 'golf_under_par',
  dg_round: 'disc_golf_round', dg_under_par: 'disc_golf_under_par',
  hike_mi: 'hiking_per_mile', hike_500ft: 'hiking_per_500ft',
  tt_game: 'table_tennis_game', tt_win: 'table_tennis_win',
  chess_game: 'chess_game', chess_win: 'chess_win', chess_draw: 'chess_draw',
  vb_game: 'volleyball_game', vb_win: 'volleyball_win',
  sb_game: 'spikeball_game', sb_win: 'spikeball_win',
  pool_game: 'pool_game', pool_win: 'pool_win', pool_bnr: 'pool_break_and_run',
  meal: 'meal_logged', nutrition_full_day: 'nutrition_full_day', ring_day: 'ring_day',
}

function edgeRates(): Record<string, number> {
  const src = readFileSync('supabase/functions/send-notifications/index.ts', 'utf8')
  const block = src.match(/const XP = \{([\s\S]*?)\n\}/)?.[1] ?? ''
  const out: Record<string, number> = {}
  for (const m of block.matchAll(/(\w+):\s*(\d+)/g)) out[m[1]] = Number(m[2])
  return out
}

describe('send-notifications XP table', () => {
  const edge = edgeRates()
  it('parses the table', () => expect(Object.keys(edge).length).toBeGreaterThan(30))
  it('maps every edge key', () => {
    expect(Object.keys(edge).filter(k => !(k in MAP))).toEqual([])
  })
  it('matches XP_RATES', () => {
    for (const [k, v] of Object.entries(edge)) expect({ k, v }).toEqual({ k, v: XP_RATES[MAP[k]] })
  })
})
