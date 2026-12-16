import { useRouter } from 'next/router'
import Header, { isListingPage } from '../Header/Header'
import Footer from '../Footer/Footer'
import styles from './Layout.module.css'

// The map page fills the screen: no page scrolling, so no footer.
const FULL_SCREEN_ROUTES = ['/all']

const Layout = ({ children }) => {
  const router = useRouter()
  const sticky = !isListingPage(router.pathname)
  const fullScreen = FULL_SCREEN_ROUTES.includes(router.pathname)

  return (
    <div
      className={[
        styles.container,
        sticky && styles.underStickyBar,
        fullScreen && styles.fullScreen,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Header />
      <main className={styles.main}>{children}</main>
      {!fullScreen && <Footer />}
    </div>
  )
}

export default Layout
