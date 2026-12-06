import { useState } from 'react'
import { Card } from '../ui/Card'
import { DumbbellIcon, SectionIcon, ArrowUpIcon, ArrowDownIcon } from '../ui/Icon'
import {
  SECTION_DEFS, DEFAULT_ORDER,
  loadSectionOrder, saveSectionOrder,
  loadHiddenSections, saveHiddenSections,
  type SectionKey,
} from '../../lib/sections'
import { Chevron } from './SettingsParts'

export function SectionsCard({ open, onToggleOpen }: { open: boolean; onToggleOpen: () => void }) {
  const [sectionOrder, setSectionOrder] = useState<SectionKey[]>(loadSectionOrder)
  const [hiddenSections, setHiddenSections] = useState<SectionKey[]>(loadHiddenSections)

function toggleHidden(key: SectionKey) {
  const next = hiddenSections.includes(key)
    ? hiddenSections.filter(k => k !== key)
    : [...hiddenSections, key]
  setHiddenSections(next)
  saveHiddenSections(next)
}

function moveSection(key: SectionKey, dir: -1 | 1) {
  const idx = sectionOrder.indexOf(key)
  const next = [...sectionOrder]
  const swapIdx = idx + dir
  if (swapIdx < 0 || swapIdx >= next.length) return
  ;[next[idx], next[swapIdx]] = [next[swapIdx], next[idx]]
  setSectionOrder(next)
  saveSectionOrder(next)
}

function resetSections() {
  setSectionOrder(DEFAULT_ORDER)
  setHiddenSections([])
  saveSectionOrder(DEFAULT_ORDER)
  saveHiddenSections([])
}

  return (
    <Card id="set-sections" className="mb-2">
      <button onClick={() => onToggleOpen()} className="w-full flex items-center justify-between py-2">
        <div className="flex items-center gap-3">
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28 }}><DumbbellIcon size={18} color="var(--text-secondary)" /></span>
          <div className="text-left">
            <p className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Dashboard Sections</p>
            <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>
              {hiddenSections.length === 0 ? 'All visible' : `${hiddenSections.length} hidden`} · {sectionOrder.length} sections
            </p>
          </div>
        </div>
        <Chevron open={open} />
      </button>
      {open && (
        <div className="pb-1 pop-in">
          <p style={{ color: 'var(--text-muted)', fontSize: 11, lineHeight: 1.5, marginBottom: 10 }}>
            The top 4 visible sections appear in the bottom tab bar. Every section stays available in the side menu.
          </p>
          <div className="flex flex-col gap-2 mb-2">
            {sectionOrder.map((key, idx) => {
              const def = SECTION_DEFS[key]
              const isHidden = hiddenSections.includes(key)
              return (
                <div
                  key={key}
                  className="flex items-center gap-3 py-2 px-3 rounded-xl"
                  style={{ background: isHidden ? 'var(--border-faint)' : 'var(--input-bg)', opacity: isHidden ? 0.5 : 1 }}
                >
                  <SectionIcon sectionKey={key} size={18} color="var(--text-secondary)" />
                  <span className="flex-1 font-medium text-sm" style={{ color: isHidden ? 'var(--text-tertiary)' : 'var(--text-primary)' }}>{def.label}</span>
                  <button type="button" aria-label={`Move ${def.label} up`} onClick={() => moveSection(key, -1)} disabled={idx === 0} style={{ width: 36, height: 36, borderRadius: 8, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: (idx === 0) ? 'var(--text-disabled)' : 'var(--text-secondary)', background: 'var(--border-faint)' }}><ArrowUpIcon size={16} /></button>
                  <button type="button" aria-label={`Move ${def.label} down`} onClick={() => moveSection(key, 1)} disabled={idx === sectionOrder.length - 1} style={{ width: 36, height: 36, borderRadius: 8, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: (idx === sectionOrder.length - 1) ? 'var(--text-disabled)' : 'var(--text-secondary)', background: 'var(--border-faint)' }}><ArrowDownIcon size={16} /></button>
                  <button type="button" onClick={() => toggleHidden(key)} className="rounded-lg flex items-center justify-center text-sm" style={{ minHeight: 36, padding: '0 10px', background: isHidden ? 'var(--border-faint)' : 'var(--border)' }}>
                    {isHidden ? 'Hide' : 'Show'}
                  </button>
                </div>
              )
            })}
          </div>
          <button onClick={resetSections} className="w-full py-2 rounded-lg text-xs" style={{ color: 'var(--text-muted)', background: 'var(--input-bg)', border: '1px solid var(--border-faint)' }}>
            Reset to default order
          </button>
        </div>
      )}
    </Card>
  )
}
