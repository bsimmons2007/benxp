import { useState } from 'react'
import { Card } from '../ui/Card'
import { supabase } from '../../lib/supabase'
import { XP_RATES } from '../../lib/xp'
import { mealInsert, insertMeals } from '../../lib/mealQuick'
import { TrashIcon, EditIcon, CheckIcon } from '../ui/Icon'
import {
  type SavedMeal, loadSaved, persistSaved, addSaved, renameSaved, removeSaved, newSavedId, MAX_SAVED_MEALS, type MealLike,
} from '../../lib/savedMeals'

/** Shared state for the saved-meals list (page owns it so row buttons and the list stay in sync). */
export function useSavedMeals() {
  const [saved, setSaved] = useState<SavedMeal[]>(() => loadSaved())
  function commit(next: SavedMeal[]) { setSaved(next); persistSaved(next) }
  function save(m: MealLike): 'added' | 'duplicate' | 'full' | 'invalid' {
    const r = addSaved(saved, m, newSavedId())
    if (r.status === 'added') commit(r.list)
    return r.status
  }
  return {
    saved, save,
    rename: (id: string, name: string) => commit(renameSaved(saved, id, name)),
    remove: (id: string) => commit(removeSaved(saved, id)),
  }
}

export const SAVE_MSG: Record<string, string> = {
  added: 'Saved to your meals',
  duplicate: 'Already in your saved meals',
  full: `Saved meals are full (${MAX_SAVED_MEALS}). Delete one first`,
  invalid: 'Give the meal a name first',
}

const LABEL = { fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)' } as const
const iconBtn: React.CSSProperties = {
  width: 44, height: 44, borderRadius: 12, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: 'var(--surface-1)', border: 'none', cursor: 'pointer',
}

const guessType = () => { const h = new Date().getHours(); return h < 11 ? 'Breakfast' : h < 15 ? 'Lunch' : h < 21 ? 'Dinner' : 'Snack' }

interface Props {
  list: ReturnType<typeof useSavedMeals>
  userId: string | null
  todayStr: string
  onLogged: (msg: string, undo?: () => void) => void
}

export function SavedMeals({ list, userId, todayStr, onLogged }: Props) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [armed, setArmed] = useState<string | null>(null)

  if (list.saved.length === 0) return null

  async function log(s: SavedMeal) {
    if (!userId || busy) return
    setBusy(true); setNote(null)
    const row = mealInsert({ name: s.name, meal_type: guessType(), calories: s.calories, protein_g: s.protein_g, carbs_g: s.carbs_g, fat_g: s.fat_g, fiber_g: s.fiber_g, sugar_g: s.sugar_g, sodium_mg: s.sodium_mg }, userId, todayStr)
    const { ids, error } = await insertMeals([row])
    setBusy(false)
    if (error) { setNote('Could not save. Try again.'); return }
    onLogged(`+${XP_RATES.meal_logged} XP · ${s.name}`, ids.length ? async () => { await supabase.from('meals').delete().in('id', ids) } : undefined)
  }

  function del(id: string) {
    if (armed !== id) { setArmed(id); setTimeout(() => setArmed(a => (a === id ? null : a)), 3000); return }
    list.remove(id); setArmed(null)
  }

  return (
    <Card className="mb-4">
      <p className="font-mono mb-2" style={LABEL}>Saved meals ({list.saved.length}/{MAX_SAVED_MEALS})</p>
      <div className="flex flex-col gap-2">
        {list.saved.map(s => (
          <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {editId === s.id ? (
              <form style={{ display: 'flex', flex: 1, gap: 8, minWidth: 0 }} onSubmit={e => { e.preventDefault(); list.rename(s.id, editName); setEditId(null) }}>
                <input autoFocus value={editName} onChange={e => setEditName(e.target.value)} aria-label="Meal name" maxLength={60}
                  style={{ flex: 1, minWidth: 0, height: 44, borderRadius: 12, padding: '0 12px', fontSize: 14, background: 'var(--input-bg)', border: '1px solid var(--border-default)', color: 'var(--text-primary)', outline: 'none' }} />
                <button type="submit" aria-label="Save name" style={iconBtn}><CheckIcon size={16} color="var(--text-primary)" /></button>
              </form>
            ) : (
              <>
                <button type="button" disabled={busy || !userId} onClick={() => void log(s)} aria-label={`Log ${s.name}, ${s.calories} calories`}
                  style={{ flex: 1, minWidth: 0, minHeight: 44, textAlign: 'left', padding: '6px 12px', borderRadius: 12, cursor: 'pointer', background: 'transparent', border: '1.5px solid var(--text-primary)', color: 'var(--text-primary)' }}>
                  <span style={{ display: 'block', fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}</span>
                  <span className="font-mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{s.calories} kcal · {s.protein_g}g P{s.items?.length ? ` · ${s.items.length} items` : ''}</span>
                </button>
                <button type="button" aria-label={`Rename ${s.name}`} style={iconBtn} onClick={() => { setEditId(s.id); setEditName(s.name) }}><EditIcon size={14} color="var(--text-secondary)" /></button>
                <button type="button" aria-label={armed === s.id ? `Confirm delete ${s.name}` : `Delete ${s.name}`} style={{ ...iconBtn, background: armed === s.id ? 'var(--red)' : 'var(--surface-1)' }} onClick={() => del(s.id)}>
                  <TrashIcon size={14} color={armed === s.id ? 'var(--surface-0)' : 'var(--text-secondary)'} />
                </button>
              </>
            )}
          </div>
        ))}
      </div>
      {note && <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8 }}>{note}</p>}
    </Card>
  )
}
