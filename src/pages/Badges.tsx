import { useMemo, useState } from 'react'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { BadgeIcon } from '../components/ui/Icon'
import { useAchievements, type Badge } from '../hooks/useAchievements'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { usePageTitle } from '../hooks/usePageTitle'
import { toneAt, MONO_LABEL } from '../components/stats-pages/ledger'

const TONE_ORDER = [0, 1, 5, 6, 4, 3]

const GROUPS: { id: string; label: string; cats: Badge['category'][] }[] = [
  { id: 'all', label: 'All', cats: [] },
  { id: 'lifting', label: 'Lifting', cats: ['lifting'] },
  { id: 'cardio', label: 'Cardio', cats: ['cardio', 'skate', 'hiking'] },
  { id: 'sleep', label: 'Sleep', cats: ['sleep'] },
  { id: 'sports', label: 'Sports', cats: ['basketball', 'pickleball', 'golf', 'disc_golf', 'table_tennis', 'chess', 'pool', 'volleyball', 'spikeball', 'multisport'] },
  { id: 'reading', label: 'Reading', cats: ['books'] },
  { id: 'life', label: 'Life', cats: ['general', 'consistency', 'wellness', 'nutrition', 'challenges', 'fortnite'] },
]

export function Badges() {
  usePageTitle('Badges')
  const desktop = useIsDesktop()
  const { badges, earned, loading } = useAchievements()
  const [group, setGroup] = useState('all')
  const [picked, setPicked] = useState<Badge | null>(null)

  const visible = useMemo(() => {
    const g = GROUPS.find(x => x.id === group)
    const list = badges.filter(b => !b.secret || b.earned)
    const filtered = g && g.cats.length ? list.filter(b => g.cats.includes(b.category)) : list
    return [...filtered].sort((a, b) => Number(b.earned) - Number(a.earned))
  }, [badges, group])
  const total = badges.filter(b => !b.secret).length

  return (
    <>
      <TopBar title="Badges" />
      <PageWrapper>
        <div style={{ marginBottom: 14 }}>
          <h1 style={{ fontSize: desktop ? 34 : 26, lineHeight: 1.05, fontWeight: 700, letterSpacing: '-0.03em', color: 'var(--text-primary)', margin: 0 }}>Badges</h1>
          <p className="font-mono" style={{ ...MONO_LABEL, letterSpacing: '0.08em', color: 'var(--text-secondary)', marginTop: 6 }}>
            {loading ? '-' : `${earned.length} OF ${total}${desktop ? '' : ' EARNED'}`}
          </p>
        </div>

        {!desktop && (
          <div className="flex gap-1.5 mb-3" style={{ overflowX: 'auto', scrollbarWidth: 'none' }}>
            {GROUPS.map(g => {
              const on = group === g.id
              return (
                <button key={g.id} type="button" aria-pressed={on} onClick={() => setGroup(g.id)}
                  style={{
                    flexShrink: 0, minHeight: 36, padding: '0 14px', borderRadius: 18, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                    background: on ? 'var(--text-primary)' : 'transparent', color: on ? 'var(--surface-0)' : 'var(--text-primary)',
                    border: `1.5px solid ${on ? 'var(--text-primary)' : 'var(--border-default)'}`,
                  }}>{g.label}</button>
              )
            })}
          </div>
        )}

        {loading ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', paddingTop: 40 }}>Loading badges...</p>
        ) : desktop ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 14 }}>
            {visible.map((b, i) => {
              const t = toneAt(TONE_ORDER[i % TONE_ORDER.length])
              return (
                <div key={b.id} title={`${b.name}: ${b.description}`}
                  style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 14, height: 130, boxSizing: 'border-box', opacity: b.earned ? 1 : 0.45, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <span style={{ width: 44, height: 44, borderRadius: 14, background: t.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <BadgeIcon icon={b.icon} size={24} color={t.fg} />
                  </span>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{b.name}</div>
                </div>
              )
            })}
          </div>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
              {visible.map((b, i) => {
                const t = toneAt(TONE_ORDER[i % TONE_ORDER.length])
                return (
                  <button key={b.id} type="button" aria-label={b.name} onClick={() => setPicked(b)}
                    style={{
                      aspectRatio: '1', borderRadius: 18, padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: b.earned ? t.bg : 'color-mix(in srgb, var(--border-default) 45%, var(--surface-0))',
                      border: b.earned ? '2px solid var(--color-ink)' : '1px solid var(--border-default)',
                      opacity: b.earned ? 1 : 0.6,
                    }}>
                    <BadgeIcon icon={b.icon} size={28} color={b.earned ? t.fg : 'var(--text-secondary)'} />
                  </button>
                )
              })}
            </div>
            {picked && (
              <div style={{ marginTop: 14, background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 14 }}>
                <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{picked.name}</p>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>{picked.description}</p>
                <p className="font-mono" style={{ fontSize: 11, marginTop: 6, color: picked.earned ? 'var(--green)' : 'var(--text-secondary)' }}>
                  {picked.earned ? `Earned${picked.earnedDate ? ` ${picked.earnedDate}` : ''}` : 'Not earned yet'}
                </p>
              </div>
            )}
          </>
        )}
      </PageWrapper>
    </>
  )
}
