import { useState } from 'react'
import { loadNavLayout, saveNavLayout, type NavLayout } from '../../lib/navGroups'
import { LedgerCard, Row, SegButton } from './ledgerParts'

export function NavigationCard() {
  const [navLayout, setNavLayout] = useState<NavLayout>(loadNavLayout)

  function choose(next: NavLayout) {
    setNavLayout(next)
    saveNavLayout(next)
  }

  return (
    <LedgerCard>
      <Row
        last
        label="Navigation"
        sub={navLayout === 'v2' ? 'Home, Train, Life, Stats, You' : 'Classic: your own section tabs'}
        right={
          <span style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <span style={{ width: 84, display: 'flex' }}><SegButton on={navLayout === 'v2'} onClick={() => choose('v2')}>New</SegButton></span>
            <span style={{ width: 84, display: 'flex' }}><SegButton on={navLayout === 'classic'} onClick={() => choose('classic')}>Classic</SegButton></span>
          </span>
        }
      />
    </LedgerCard>
  )
}
