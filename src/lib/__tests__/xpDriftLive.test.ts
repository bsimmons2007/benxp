import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'

// Third copy of the XP math is SQL. This pins the TS interface to the key list the live RPC was last
// verified to return, and requires every key (plus its _season twin) to appear in some migration.
const xp = readFileSync('src/lib/xp.ts', 'utf8')
const iface = xp.match(/export interface XPAggregates \{([\s\S]*?)\n\}/)?.[1] ?? ''
const tsKeys = [...iface.matchAll(/(\w+)\s*:\s*number/g)].map(m => m[1]).sort()
const live: string[] = JSON.parse(readFileSync('src/lib/__tests__/xpAggregateKeys.json', 'utf8')).keys
const allSql = readdirSync('migrations').filter(f => f.endsWith('.sql')).map(f => readFileSync(`migrations/${f}`, 'utf8')).join('\n')

describe('XP aggregates: TS vs SQL', () => {
  it('interface keys equal the verified live RPC keys', () => {
    expect(tsKeys.filter(k => !live.includes(k))).toEqual([])
    expect(live.filter(k => !tsKeys.includes(k))).toEqual([])
  })
  it('every key has a _season twin in some migration', () => {
    expect(tsKeys.filter(k => !allSql.includes(`'${k}_season'`))).toEqual([])
  })
  it('every key is defined in a migration file', () => {
    expect(tsKeys.filter(k => !allSql.includes(`'${k}'`))).toEqual([])
  })
})
