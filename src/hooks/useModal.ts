import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

interface Options {
  /** Push a history entry so the Android/browser back button closes the modal. Default true. */
  history?: boolean
}

// Shared modal behavior: Escape closes, focus moves in (to the container, so no keyboard
// pops up), Tab is trapped, focus returns on close, body scroll is locked.
export function useModal(active: boolean, ref: RefObject<HTMLElement | null>, onClose: () => void, opts: Options = {}) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const useHistory = opts.history ?? true

  useEffect(() => {
    if (!active) return
    const root = ref.current
    const previouslyFocused = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    if (root) {
      if (!root.hasAttribute('tabindex')) root.setAttribute('tabindex', '-1')
      root.focus({ preventScroll: true })
    }

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') { e.stopPropagation(); closeRef.current(); return }
      if (e.key !== 'Tab' || !root) return
      const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(el => el.offsetParent !== null)
      if (items.length === 0) { e.preventDefault(); return }
      const first = items[0], last = items[items.length - 1]
      const cur = document.activeElement
      if (e.shiftKey && (cur === first || cur === root)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus() }
      else if (!root.contains(cur)) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)

    let pushed = false
    function onPop() { pushed = false; closeRef.current() }
    if (useHistory) {
      window.history.pushState({ ...(window.history.state ?? {}), __modal: true }, '')
      pushed = true
      window.addEventListener('popstate', onPop)
    }

    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      if (useHistory) {
        window.removeEventListener('popstate', onPop)
        if (pushed && window.history.state?.__modal) window.history.back()
      }
      previouslyFocused?.focus?.({ preventScroll: true })
    }
  }, [active, ref, useHistory])
}
