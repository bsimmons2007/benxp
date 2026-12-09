import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { getProgress } from '../../lib/challenges'
import { CHALLENGE_TEMPLATES } from '../../lib/challengeTemplates'
import { distanceLabel } from '../../lib/units'

const CARDIO_SECTIONS = new Set(['run', 'bike', 'swim', 'walk'])

interface Best { name: string; pct: number }

/** Nearest-to-done active weekly cardio quest (run/bike/swim/walk), or null. `refreshKey` re-checks after a log. */
function useCardioQuest(refreshKey: number): Best | null {
  const [best, setBest] = useState<Best | null>(null)
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data, error } = await supabase
        .from('challenges')
        .select('challenge_name, notes, target')
        .eq('user_id', user.id)
        .eq('tier', 'Weekly')
        .eq('status', 'active')
      if (error || !data?.length) { if (!cancelled) setBest(null); return }
      const rows = (data as { challenge_name: string; notes: string | null; target: string | null }[]).filter(c => {
        const t = CHALLENGE_TEMPLATES.find(x => x.key === c.notes)
        return t && CARDIO_SECTIONS.has(t.section)
      })
      if (!rows.length) { if (!cancelled) setBest(null); return }
      const prog = await Promise.all(rows.map(c => getProgress(supabase, c.notes ?? '', 'Weekly', user.id)))
      let top: Best | null = null
      for (let i = 0; i < rows.length; i++) {
        const target = parseFloat(rows[i].target ?? '1') || 1
        const pct = Math.min(1, prog[i] / target)
        const cur: Best | null = top
        if (!cur || (cur.pct >= 1 && pct < 1) || (pct < 1 && pct > cur.pct)) top = { name: rows[i].challenge_name, pct }
      }
      if (!cancelled) setBest(top)
    })()
    return () => { cancelled = true }
  }, [refreshKey])
  return best
}

/** "This week" miles + weekly cardio quest card (Cardio phone board). */
export function CardioWeekQuestCard({ weekMiles, refreshKey }: { weekMiles: number; refreshKey: number }) {
  const quest = useCardioQuest(refreshKey)
  return (
    <div style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 14, marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>This week</div>
          <div className="font-mono" style={{ fontSize: 26, fontWeight: 700 }}>{weekMiles.toFixed(1)} {distanceLabel()}</div>
        </div>
        {quest && (
          <div style={{ textAlign: 'right', minWidth: 0 }}>
            <div className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Quest</div>
            <div style={{ fontSize: 15, fontWeight: 700, marginTop: 6 }}>
              {quest.pct >= 1 ? 'Quest done' : `${quest.name}, ${Math.round(quest.pct * 100)}%`}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
