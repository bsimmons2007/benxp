import { SectionIcon } from '../ui/Icon'
import { SKILL_DEFS } from '../../lib/skills'
import type { SkillState } from '../../lib/skills'
import { toneAt, BIG_NUM } from './ledger'

const SKILL_TONE_ORDER = [1, 3, 4, 2, 0, 5, 6]

export function SkillTile({ skill, index }: { skill: SkillState; index: number }) {
  const def = SKILL_DEFS[skill.key]
  const t = toneAt(SKILL_TONE_ORDER[index % SKILL_TONE_ORDER.length])

  return (
    <div
      className="card-animate"
      style={{ background: t.bg, color: t.fg, borderRadius: 16, padding: 10, minHeight: 104, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
    >
      <div className="flex items-start justify-between">
        <p className="font-mono" style={{ ...BIG_NUM, fontSize: 28 }}>{skill.level}</p>
        <SectionIcon sectionKey={def.icon} size={16} color={t.fg} />
      </div>
      <div>
        <p style={{ fontSize: 12, fontWeight: 600 }}>{def.label}</p>
        <p className="font-mono" style={{ fontSize: 10, opacity: 0.85, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{skill.title}</p>
        <div style={{ height: 3, borderRadius: 2, marginTop: 5, background: `color-mix(in srgb, ${t.fg} 25%, transparent)` }}>
          <div style={{ width: `${Math.min(Math.max(skill.progress, 0), 1) * 100}%`, height: 3, borderRadius: 2, background: t.fg }} />
        </div>
      </div>
    </div>
  )
}
