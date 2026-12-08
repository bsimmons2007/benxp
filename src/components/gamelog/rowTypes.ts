import type { PickleballGame, ChessGame, BasketballSession } from '../../types'

/** Columns added by migrations/sports-fields-ledger.sql; optional so older schemas still type-check. */
export type PickleballRow = PickleballGame & { partner?: string | null }
export type ChessRow = ChessGame & { opponent_rating?: number | null }
export type BasketballRow = BasketballSession & { win?: boolean | null; my_score?: number | null; opp_score?: number | null }

/** True when a PostgREST/Postgres error is about a column the migration has not added yet. */
export function isMissingColumn(err: { message?: string; code?: string } | null | undefined): boolean {
  if (!err) return false
  const m = (err.message ?? '').toLowerCase()
  return err.code === 'PGRST204' || err.code === '42703' || m.includes('column') || m.includes('schema cache')
}
