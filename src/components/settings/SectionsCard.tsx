import { useState } from 'react'
import { SectionIcon, ArrowUpIcon, ArrowDownIcon, CheckIcon } from '../ui/Icon'
import {
  SECTION_DEFS, DEFAULT_ORDER,
  loadSectionOrder, saveSectionOrder,
  loadHiddenSections, saveHiddenSections,
  type SectionKey,
} from '../../lib/sections'
import { LedgerCard, CardHead, MONO_LABEL } from './ledgerParts'

const ICON_BTN = { width: 44, height: 44, background: 'none', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 } as const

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

  const visibleRank = (key: SectionKey) => sectionOrder.filter(k => !hiddenSections.includes(k)).indexOf(key)

  return (
    <LedgerCard id="set-sections">
      <CardHead
        title="Dashboard sections"
        sub={`${hiddenSections.length === 0 ? 'All visible' : `${hiddenSections.length} hidden`} / ${sectionOrder.length} sections`}
        open={open}
        onClick={onToggleOpen}
      />
      {open && (
        <div className="pop-in" style={{ paddingBottom: 12 }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: 12, lineHeight: 1.5, margin: '0 0 6px' }}>
            The top 4 visible sections appear in the bottom tab bar (classic layout). Every section stays available in the side menu.
          </p>
          {sectionOrder.map((key, idx) => {
            const def = SECTION_DEFS[key]
            const isHidden = hiddenSections.includes(key)
            const isTab = !isHidden && visibleRank(key) < 4
            return (
              <div
                key={key}
                style={{
                  display: 'flex', alignItems: 'center', gap: 4, minHeight: 56,
                  borderTop: '1px solid var(--border-default)', opacity: isHidden ? 0.5 : 1,
                }}
              >
                <SectionIcon sectionKey={key} size={18} color="var(--text-secondary)" />
                <span style={{ flex: 1, minWidth: 0, marginLeft: 8, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{def.label}</span>
                {isTab && (
                  <span className="font-mono" style={{ height: 20, padding: '0 7px', borderRadius: 10, background: 'var(--text-primary)', color: 'var(--surface-0)', fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', display: 'inline-flex', alignItems: 'center' }}>TAB</span>
                )}
                <button type="button" aria-label={`Move ${def.label} up`} onClick={() => moveSection(key, -1)} disabled={idx === 0} style={{ ...ICON_BTN, color: idx === 0 ? 'var(--text-disabled)' : 'var(--text-primary)' }}><ArrowUpIcon size={16} /></button>
                <button type="button" aria-label={`Move ${def.label} down`} onClick={() => moveSection(key, 1)} disabled={idx === sectionOrder.length - 1} style={{ ...ICON_BTN, color: idx === sectionOrder.length - 1 ? 'var(--text-disabled)' : 'var(--text-primary)' }}><ArrowDownIcon size={16} /></button>
                <button type="button" aria-label={`${isHidden ? 'Show' : 'Hide'} ${def.label}`} aria-pressed={!isHidden} onClick={() => toggleHidden(key)} style={{ ...ICON_BTN, color: 'var(--text-primary)' }}>
                  <span style={{ width: 26, height: 26, borderRadius: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', background: isHidden ? 'transparent' : 'var(--accent)', border: isHidden ? '1.5px solid var(--border-strong)' : '1.5px solid var(--accent)' }}>{!isHidden && <CheckIcon size={14} color="var(--text-primary)" />}</span>
                </button>
              </div>
            )
          })}
          <button
            type="button"
            onClick={resetSections}
            className="font-mono"
            style={{ ...MONO_LABEL, width: '100%', minHeight: 44, marginTop: 8, borderRadius: 22, background: 'transparent', border: '1.5px solid var(--border-default)', color: 'var(--text-primary)', cursor: 'pointer' }}
          >
            Reset to default order
          </button>
        </div>
      )}
    </LedgerCard>
  )
}
