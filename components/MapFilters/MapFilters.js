import { useEffect, useRef } from 'react'
import { AiOutlineClose } from 'react-icons/ai'
import trapFocus from '../../utils/trapFocus'
import styles from './MapFilters.module.css'

const countLabel = (count) =>
  count === 0
    ? 'No restaurants match'
    : `${count} ${count === 1 ? 'restaurant' : 'restaurants'}`

// The controls beside the map on /all: a sidebar on wide screens, and below
// 1024px a sheet that slides up over the map (`open`), without the list. The
// page owns the state. areas: [{ name, count, selected }]
const MapFilters = ({
  id,
  open,
  onClose,
  returnFocusTo,
  areas,
  allCount,
  onToggleArea,
  onAllAreas,
  showClosed,
  closedCount,
  onToggleClosed,
  onReset,
  restaurants,
  onShow,
  onHighlight,
}) => {
  const panel = useRef(null)
  const closeButton = useRef(null)
  const noneSelected = !areas.some(({ selected }) => selected)

  useEffect(() => {
    if (!open) return undefined
    const button = returnFocusTo.current
    closeButton.current.focus()
    const release = trapFocus(panel.current, onClose)
    // Widening the window turns the sheet into the sidebar.
    const wide = window.matchMedia('(min-width: 1024px)')
    wide.addEventListener('change', onClose)
    return () => {
      release()
      wide.removeEventListener('change', onClose)
      if (button) button.focus()
    }
  }, [open, onClose, returnFocusTo])

  return (
    <div className={`${styles.filters} ${open ? styles.open : ''}`}>
      <div className={styles.overlay} onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        id={id}
        className={styles.panel}
        role={open ? 'dialog' : 'region'}
        aria-modal={open || undefined}
        aria-label="Filters"
      >
        <div className={styles.sheetTop}>
          <span className={styles.sheetTitle}>Filters</span>
          <button
            ref={closeButton}
            type="button"
            className={styles.close}
            aria-label="Close filters"
            onClick={onClose}
          >
            <AiOutlineClose aria-hidden="true" />
          </button>
        </div>

        <div className={styles.areaScroll}>
          <fieldset className={styles.areas}>
            <legend className={styles.legend}>Neighbourhoods</legend>
            <label className={styles.option}>
              <input
                type="checkbox"
                checked={noneSelected}
                onChange={onAllAreas}
              />
              All <span className={styles.count}>{allCount}</span>
            </label>
            <div className={styles.columns}>
              {areas.map(({ name, count, selected }) => (
                <label key={name} className={styles.option}>
                  <input
                    type="checkbox"
                    checked={selected}
                    disabled={count === 0 && !selected}
                    onChange={() => onToggleArea(name)}
                  />
                  {name} <span className={styles.count}>{count}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <label className={`${styles.option} ${styles.closedToggle}`}>
          <input
            type="checkbox"
            checked={showClosed}
            onChange={onToggleClosed}
          />
          Show closed ({closedCount})
        </label>

        <div className={styles.summary}>
          <span role="status">{countLabel(restaurants.length)}</span>
          <button type="button" className={styles.reset} onClick={onReset}>
            Reset
          </button>
        </div>

        <ul className={styles.list} aria-label="Restaurants on the map">
          {restaurants.map(({ slug, name, area, closed }) => (
            <li key={slug}>
              <button
                type="button"
                className={styles.restaurant}
                // A click made with the keyboard has no click count; only then
                // does focus move to the pop-up.
                onClick={(event) =>
                  onShow(slug, event.detail === 0 ? event.currentTarget : null)
                }
                onMouseEnter={() => onHighlight(slug)}
                onMouseLeave={() => onHighlight(null)}
                onFocus={() => onHighlight(slug)}
                onBlur={() => onHighlight(null)}
              >
                <span className={styles.name}>{name}</span>
                <span className={styles.area}>
                  {area}
                  {closed && <span className={styles.closedTag}>Closed</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <div className={styles.sheetBottom}>
          <button type="button" className={styles.done} onClick={onClose}>
            {restaurants.length
              ? `Show ${countLabel(restaurants.length)}`
              : 'Back to the map'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default MapFilters
