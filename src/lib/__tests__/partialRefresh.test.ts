import { describe, expect, it } from 'vitest'
import { fetchXPAndStats } from '../xp'

type Row = Record<string, unknown>

// Minimal in-memory stand-in for the Supabase query builder used by fetchXPAndStats/fetchAll.
function fakeClient(db: Record<string, Row[]>) {
  const from = (table: string) => {
    let rows = (db[table] ?? []).map(r => ({ ...r }))
    const b = {
      select: () => b,
      eq: (col: string, val: unknown) => { rows = rows.filter(r => r[col] === val); return b },
      not: (col: string, _op: string, _v: unknown) => { rows = rows.filter(r => r[col] != null); return b },
      order: () => b,
      range: (from: number, to: number) => { rows = rows.slice(from, to + 1); return b },
      then: (res: (v: { data: Row[]; error: null }) => unknown) => Promise.resolve({ data: rows, error: null }).then(res),
    }
    return b
  }
  // No RPC: forces the row-based aggregate path, which is the one a partial refresh feeds.
  const rpc = () => Promise.resolve({ data: null, error: { message: 'missing' } })
  return { from, rpc } as never
}

const U = 'u1'
const D = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

function baseDb(): Record<string, Row[]> {
  return {
    lifting_log: [{ id: 1, user_id: U, date: D(2), lift: 'Bench', est_1rm: 200, weight: 175, sets: 3, reps: 5 }],
    pr_history: [{ id: 1, user_id: U, lift: 'Bench', est_1rm: 200, date: D(2) }],
    sleep_log: [{ id: 1, user_id: U, date: D(1), hours_slept: 7.5, is_nap: false }],
    mood_log: [{ id: 1, user_id: U, date: D(1), mood: 7 }],
    water_log: [{ id: 1, user_id: U, date: D(0), oz: 24 }],
    cardio_sessions: [{ id: 1, user_id: U, date: D(3), distance_miles: 3, activity: 'run' }],
    goals: [], body_measurements: [], challenges: [],
  }
}

describe('partial refresh', () => {
  it('matches a full fetch when only the hinted tables changed', async () => {
    const db = baseDb()
    const client = fakeClient(db)
    const first = await fetchXPAndStats(client, U)

    db.sleep_log.push({ id: 2, user_id: U, date: D(0), hours_slept: 8, is_nap: false })
    db.water_log.push({ id: 2, user_id: U, date: D(0), oz: 48 })
    const partial = await fetchXPAndStats(client, U, { prev: first.rawRows, tables: ['sleep_log', 'water_log'] })
    const full = await fetchXPAndStats(client, U)

    expect(partial.totalXP).toBe(full.totalXP)
    expect(partial.seasonXP).toBe(full.seasonXP)
    expect(partial.stats).toEqual(full.stats)
    expect(partial.rawRows).toEqual(full.rawRows)
    expect(full.totalXP).toBeGreaterThan(first.totalXP)
  })

  it('matches for a lift that also writes a PR row', async () => {
    const db = baseDb()
    const client = fakeClient(db)
    const first = await fetchXPAndStats(client, U)
    db.lifting_log.push({ id: 2, user_id: U, date: D(0), lift: 'Bench', est_1rm: 215, weight: 185, sets: 3, reps: 5 })
    db.pr_history.push({ id: 2, user_id: U, lift: 'Bench', est_1rm: 215, date: D(0) })
    const partial = await fetchXPAndStats(client, U, { prev: first.rawRows, tables: ['lifting_log', 'pr_history'] })
    const full = await fetchXPAndStats(client, U)
    expect(partial).toEqual(full)
  })

  it('a missing hint leaves that table stale (why callers must name every table they wrote)', async () => {
    const db = baseDb()
    const client = fakeClient(db)
    const first = await fetchXPAndStats(client, U)
    db.mood_log.push({ id: 2, user_id: U, date: D(0), mood: 9 })
    const partial = await fetchXPAndStats(client, U, { prev: first.rawRows, tables: ['sleep_log'] })
    const full = await fetchXPAndStats(client, U)
    expect(partial.rawRows.moodRows.length).toBe(1)
    expect(full.rawRows.moodRows.length).toBe(2)
  })
})
