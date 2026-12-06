import { useEffect, useState } from 'react'
import { Toast } from './Toast'
import { UNDO_TOAST_EVENT, type UndoToastDetail } from '../../lib/deleteWithUndo'

// Lives at the app root so the Undo toast outlives the modal that triggered the delete.
export function UndoToastHost() {
  const [item, setItem] = useState<(UndoToastDetail & { key: number }) | null>(null)

  useEffect(() => {
    function onEvent(e: Event) {
      setItem({ ...(e as CustomEvent<UndoToastDetail>).detail, key: Date.now() })
    }
    window.addEventListener(UNDO_TOAST_EVENT, onEvent)
    return () => window.removeEventListener(UNDO_TOAST_EVENT, onEvent)
  }, [])

  if (!item) return null
  return <Toast key={item.key} message={item.message} onUndo={item.undo} onDone={() => setItem(null)} />
}
