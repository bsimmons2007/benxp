import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

// get_xp_aggregates (latest migration), the XPAggregates interface in xp.ts and
// the n('...') reads in the edge function's userLevel() must all agree on keys.
const xp = readFileSync('src/lib/xp.ts', 'utf8')
const sql = readFileSync('migrations/phase8-season-and-indexes.sql', 'utf8')
const edge = readFileSync('supabase/functions/send-notifications/index.ts', 'utf8')

const iface = xp.match(/export interface XPAggregates \{([\s\S]*?)\n\}/)?.[1] ?? ''
const tsKeys = [...iface.matchAll(/(\w+)\s*:\s*number/g)].map(m => m[1])
const edgeKeys = [...edge.matchAll(/\bn\('(\w+)'\)/g)].map(m => m[1])

describe('XP aggregate keys', () => {
  it('parses the interface', () => expect(tsKeys.length).toBeGreaterThan(40))
  it('every interface key is produced by the SQL function', () => {
    expect(tsKeys.filter(k => !sql.includes(`'${k}'`))).toEqual([])
  })
  it('every key the edge function reads exists in the interface', () => {
    expect(edgeKeys.filter(k => !tsKeys.includes(k))).toEqual([])
  })
})
