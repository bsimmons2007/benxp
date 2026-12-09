import { describe, expect, it } from 'vitest'
import { checkForPR } from '../xp'

// Query builder that always fails, like a network-less client.
const offline = {
  from: () => {
    const b: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'in', 'neq', 'order', 'limit']) b[m] = () => b
    b.insert = () => ({ select: () => Promise.resolve({ data: [{ id: 'pr-1' }], error: null }) })
    b.then = (res: (v: unknown) => unknown) => Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }).then(res)
    return b
  },
} as never

describe('checkForPR offline fallback', () => {
  it('detects a PR against local rows when the query fails', async () => {
    const out: { prId?: string } = {}
    const rows = [{ lift: 'Bench', est_1rm: 200 }, { id: 'cur', lift: 'Bench', est_1rm: 999 }]
    expect(await checkForPR(offline, 'Bench', 210, '2026-12-08', 'cur', 'u', out, rows)).toBe(true)
    expect(out.prId).toBe('pr-1')
  })
  it('is not a PR when local best is higher, and a first-ever lift is not a PR', async () => {
    expect(await checkForPR(offline, 'Bench', 190, '2026-12-08', 'cur', 'u', {}, [{ lift: 'Bench', est_1rm: 200 }])).toBe(false)
    expect(await checkForPR(offline, 'Bench', 190, '2026-12-08', 'cur', 'u', {}, [])).toBe(false)
  })
})
