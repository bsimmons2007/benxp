import { useState } from 'react'
import { EditModal } from '../ui/EditModal'
import { supabase } from '../../lib/supabase'
import { deleteWithUndo } from '../../lib/deleteWithUndo'
import { formatDate } from '../../lib/utils'
import { epleyEst1RM } from '../../lib/xp'
import { assistedLoad, weightedLoad, WEIGHTED_EXERCISES } from './workoutSession'
import type { LiftingLog } from '../../types'
import { getWeightUnit, weightInputValue, parseWeightInput } from '../../lib/units'

// ── Edit modal ────────────────────────────────────────────────────

export function EditLiftModal({ row, onClose, onSaved }: { row: LiftingLog; onClose: () => void; onSaved: () => void }) {
  const unit = getWeightUnit()
  const initWeight = weightInputValue(row.weight)
  const initAssist = weightInputValue(row.assist_lbs)
  const [weight, setWeight] = useState(initWeight)
  const [assist, setAssist] = useState(initAssist)
  const [sets, setSets] = useState(String(row.sets ?? ''))
  const [reps, setReps] = useState(String(row.reps ?? ''))
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    const isAssisted = row.assist_lbs != null
    // untouched fields keep their exact stored lb value (kg display is rounded)
    const newWeight = isAssisted ? null : (weight === initWeight ? row.weight : (weight ? parseWeightInput(weight) : null))
    const newReps   = reps   ? parseInt(reps)     : null
    const newAssist = isAssisted ? (assist === initAssist ? Number(row.assist_lbs) || 0 : (parseWeightInput(assist) || 0)) : null
    // Recompute est_1rm so PR comparisons stay accurate after an edit
    const isWeightedBW = WEIGHTED_EXERCISES.has(row.lift) && !!row.bodyweight
    const newEst1rm = isAssisted
      ? (newReps && row.bodyweight ? epleyEst1RM(assistedLoad(row.bodyweight, newAssist ?? 0), newReps) : null)
      : isWeightedBW
      ? (newReps ? epleyEst1RM(weightedLoad(row.bodyweight as number, newWeight ?? 0), newReps) : null)
      : newWeight && newReps
        ? epleyEst1RM(newWeight, newReps)
        : null
    const { error } = await supabase.from('lifting_log').update({
      weight: newWeight,
      ...(isAssisted ? { assist_lbs: newAssist } : {}),
      sets:   sets ? parseInt(sets) : null,
      reps:   newReps,
      est_1rm: newEst1rm,
    }).eq('id', row.id)
    if (!error && row.is_pr && row.est_1rm && newEst1rm !== row.est_1rm) {
      // keep the PR history entry in step with the edited set so deleting it later finds it
      await supabase.from('pr_history').update({ est_1rm: newEst1rm }).eq('lift', row.lift).eq('est_1rm', row.est_1rm).eq('date', row.date)
    }
    setSaving(false)
    if (!error) { onSaved(); onClose() }
  }

  async function del() {
    setSaving(true)
    // Also removes the pr_history entry created from this set; Undo restores both
    const related = row.is_pr && row.est_1rm
      ? [{ table: 'pr_history', match: { lift: row.lift, est_1rm: row.est_1rm, date: row.date } }]
      : []
    const ok = await deleteWithUndo('lifting_log', row.id, onSaved, related)
    setSaving(false)
    if (!ok) return
    onSaved()
    onClose()
  }

  return (
    <EditModal title={`${row.lift} — ${formatDate(row.date)}`} onClose={onClose} onDelete={del} onSave={save} saving={saving}>
      <div className="flex flex-col gap-4">
        {row.assist_lbs != null && (
          <div className="flex flex-col gap-1">
            <label className="section-label">Assistance ({unit})</label>
            <input type="number" step="2.5" value={assist} onChange={e => setAssist(e.target.value)} className="px-3 py-2.5 rounded-xl outline-none w-full text-sm" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
          </div>
        )}
        {row.weight !== null && (
          <div className="flex flex-col gap-1">
            <label className="section-label">Weight ({unit})</label>
            <input type="number" step="2.5" value={weight} onChange={e => setWeight(e.target.value)} className="px-3 py-2.5 rounded-xl outline-none w-full text-sm" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
          </div>
        )}
        <div className="flex gap-3">
          <div className="flex flex-col gap-1 flex-1">
            <label className="section-label">Sets</label>
            <input type="number" value={sets} onChange={e => setSets(e.target.value)} className="px-3 py-2.5 rounded-xl outline-none w-full text-sm" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
          </div>
          <div className="flex flex-col gap-1 flex-1">
            <label className="section-label">Reps</label>
            <input type="number" value={reps} onChange={e => setReps(e.target.value)} className="px-3 py-2.5 rounded-xl outline-none w-full text-sm" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
          </div>
        </div>
      </div>
    </EditModal>
  )
}
