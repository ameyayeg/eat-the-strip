import Link from 'next/link'
import styles from './PromoBox.module.css'

const isExternal = (link) => /^https?:\/\//.test(link)

// A labelled ad box: our own "Advertise with us" box, or a sponsor's banner.
// What each spot shows is set in utils/promos.js. The name avoids "ad", as ad
// blockers often hide elements with it in their class names.
//
// placement: where the box is ('home' or 'post'), sent with the click event
// image: optional { src, alt }; keep the file out of public/ads/, which ad
//   blockers may block
// event: the GA4 event sent on a click
const PromoBox = ({
  title,
  text,
  link,
  image,
  placement,
  buttonText = 'Click here',
  event = 'house_ad_click',
}) => {
  // Google Analytics loads in _app.js; ad blockers can stop it, so check first.
  const trackClick = () => {
    if (typeof window.gtag === 'function') {
      window.gtag('event', event, { placement })
    }
  }

  const label = (
    <>
      {buttonText}
      <span className={styles.srOnly}>: {title}</span>
    </>
  )

  return (
    <aside className={styles.box} aria-label="Advertisement">
      <p className={styles.label}>Advertisement</p>
      <div className={styles.content}>
        {image && (
          <img className={styles.image} src={image.src} alt={image.alt || ''} />
        )}
        <div className={styles.copy}>
          <p className={styles.title}>{title}</p>
          {text && <p className={styles.text}>{text}</p>}
        </div>
        {isExternal(link) ? (
          <a
            className={styles.button}
            href={link}
            target="_blank"
            rel="sponsored noopener"
            onClick={trackClick}
          >
            {label}
            <span className={styles.srOnly}> (opens in a new tab)</span>
          </a>
        ) : (
          <Link href={link}>
            <a className={styles.button} onClick={trackClick}>
              {label}
            </a>
          </Link>
        )}
      </div>
    </aside>
  )
}

export default PromoBox
