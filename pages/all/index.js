import { useCallback, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { MdTune } from 'react-icons/md'
import styles from './All.module.css'
import MapCredit from '../../components/MapCredit'
import MapFilters from '../../components/MapFilters/MapFilters'
import { getPostSummaries } from '../../utils/mdx'
import { defaultCity, cityForPost } from '../../utils/cities'
import { getLocation } from '../../utils/location'
import { absoluteUrl } from '../../utils/seo'

// Ottawa-Gatineau only. Restaurants whose address has no match are left out.
export async function getStaticProps() {
  const posts = await getPostSummaries([
    'title',
    'city',
    'area',
    'address',
    'closed',
  ])
  const places = posts
    .filter((post) => cityForPost(post.city) === defaultCity)
    .map((post) => ({ post, location: getLocation(post) }))
    .filter(({ location }) => location)
    .map(({ post, location }) => ({
      slug: post.slug,
      name: post.title.trim(),
      area: post.area || null,
      closed: post.closed === true,
      ...location,
    }))
  return { props: { places } }
}

const MapWithNoSSR = dynamic(() => import('../../components/ClusterMap'), {
  ssr: false,
})

// The map fills the screen below the header (components/Layouts/Layout.js).
// The filters live in the address, ?area=Nepean&area=Kanata&closed=1, so a
// filtered map can be shared. They're read once the router is ready, so the
// first render matches the pre-built page.
const AllRestaurants = ({ places }) => {
  const router = useRouter()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [resets, setResets] = useState(0)
  const filtersButton = useRef(null)
  const mapControls = useRef(null)
  const closeFilters = useCallback(() => setFiltersOpen(false), [])

  const areaNames = useMemo(
    () =>
      [...new Set(places.map(({ area }) => area).filter(Boolean))].sort(
        (a, b) => a.localeCompare(b, 'en')
      ),
    [places]
  )
  const { area: areaQuery, closed: closedQuery } = router.query
  const selected = useMemo(() => {
    const asked = [].concat(areaQuery || [])
    return areaNames.filter((name) => asked.includes(name))
  }, [areaNames, areaQuery])
  const showClosed = closedQuery === '1'

  const inAreas = useMemo(
    () =>
      selected.length
        ? places.filter(({ area }) => selected.includes(area))
        : places,
    [places, selected]
  )
  const visible = useMemo(
    () => (showClosed ? inAreas : inAreas.filter(({ closed }) => !closed)),
    [inAreas, showClosed]
  )
  const listed = useMemo(
    () => [...visible].sort((a, b) => a.name.localeCompare(b.name, 'en')),
    [visible]
  )
  // The numbers beside the areas.
  const counted = showClosed ? places : places.filter(({ closed }) => !closed)

  const setFilters = (nextAreas, nextClosed) => {
    const { area, closed, ...query } = router.query
    if (nextAreas.length) query.area = nextAreas
    if (nextClosed) query.closed = '1'
    router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
      scroll: false,
    })
  }

  const reset = () => {
    setFilters([], false)
    // With no areas to clear, this is what takes the map back to the start.
    if (!selected.length) setResets(resets + 1)
  }

  const active = selected.length + (showClosed ? 1 : 0)

  return (
    <div className={styles.page}>
      <Head>
        <link rel="canonical" href={absoluteUrl('/all')} />
      </Head>
      <div className={styles.sidebar}>
        <h1 className={styles.heading}>Map of all restaurants</h1>
        <MapFilters
          id="map-filters"
          open={filtersOpen}
          onClose={closeFilters}
          returnFocusTo={filtersButton}
          areas={areaNames.map((name) => ({
            name,
            count: counted.filter(({ area }) => area === name).length,
            selected: selected.includes(name),
          }))}
          allCount={counted.length}
          onToggleArea={(name) =>
            setFilters(
              selected.includes(name)
                ? selected.filter((item) => item !== name)
                : [...selected, name],
              showClosed
            )
          }
          onAllAreas={() => setFilters([], showClosed)}
          showClosed={showClosed}
          closedCount={inAreas.filter(({ closed }) => closed).length}
          onToggleClosed={() => setFilters(selected, !showClosed)}
          onReset={reset}
          restaurants={listed}
          onShow={(slug, returnTo) =>
            mapControls.current && mapControls.current.show(slug, returnTo)
          }
          onHighlight={(slug) =>
            mapControls.current && mapControls.current.highlight(slug)
          }
        />
      </div>

      <div className={styles.mapSide}>
        <div className={styles.map}>
          <button
            ref={filtersButton}
            type="button"
            className={styles.filtersButton}
            aria-expanded={filtersOpen}
            aria-controls="map-filters"
            onClick={() => setFiltersOpen(true)}
          >
            <MdTune aria-hidden="true" />
            Filters{active > 0 && ` (${active})`}
          </button>
          {router.isReady && (
            <MapWithNoSSR
              places={visible}
              // Closed ones too, so showing them never needs the map to move.
              fitTo={inAreas}
              fitKey={`${selected.join()} ${resets}`}
              controls={mapControls}
            />
          )}
        </div>
        <div className={styles.strip}>
          <MapCredit places={places} />
          <Link href="/advertise">
            <a className={styles.advertise}>Advertise with Eat the Strip</a>
          </Link>
        </div>
      </div>
    </div>
  )
}

export default AllRestaurants
