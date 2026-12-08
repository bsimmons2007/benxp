import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useXPEvents } from '../../pages/XPHistory'
import { useAchievements } from '../../hooks/useAchievements'
import { OnThisDayCard } from '../OnThisDayCard'
import { supabase } from '../../lib/supabase'
import { getProgress } from '../../lib/challenges'
import { localDateStr } from '../../lib/utils'

const HIDDEN_ON = ['/strength', '/challenges', '/quests', '/leaderboard', '/settings', '/login', '/reset-password', '/auth/callback', '/terms', '/privacy', '/dev']

function Panel({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 14, padding: 14 }}>
      <p className="font-mono" style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--text-tertiary)', margin: '0 0 10px' }}>{label}</p>
      {children}
    </section>
  )
}

function ThisWeek() {
  const { events } = useXPEvents()
  const days = useMemo(() => {
    const out: { key: string; label: string; xp: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i)
      out.push({ key: localDateStr(d), label: d.toLocaleDateString('en-US', { weekday: 'narrow' }), xp: 0 })
    }
    for (const e of events) { const day = out.find(x => x.key === e.date); if (day) day.xp += e.xp }
    return out
  }, [events])
  const max = Math.max(1, ...days.map(d => d.xp))
  const total = days.reduce((s, d) => s + d.xp, 0)
  return (
    <Panel label="This week">
      <p className="font-mono" style={{ fontSize: 20, fontWeight: 700, margin: '0 0 10px', color: 'var(--text-primary)' }}>{total.toLocaleString()} XP</p>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 56 }}>
        {days.map((d, i) => (
          <div key={d.key} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <div style={{ width: '100%', height: Math.max(3, (d.xp / max) * 44), borderRadius: 3, background: i === 6 ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 35%, var(--surface-2))' }} />
            <span className="font-mono" style={{ fontSize: 9, color: 'var(--text-tertiary)' }}>{d.label}</span>
          </div>
        ))}
      </div>
    </Panel>
  )
}

function NextUp() {
  const [best, setBest] = useState<{ name: string; pct: number; xp: number } | null>(null)
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data } = await supabase.from('challenges').select('challenge_name, notes, tier, target, xp_reward')
        .eq('user_id', user.id).in('tier', ['Weekly', 'Monthly']).eq('status', 'active')
      if (!data?.length) return
      const prog = await Promise.all(data.map((c: { notes: string | null; tier: string }) =>
        getProgress(supabase, c.notes ?? '', c.tier as 'Weekly' | 'Monthly', user.id)))
      let top: { name: string; pct: number; xp: number } | null = null
      data.forEach((c: { challenge_name: string; target: string | null; xp_reward: number }, i: number) => {
        const pct = Math.min(1, prog[i] / (parseFloat(c.target ?? '1') || 1))
        if (pct < 1 && (!top || pct > top.pct)) top = { name: c.challenge_name, pct, xp: c.xp_reward }
      })
      if (!cancelled) setBest(top)
    })()
    return () => { cancelled = true }
  }, [])
  if (!best) return null
  return (
    <Link to="/challenges" style={{ textDecoration: 'none' }}>
      <Panel label="Next up">
        <p style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{best.name}</p>
        <div style={{ height: 6, borderRadius: 3, background: 'var(--surface-2)', overflow: 'hidden' }}>
          <div style={{ width: `${Math.round(best.pct * 100)}%`, height: '100%', background: 'var(--accent)' }} />
        </div>
        <p className="font-mono" style={{ margin: '6px 0 0', fontSize: 11, color: 'var(--text-secondary)' }}>{Math.round(best.pct * 100)}% · +{best.xp} XP</p>
      </Panel>
    </Link>
  )
}

function NearlyUnlocked() {
  const { unearned } = useAchievements()
  const picks = unearned.slice(0, 3)
  if (!picks.length) return null
  return (
    <Panel label="Nearly unlocked">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {picks.map(b => (
          <div key={b.id}>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{b.name}</p>
            <p style={{ margin: 0, fontSize: 11, color: 'var(--text-secondary)' }}>{b.description}</p>
          </div>
        ))}
      </div>
    </Panel>
  )
}

export function DesktopRail() {
  const { pathname } = useLocation()
  const hidden = HIDDEN_ON.some(p => pathname === p || pathname.startsWith(p + '/'))
  useEffect(() => {
    if (hidden) return
    document.documentElement.setAttribute('data-rail', '')
    return () => document.documentElement.removeAttribute('data-rail')
  }, [hidden])
  if (hidden) return null
  return (
    <aside className="desktop-rail" aria-label="Summary">
      <ThisWeek />
      <NextUp />
      <OnThisDayCard />
      <NearlyUnlocked />
    </aside>
  )
}
