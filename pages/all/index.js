import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import styles from './All.module.css'
import { getPostSummaries } from '../../utils/mdx'
import { defaultCity, cityForPost } from '../../utils/cities'
import { getLocation } from '../../utils/location'

// Ottawa-Gatineau only. Restaurants whose address has no match are left out.
export async function getStaticProps() {
  const posts = await getPostSummaries(['title', 'city', 'address', 'closed'])
  const places = posts
    .filter((post) => cityForPost(post.city) === defaultCity)
    .map((post) => ({ post, location: getLocation(post) }))
    .filter(({ location }) => location)
    .map(({ post, location }) => ({
      slug: post.slug,
      name: post.title,
      closed: post.closed === true,
      ...location,
    }))
  return { props: { places } }
}

const MapWithNoSSR = dynamic(() => import('../../components/ClusterMap'), {
  ssr: false,
})

const AllRestaurants = ({ places }) => {
  const [showClosed, setShowClosed] = useState(false)
  const visible = useMemo(
    () => (showClosed ? places : places.filter(({ closed }) => !closed)),
    [places, showClosed]
  )
  const closedCount = places.filter(({ closed }) => closed).length

  return (
    <div className={styles.container}>
      <h1>Map of all restaurants</h1>
      {closedCount > 0 && (
        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={showClosed}
            onChange={(event) => setShowClosed(event.target.checked)}
          />
          Show closed ({closedCount})
        </label>
      )}
      <MapWithNoSSR places={visible} />
    </div>
  )
}

export default AllRestaurants
