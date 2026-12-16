const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

// While a panel covers the page: Tab stays inside it and Escape closes it.
// Returns a function that stops this. Used by the menu and the map's filters.
export default function trapFocus(panel, onClose) {
  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    } else if (event.key === 'Tab' && panel) {
      // Only what's showing: an element hidden with CSS can't take focus.
      const items = [...panel.querySelectorAll(FOCUSABLE)].filter(
        (item) => item.getClientRects().length
      )
      if (!items.length) return
      const firstItem = items[0]
      const lastItem = items[items.length - 1]
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault()
        firstItem.focus()
      } else if (!panel.contains(document.activeElement)) {
        event.preventDefault()
        firstItem.focus()
      }
    }
  }
  document.addEventListener('keydown', onKeyDown)
  return () => document.removeEventListener('keydown', onKeyDown)
}
