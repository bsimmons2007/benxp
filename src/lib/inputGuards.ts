// Safety net for every number field in the app: a field with no explicit `max`
// gets a generous default, so the browser's own form validation rejects absurd
// entries (an extra zero typed into miles, oz, calories) on submit. Fields that
// set their own max/min are left alone.
const DEFAULT_MAX = '100000'

function guard(el: HTMLInputElement) {
  if (el.type === 'number' && !el.hasAttribute('max')) el.setAttribute('max', DEFAULT_MAX)
}

export function installInputGuards() {
  const scan = (root: ParentNode) => root.querySelectorAll<HTMLInputElement>('input[type="number"]').forEach(guard)
  scan(document)
  new MutationObserver(muts => {
    for (const m of muts) {
      m.addedNodes.forEach(n => {
        if (!(n instanceof HTMLElement)) return
        if (n instanceof HTMLInputElement) guard(n)
        else scan(n)
      })
    }
  }).observe(document.body, { childList: true, subtree: true })
}
