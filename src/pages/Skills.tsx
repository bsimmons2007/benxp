import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { SectionIcon } from '../components/ui/Icon'
import { useSkills } from '../hooks/useSkills'
import { SKILL_DEFS, type SkillKey } from '../lib/skills'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { usePageTitle } from '../hooks/usePageTitle'
import { MONO_LABEL, BIG_NUM } from '../components/stats-pages/ledger'

const SKILL_COLOR: Record<SkillKey, string> = {
  lifting: 'var(--accent)',
  cardio: 'var(--cat-cardio)',
  sleep: 'var(--cat-sleep)',
  reading: 'var(--tier-monthly)',
  sports: 'var(--green)',
  nutrition: 'var(--cat-mood)',
  fortnite: 'var(--cat-gaming)',
}

export function Skills() {
  usePageTitle('Skill trees')
  const desktop = useIsDesktop()
  const { skills, loading } = useSkills()
  return (
    <>
      <TopBar title="Skill trees" />
      <PageWrapper>
        <div style={{ marginBottom: 20 }}>
          <h1 style={{ fontSize: desktop ? 34 : 26, lineHeight: 1.05, fontWeight: 700, letterSpacing: '-0.03em', color: 'var(--text-primary)', margin: 0 }}>Skill trees</h1>
          <p className="font-mono" style={{ ...MONO_LABEL, letterSpacing: '0.08em', color: 'var(--text-secondary)', marginTop: 6 }}>{skills.length || 7} TREES</p>
        </div>
        {loading ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', paddingTop: 40 }}>Loading skills...</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: desktop ? 'repeat(3, minmax(0, 1fr))' : '1fr', gap: desktop ? 14 : 10 }}>
            {skills.map(sk => {
              const def = SKILL_DEFS[sk.key]
              const color = SKILL_COLOR[sk.key] ?? 'var(--accent)'
              return (
                <div key={sk.key} style={{ background: 'var(--surface-1)', border: '1px solid var(--border-default)', borderRadius: 18, padding: 20, boxSizing: 'border-box' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 40, height: 40, borderRadius: 12, background: color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <SectionIcon sectionKey={def.icon} size={20} color="var(--surface-1)" />
                      </span>
                      <b style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>{def.label}</b>
                    </div>
                    <b style={{ ...BIG_NUM, fontSize: 34, color }}>{sk.level}</b>
                  </div>
                  <div style={{ height: 8, borderRadius: 4, background: 'var(--border-default)', margin: '12px 0 4px' }}>
                    <div style={{ width: `${Math.min(Math.max(sk.progress, 0), 1) * 100}%`, height: 8, borderRadius: 4, background: color }} />
                  </div>
                  <div className="font-mono" style={{ ...MONO_LABEL, color: 'var(--text-secondary)' }}>TITLE: {sk.title.toUpperCase()}</div>
                </div>
              )
            })}
          </div>
        )}
      </PageWrapper>
    </>
  )
}
