import { describe, it, expect, vi, beforeEach } from 'vitest'

describe('offline insert wrapper', () => {
  const store = new Map<string, string>()
  beforeEach(() => {
    store.clear(); vi.resetModules()
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) }, removeItem: (k: string) => { store.delete(k) } })
    vi.stubGlobal('navigator', { onLine: false })
  })

  it('queues inserts and resolves a synthetic id while offline', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost:54321')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon')
    const { supabase } = await import('../supabase')
    const one = await supabase.from('water_log').insert({ user_id: 'u', date: '2026-12-06', oz: 8 }).select('id').single()
    expect(one.error).toBeNull()
    expect((one.data as { id: string }).id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-/)
    const bare = await supabase.from('mood_log').insert([{ user_id: 'u', mood: 5 }, { user_id: 'u', mood: 6 }])
    expect(bare.error).toBeNull()
    const q = JSON.parse(store.get('youxp-offline-queue') ?? '[]')
    expect(q.map((r: { table: string }) => r.table)).toEqual(['water_log', 'mood_log', 'mood_log'])
  })

  it('folds offline edits/deletes into the queued insert, queues others', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost:54321')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon')
    const { supabase } = await import('../supabase')
    const a = await supabase.from('water_log').insert({ user_id: 'u', oz: 8 }).select('id').single()
    const b = await supabase.from('water_log').insert({ user_id: 'u', oz: 16 }).select('id').single()
    await supabase.from('water_log').update({ oz: 24 }).eq('id', (a.data as { id: string }).id)
    await supabase.from('water_log').delete().eq('id', (b.data as { id: string }).id)
    await supabase.from('water_log').delete().eq('id', 'real-uuid')
    const q = JSON.parse(store.get('youxp-offline-queue') ?? '[]')
    expect(q).toHaveLength(2)
    expect(q[0].payload.oz).toBe(24)
    expect(q[1]).toMatchObject({ op: 'delete', filters: [['id', 'real-uuid']] })
  })
})
