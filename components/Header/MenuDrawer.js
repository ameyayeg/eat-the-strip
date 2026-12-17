import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { FaInstagram, FaYoutube } from 'react-icons/fa'
import { AiOutlineClose } from 'react-icons/ai'
import styles from './MenuDrawer.module.css'
import Subscribe from '../Subscribe'
import navLinks from '../../utils/navLinks'
import trapFocus from '../../utils/trapFocus'

// The site menu: a panel that slides in from the left over the page, pinned
// to the top of the screen at any scroll position. While it's open the page
// can't scroll, Tab stays inside it and Escape closes it; when it closes,
// focus goes back to the menu button. Closed, it's hidden from the keyboard
// and screen readers.
const MenuDrawer = ({ id, open, onClose, returnFocusTo }) => {
  const router = useRouter()
  const panel = useRef(null)
  const wasOpen = useRef(false)

  // Close after any page change.
  useEffect(() => {
    router.events.on('routeChangeStart', onClose)
    return () => router.events.off('routeChangeStart', onClose)
  }, [router.events, onClose])

  useEffect(() => {
    if (open) {
      wasOpen.current = true
      // Lock page scrolling (this also works for touch scrolling on iPhones):
      // pin the page where it is, keep the scrollbar's space so nothing
      // jumps, and put the scroll position back when the menu closes.
      // Pin Next.js's wrapper, never <body>: a full-screen Google ad opened
      // from a menu link saves the body's position and puts it back after the
      // menu has closed, which left the whole site pinned and narrow.
      const wrapper = document.getElementById('__next')
      const page = wrapper.style
      const scrollY = window.scrollY
      const scrollbar = window.innerWidth - document.documentElement.clientWidth
      const saved = {
        position: page.position,
        top: page.top,
        width: page.width,
        paddingRight: page.paddingRight,
        zIndex: page.zIndex,
      }
      // Its place on screen, which includes any space an ad adds above it.
      page.top = `${wrapper.getBoundingClientRect().top}px`
      page.position = 'fixed'
      page.width = '100%'
      // The panel's own level (MenuDrawer.module.css), so the open menu still
      // covers anything beside the wrapper at a lower level, such as ads.
      page.zIndex = '1100'
      if (scrollbar > 0) page.paddingRight = `${scrollbar}px`
      const first = panel.current && panel.current.querySelector('nav a')
      if (first) first.focus()

      const release = trapFocus(panel.current, onClose)
      return () => {
        release()
        Object.assign(page, saved)
        window.scrollTo(0, scrollY)
      }
    }
    if (wasOpen.current) {
      wasOpen.current = false
      // preventScroll: the button may be off-screen; keep the reader's place.
      if (returnFocusTo.current) {
        returnFocusTo.current.focus({ preventScroll: true })
      }
    }
  }, [open, onClose, returnFocusTo])

  return (
    <div className={`${styles.drawer} ${open ? styles.open : ''}`}>
      <div className={styles.overlay} onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        id={id}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        aria-hidden={!open}
      >
        <button
          type="button"
          className={styles.close}
          aria-label="Close menu"
          onClick={onClose}
        >
          <AiOutlineClose aria-hidden="true" />
        </button>

        <nav aria-label="Site" className={styles.links}>
          {navLinks.map(({ id: linkId, label, href, divider }) => (
            <Link href={href} key={linkId}>
              <a
                id={linkId}
                className={
                  divider ? `${styles.link} ${styles.divider}` : styles.link
                }
                onClick={onClose}
              >
                {label}
              </a>
            </Link>
          ))}
        </nav>

        <div className={styles.extras}>
          <a href="https://ko-fi.com/B0B31A86OB" target="_blank">
            <img
              height="36"
              style={{ border: '0px', height: '40px' }}
              src="https://storage.ko-fi.com/cdn/kofi2.png?v=6"
              border="0"
              alt="Buy Me a Coffee at ko-fi.com"
            />
          </a>
          <div className={styles.socials}>
            <a
              href="https://www.instagram.com/eatthestripyow/"
              rel="noreferrer"
              target="_blank"
              aria-label="Eat the Strip on Instagram"
            >
              <FaInstagram color="#ee802f" size={36} aria-hidden="true" />
            </a>
            <a
              href="https://www.youtube.com/@eatthestripyow"
              rel="noreferrer"
              target="_blank"
              aria-label="Eat the Strip on YouTube"
            >
              <FaYoutube color="#ee802f" size={36} aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className={styles.subscribe}>
          <Subscribe />
        </div>
      </div>
    </div>
  )
}

export default MenuDrawer
