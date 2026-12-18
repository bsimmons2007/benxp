import { useEffect, useRef, useState } from 'react'
import { CUSTOM_EQUIPMENT, saveCustomExercise } from '../../lib/customExercises'
import { MUSCLES } from '../../lib/muscleScore'
import { DumbbellIcon, RunIcon, ActivityIcon, ZapIcon, GridIcon, CloseIcon } from '../ui/Icon'

// ── Exercise library (loaded once from Supabase) ──────────────────────────────

export interface ExerciseMeta {
  name:      string
  muscle_group: string
  equipment: string
  type:      string
}

// SVG icon per muscle group shown in the picker filter chips
const PUSH_MUSCLES  = new Set(['Chest', 'Shoulders', 'Triceps', 'Arms', 'Biceps', 'Forearms'])
const LEG_MUSCLES   = new Set(['Legs', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Hip Flexors'])
const CORE_MUSCLES  = new Set(['Core', 'Abs', 'Obliques'])
const BACK_MUSCLES  = new Set(['Back', 'Lats', 'Upper Back', 'Lower Back', 'Traps'])

export function MuscleGroupIcon({ group, size = 11, color = 'currentColor' }: { group: string; size?: number; color?: string }) {
  if (PUSH_MUSCLES.has(group))  return <DumbbellIcon size={size} color={color} />
  if (LEG_MUSCLES.has(group))   return <RunIcon      size={size} color={color} />
  if (CORE_MUSCLES.has(group))  return <ZapIcon      size={size} color={color} />
  if (BACK_MUSCLES.has(group))  return <ActivityIcon size={size} color={color} />
  if (group === 'Cardio')       return <RunIcon      size={size} color={color} />
  if (group === 'Full Body')    return <GridIcon     size={size} color={color} />
  return <DumbbellIcon size={size} color={color} />
}

export function liftIcon(_name?: string, _group?: string) {
  return <DumbbellIcon size={18} color="var(--text-secondary)" />
}

// ── Exercise autocomplete field ───────────────────────────────────────────────

interface ExercisePickerProps {
  value:        string
  onChange:     (name: string, isBodyweight: boolean) => void
  exercises:    ExerciseMeta[]
}

export function ExercisePicker({ value, onChange, exercises }: ExercisePickerProps) {
  const [query,    setQuery]    = useState(value)
  const [open,     setOpen]     = useState(false)
  const [activeGrp,setActiveGrp]= useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [cPrimary, setCPrimary] = useState('')
  const [cSecondary, setCSecondary] = useState('')
  const [cEquip, setCEquip] = useState<string>('barbell')
  const ref = useRef<HTMLDivElement>(null)

  const groups = [...new Set(exercises.map(e => e.muscle_group))].sort()

  const filtered = query.length >= 1
    ? exercises.filter(e => e.name.toLowerCase().includes(query.toLowerCase())).slice(0, 12)
    : activeGrp
      ? exercises.filter(e => e.muscle_group === activeGrp)
      : []

  function select(ex: ExerciseMeta) {
    setQuery(ex.name)
    onChange(ex.name, ex.equipment === 'bodyweight')
    setOpen(false)
    setActiveGrp(null)
  }

  // Typed text that was never picked reverts to the selected exercise
  useEffect(() => { if (!open) setQuery(value) }, [open, value])

  // Close on outside click
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [])

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <label className="section-label">Exercise</label>
      <div style={{ position: 'relative', marginTop: 4 }}>
        <input
          value={query}
          onChange={e => { setQuery(e.target.value); setOpen(true); setActiveGrp(null) }}
          onFocus={() => setOpen(true)}
          placeholder="Search exercises…"
          className="w-full px-3 py-2.5 rounded-lg outline-none"
          style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)', fontSize: 14 }}
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => { setQuery(''); onChange('', false); setOpen(true) }}
            style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}
          ><CloseIcon size={14} /></button>
        )}
      </div>

      {open && (
        <div
          style={{
            position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
            background: 'var(--surface-2)', border: '1px solid var(--border-subtle)',
            borderRadius: 12, marginTop: 4, maxHeight: 280, overflowY: 'auto',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          {/* Group filter chips */}
          {query.length < 1 && (
            <div style={{ display: 'flex', gap: 6, padding: '8px 10px', borderBottom: '1px solid var(--border-faint)', flexWrap: 'wrap' }}>
              {groups.map(g => (
                <button
                  type="button"
                  key={g}
                  onClick={() => setActiveGrp(prev => prev === g ? null : g)}
                  style={{
                    padding: '3px 10px', borderRadius: 12, fontSize: 11, cursor: 'pointer',
                    background: activeGrp === g ? 'var(--accent)' : 'var(--input-bg)',
                    color: activeGrp === g ? 'var(--base-bg)' : 'var(--text-muted)',
                    border: 'none',
                    fontWeight: activeGrp === g ? 700 : 400,
                  }}
                >
                  <MuscleGroupIcon group={g} color={activeGrp === g ? 'var(--base-bg)' : 'var(--text-muted)'} /> {g}
                </button>
              ))}
            </div>
          )}

          {filtered.length === 0 && (
            <div style={{ padding: '12px 14px' }}>
              <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                {query.length >= 1 ? 'No matching exercise.' : 'Select a group or type to search'}
              </p>
              {query.trim().length >= 2 && !creating && (
                <button type="button" onClick={() => setCreating(true)}
                  style={{ minHeight: 44, marginTop: 4, background: 'none', border: 0, color: 'var(--accent)', fontWeight: 700, fontSize: 13, cursor: 'pointer', padding: 0 }}>
                  + Add "{query.trim()}" as a custom exercise
                </button>
              )}
            </div>
          )}

          {filtered.map(ex => (
            <button
              type="button"
              key={ex.name}
              onClick={() => select(ex)}
              style={{
                width: '100%', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 10,
                padding: '9px 12px', background: 'none', border: 'none', cursor: 'pointer',
                borderBottom: '1px solid var(--border-faint)',
              transition: 'background 0.1s',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--input-bg)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'none')}
            >
              {liftIcon(ex.name, ex.muscle_group)}
              <div style={{ flex: 1 }}>
                <p style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600 }}>{ex.name}</p>
                <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{ex.muscle_group} · {ex.equipment}</p>
              </div>
              {ex.type === 'primary_compound' && (
                <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700, letterSpacing: '0.05em' }}>COMPOUND</span>
              )}
            </button>
          ))}

          {/* Custom lift option at bottom */}
          {query.length >= 2 && filtered.length > 0 && (
            <button
              type="button"
              onClick={() => setCreating(true)}
              style={{ width: '100%', textAlign: 'left', color: 'var(--text-muted)', fontSize: 11, background: 'none', border: 'none', cursor: 'pointer', padding: '8px 12px', borderTop: '1px solid var(--border-faint)' }}
            >
              + Add "{query}" as a custom exercise
            </button>
          )}
          {creating && (
            <div style={{ padding: '12px 14px', borderTop: '1px solid var(--border-faint)', display: 'grid', gap: 8 }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>New exercise: {query.trim()}</p>
              <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Main muscle (this lights the Strength Map)
                <select value={cPrimary} onChange={e => setCPrimary(e.target.value)} style={{ width: '100%', minHeight: 44, marginTop: 4, fontSize: 14, borderRadius: 8, background: 'var(--input-bg)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}>
                  <option value="">Choose a muscle</option>
                  {MUSCLES.map(m => <option key={m.key} value={m.key}>{m.name}</option>)}
                </select>
              </label>
              <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Also works (optional)
                <select value={cSecondary} onChange={e => setCSecondary(e.target.value)} style={{ width: '100%', minHeight: 44, marginTop: 4, fontSize: 14, borderRadius: 8, background: 'var(--input-bg)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}>
                  <option value="">None</option>
                  {MUSCLES.filter(m => m.key !== cPrimary).map(m => <option key={m.key} value={m.key}>{m.name}</option>)}
                </select>
              </label>
              <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Equipment
                <select value={cEquip} onChange={e => setCEquip(e.target.value)} style={{ width: '100%', minHeight: 44, marginTop: 4, fontSize: 14, borderRadius: 8, background: 'var(--input-bg)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}>
                  {CUSTOM_EQUIPMENT.map(q => <option key={q} value={q}>{q}</option>)}
                </select>
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" disabled={!cPrimary}
                  onClick={() => {
                    const name = query.trim()
                    saveCustomExercise({ name, equipment: cEquip, primary: cPrimary, ...(cSecondary ? { secondary: cSecondary } : {}) })
                    onChange(name, cEquip === 'bodyweight')
                    setCreating(false); setOpen(false)
                  }}
                  style={{ minHeight: 44, padding: '0 18px', borderRadius: 22, border: 0, fontWeight: 700, fontSize: 13, background: 'var(--accent)', color: 'var(--color-ink)', opacity: cPrimary ? 1 : 0.4, cursor: cPrimary ? 'pointer' : 'default' }}>
                  Save exercise
                </button>
                <button type="button" onClick={() => setCreating(false)}
                  style={{ minHeight: 44, padding: '0 16px', borderRadius: 22, fontWeight: 600, fontSize: 13, background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border-default)', cursor: 'pointer' }}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
