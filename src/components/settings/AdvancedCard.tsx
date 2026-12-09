import { useState, type CSSProperties } from 'react'
import { loadNavLayout, saveNavLayout, type NavLayout } from '../../lib/navGroups'
import { resetTutorial } from '../../lib/tutorial'
import { CURRENT_VERSION } from '../../lib/changelog'
import { ChevronRightIcon } from '../ui/Icon'
import { LedgerCard, Row, MONO_LABEL } from './ledgerParts'
import { DailyRingCard } from './DailyRingCard'
import { UnitsCard } from './UnitsCard'
import { InstallSheet, isStandalone } from './InstallSheet'

const ACTION: CSSProperties = { ...MONO_LABEL, fontSize: 13, color: 'var(--text-primary)', letterSpacing: '0.02em', textTransform: 'none', fontWeight: 700 }

export function AdvancedCard({ onNotice }: { onNotice: (m: string) => void }) {
  const [navLayout, setNavLayout] = useState<NavLayout>(loadNavLayout)
  const [ringOpen, setRingOpen] = useState(false)
  const [installOpen, setInstallOpen] = useState(false)
  const [clearArmed, setClearArmed] = useState(false)
  const installed = isStandalone()

  function toggleLayout() {
    const next: NavLayout = navLayout === 'v2' ? 'classic' : 'v2'
    setNavLayout(next)
    saveNavLayout(next)
  }

  async function clearCache() {
    if (!clearArmed) {
      setClearArmed(true)
      setTimeout(() => setClearArmed(false), 3000)
      return
    }
    try {
      localStorage.removeItem('youxp-xp-cache-v3')
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(keys.map(k => caches.delete(k)))
      }
      onNotice('Cache cleared. Reloading...')
      setTimeout(() => window.location.reload(), 600)
    } catch {
      onNotice('Could not clear the cache.')
      setClearArmed(false)
    }
  }

  return (
    <>
      <LedgerCard>
        <Row
          label="Navigation layout"
          sub={navLayout === 'v2' ? 'New (Home, Train, Life, Stats, You)' : 'Classic (your own section tabs)'}
          onClick={toggleLayout}
          right={<span className="font-mono" style={ACTION}>Change</span>}
        />
        <Row
          label="Daily ring segments"
          sub="Sleep, water, move"
          onClick={() => setRingOpen(o => !o)}
          right={<span className="font-mono" style={ACTION}>{ringOpen ? 'Done' : 'Edit'}</span>}
        />
        <Row
          label="Replay the tour"
          onClick={() => { resetTutorial(); window.dispatchEvent(new Event('tutorial-reset')) }}
          right={<ChevronRightIcon size={18} color="var(--text-secondary)" />}
        />
        <Row
          label="Install app"
          sub={installed ? 'Installed on this device' : 'Add to your Home Screen'}
          onClick={() => setInstallOpen(true)}
          right={<ChevronRightIcon size={18} color="var(--text-secondary)" />}
        />
        <Row
          last
          label="Clear local cache"
          sub={clearArmed ? 'Tap again to confirm' : 'Fixes stale data'}
          onClick={() => { void clearCache() }}
          right={<span className="font-mono" style={{ ...ACTION, color: clearArmed ? 'var(--red)' : 'var(--text-primary)' }}>{clearArmed ? 'Confirm' : 'Clear'}</span>}
        />
      </LedgerCard>
      {ringOpen && <DailyRingCard />}
      <UnitsCard />
      <LedgerCard>
        <Row last label="Version" sub={CURRENT_VERSION} />
      </LedgerCard>
      {installOpen && <InstallSheet onClose={() => setInstallOpen(false)} />}
    </>
  )
}
