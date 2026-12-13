import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { RING_FUEL_START, RING_FUEL_MEALS } from '../dailyRing'

describe('fuel ring parity (extension + edge function)', () => {
  const ext = readFileSync('extension/lib.js', 'utf8')
  const edge = readFileSync('supabase/functions/send-notifications/index.ts', 'utf8')
  it('extension uses the same start date and meal count', () => {
    expect(ext).toContain(`const RING_FUEL_START = '${RING_FUEL_START}'`)
    expect(ext).toContain(`const FUEL_MEALS = ${RING_FUEL_MEALS}`)
  })
  it('edge function uses the same start date and meal count', () => {
    expect(edge).toContain(`const RING_FUEL_START = '${RING_FUEL_START}'`)
    expect(edge).toContain(`const RING_FUEL_MEALS = ${RING_FUEL_MEALS}`)
  })
})
