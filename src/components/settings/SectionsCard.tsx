import { useState } from 'react'
import { SectionIcon, ArrowUpIcon, ArrowDownIcon } from '../ui/Icon'
import { GripIcon, EyeIcon, EyeOffIcon } from '../ui/IconExtras'
import { SECTION_TINT } from '../../lib/sectionTints'
import { usePanelForced } from './panelContext'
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
  const forced = usePanelForced()
  const [dragKey, setDragKey] = useState<SectionKey | null>(null)
  const [overKey, setOverKey] = useState<SectionKey | null>(null)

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

  function moveTo(key: SectionKey, target: SectionKey) {
    if (key === target) return
    const next = sectionOrder.filter(k => k !== key)
    next.splice(next.indexOf(target) + (sectionOrder.indexOf(key) < sectionOrder.indexOf(target) ? 1 : 0), 0, key)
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
          {forced && <p className="font-mono" style={{ ...MONO_LABEL, margin: '16px 0 4px' }}>Order and visibility</p>}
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
                onDragOver={e => { if (dragKey) { e.preventDefault(); setOverKey(key) } }}
                onDrop={e => { e.preventDefault(); if (dragKey) moveTo(dragKey, key); setDragKey(null); setOverKey(null) }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, minHeight: forced ? 54 : 56,
                  borderTop: forced ? 'none' : '1px solid var(--border-default)',
                  borderBottom: forced ? '1px solid var(--border-default)' : 'none',
                  opacity: isHidden ? 0.5 : dragKey === key ? 0.4 : 1,
                  boxShadow: overKey === key && dragKey && dragKey !== key ? 'inset 0 2px 0 var(--accent)' : 'none',
                }}
              >
                <button
                  type="button"
                  draggable
                  onDragStart={e => { setDragKey(key); e.dataTransfer.effectAllowed = 'move' }}
                  onDragEnd={() => { setDragKey(null); setOverKey(null) }}
                  onKeyDown={e => {
                    if (e.key === 'ArrowUp') { e.preventDefault(); moveSection(key, -1) }
                    if (e.key === 'ArrowDown') { e.preventDefault(); moveSection(key, 1) }
                  }}
                  aria-label={`Reorder ${def.label}. Drag, or use the up and down arrow keys.`}
                  style={{ ...ICON_BTN, width: 32, cursor: 'grab', color: 'var(--text-secondary)', touchAction: 'none' }}
                >
                  <GripIcon size={20} />
                </button>
                <span style={{ width: 34, height: 34, borderRadius: 11, background: SECTION_TINT[key], display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <SectionIcon sectionKey={key} size={17} color={key === 'mood' ? 'var(--color-ink)' : 'var(--surface-1)'} />
                </span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{def.label}</span>
                {isTab && (
                  <span className="font-mono" style={{ height: 20, padding: '0 7px', borderRadius: 10, background: 'var(--text-primary)', color: 'var(--surface-0)', fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', display: 'inline-flex', alignItems: 'center' }}>TAB</span>
                )}
                {!forced && (
                  <>
                    <button type="button" aria-label={`Move ${def.label} up`} onClick={() => moveSection(key, -1)} disabled={idx === 0} style={{ ...ICON_BTN, width: 36, color: idx === 0 ? 'var(--text-disabled)' : 'var(--text-primary)' }}><ArrowUpIcon size={16} /></button>
                    <button type="button" aria-label={`Move ${def.label} down`} onClick={() => moveSection(key, 1)} disabled={idx === sectionOrder.length - 1} style={{ ...ICON_BTN, width: 36, color: idx === sectionOrder.length - 1 ? 'var(--text-disabled)' : 'var(--text-primary)' }}><ArrowDownIcon size={16} /></button>
                  </>
                )}
                <button type="button" aria-label={`${isHidden ? 'Show' : 'Hide'} ${def.label}`} aria-pressed={!isHidden} onClick={() => toggleHidden(key)} style={{ ...ICON_BTN, color: isHidden ? 'var(--text-secondary)' : 'var(--text-primary)' }}>
                  {isHidden ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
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
