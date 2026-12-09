import { useState } from 'react'
import { getWeightUnit, setWeightUnit, type WeightUnit } from '../../lib/units'
import { LedgerCard, SegButton, MONO_LABEL } from './ledgerParts'

export function UnitsCard() {
  const [w, setW] = useState<WeightUnit>(getWeightUnit)
  const [saving, setSaving] = useState(false)

  // Screens read the unit when they render, and prefs sync after a short debounce, so reload once it has saved.
  const applied = () => { setSaving(true); window.setTimeout(() => window.location.reload(), 2000) }

  return (
    <LedgerCard>
      <div style={{ padding: '14px 0 16px' }}>
        <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>Weight units</p>
        <p className="font-mono" style={{ ...MONO_LABEL, textTransform: 'none', letterSpacing: '0.02em', fontWeight: 500, margin: '2px 0 10px' }}>
          {saving ? 'Saving and reloading...' : 'Weight units for lifting and body measurements. Your data stays stored in lb; only what you see and type changes.'}
        </p>
        <div style={{ display: 'flex', gap: 8, }}>
          <SegButton on={w === 'lb'} onClick={() => { setWeightUnit('lb'); setW('lb'); applied() }}>lb</SegButton>
          <SegButton on={w === 'kg'} onClick={() => { setWeightUnit('kg'); setW('kg'); applied() }}>kg</SegButton>
        </div>
      </div>
    </LedgerCard>
  )
}
