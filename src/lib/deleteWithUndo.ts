import { supabase } from './supabase'
import { useStore } from '../store/useStore'

export const UNDO_TOAST_EVENT = 'youxp-undo-toast'
export interface UndoToastDetail { message: string; undo?: () => void }

export interface RelatedRows { table: string; match: Record<string, string | number | null> }

function announce(detail: UndoToastDetail) {
  window.dispatchEvent(new CustomEvent<UndoToastDetail>(UNDO_TOAST_EVENT, { detail }))
}

async function refreshAll() {
  const { refreshXP, refreshActivity } = useStore.getState()
  await refreshXP()
  refreshActivity()
}

// Deletes a row (and any related rows), then shows an Undo toast that re-inserts the
// exact rows. Returns false if the delete failed. `reload` re-fetches the caller's list.
export async function deleteWithUndo(
  table: string,
  id: string,
  reload: () => void,
  related: RelatedRows[] = [],
): Promise<boolean> {
  const snapshots: { table: string; rows: Record<string, unknown>[] }[] = []

  const main = await supabase.from(table).select('*').eq('id', id)
  if (!main.error && main.data?.length) snapshots.push({ table, rows: main.data })
  for (const r of related) {
    let q = supabase.from(r.table).select('*')
    for (const [k, v] of Object.entries(r.match)) q = q.eq(k, v as string)
    const res = await q
    if (!res.error && res.data?.length) snapshots.push({ table: r.table, rows: res.data })
  }

  const { error } = await supabase.from(table).delete().eq('id', id)
  if (error) return false
  for (const r of related) {
    let q = supabase.from(r.table).delete()
    for (const [k, v] of Object.entries(r.match)) q = q.eq(k, v as string)
    await q
  }
  await refreshAll()

  const restorable = snapshots.some(s => s.table === table)
  announce({
    message: 'Entry deleted',
    undo: restorable ? async () => {
      for (const s of snapshots) await supabase.from(s.table).insert(s.rows)
      await refreshAll()
      reload()
    } : undefined,
  })
  return true
}
