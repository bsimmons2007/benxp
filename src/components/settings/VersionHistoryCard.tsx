import { useState } from 'react'
import { usePanelForced } from './panelContext'
import { CHANGELOG, CURRENT_VERSION } from '../../lib/changelog'
import { LedgerCard, CardHead, MONO_LABEL } from './ledgerParts'

export function VersionHistoryCard() {
  const forced = usePanelForced()
  const [changelogOpenLocal, setChangelogOpen] = useState(false)
  const changelogOpen = forced || changelogOpenLocal

  return (
    <LedgerCard>
      <CardHead title="Version history" sub={`${CURRENT_VERSION} / ${CHANGELOG.length} releases`} open={changelogOpen} onClick={() => setChangelogOpen(o => !o)} last={false} />
      {changelogOpen && (
        <div className="pop-in" style={{ paddingBottom: 12 }}>
          {CHANGELOG.map((entry, idx) => (
            <div key={entry.version} style={{ padding: '14px 0', borderTop: '1px solid var(--border-default)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                <span className="font-mono" style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{entry.version}</span>
                <span className="font-mono" style={{ ...MONO_LABEL, fontSize: 10 }}>{entry.label}</span>
                {idx === 0 && (
                  <span className="font-mono" style={{ height: 20, padding: '0 8px', borderRadius: 10, background: 'var(--accent)', color: 'var(--text-primary)', fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', display: 'inline-flex', alignItems: 'center' }}>Current</span>
                )}
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {entry.items.map(item => (
                  <li key={item} style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: 2 }}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </LedgerCard>
  )
}
