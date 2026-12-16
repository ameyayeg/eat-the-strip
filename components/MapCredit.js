import styles from './Map.module.css'

// The wording each open data licence asks for, shown when a pin came from it.
// OpenStreetMap is always credited on the map itself.
const CREDITS = {
  ottawa: {
    name: 'Open Government Licence – City of Ottawa',
    href: 'https://open.ottawa.ca/pages/open-data-licence',
  },
  'new-brunswick': {
    name: 'Open Government Licence – New Brunswick',
    href: 'https://www.gnb.ca/en/campaign/geonb/open-government-license.html',
  },
}

// The credit line under a map, or nothing when its places don't need one.
export default function MapCredit({ places }) {
  const credits = Object.keys(CREDITS).filter((source) =>
    places.some((place) => place.source === source)
  )
  if (!credits.length) return null
  return (
    <p className={styles.credit}>
      Some map positions: contains information licensed under the{' '}
      {credits.map((source, i) => (
        <span key={source}>
          {i > 0 && ' and the '}
          <a href={CREDITS[source].href}>{CREDITS[source].name}</a>
        </span>
      ))}
      .
    </p>
  )
}
