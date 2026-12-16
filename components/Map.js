import { MapContainer, Marker, TileLayer, Popup } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import Link from 'next/link'
import { Fragment, useMemo } from 'react'
import styles from './Map.module.css'

const iconOptions = {
  iconSize: [25, 41],
  iconAnchor: [10, 41],
  popupAnchor: [2, -40],
  iconUrl: 'https://unpkg.com/leaflet@1.6/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.6/dist/images/marker-shadow.png',
}
const icon = L.icon(iconOptions)
const greyIcon = L.icon({ ...iconOptions, className: styles.grey })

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

// Restaurants at the same spot share a pin. Rounded to about 10 metres.
function groupByPosition(places) {
  const groups = new Map()
  places.forEach((place) => {
    const key = `${place.lat.toFixed(4)},${place.lon.toFixed(4)}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(place)
  })
  return [...groups.entries()]
}

// places: [{ slug, name, lat, lon, source, closed }], from utils/location.js.
// A pin is grey when every place there is marked closed. Group wraps the pins
// (components/ClusterMap.js).
export default function RestaurantMap({ places, Group = Fragment }) {
  const groups = useMemo(() => groupByPosition(places), [places])
  const credits = Object.keys(CREDITS).filter((source) =>
    places.some((place) => place.source === source)
  )
  // Where the map opens. Later changes to the pins don't move it.
  const view =
    places.length === 1
      ? { center: [places[0].lat, places[0].lon], zoom: 17 }
      : {
          bounds: places.map(({ lat, lon }) => [lat, lon]),
          boundsOptions: { padding: [30, 30] },
        }

  return (
    <>
      <MapContainer
        {...view}
        // isolation keeps Leaflet's layers (z-index up to 1000) inside the map,
        // so they scroll under the sticky header and the menu.
        style={{ height: '60vh', isolation: 'isolate' }}
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Group>
          {groups.map(([key, group]) => {
            const allClosed = group.every(({ closed }) => closed)
            return (
              <Marker
                // Leaflet only reads most options once, so a pin that gains or
                // loses a restaurant is made again.
                key={`${key} ${group.length}`}
                position={[group[0].lat, group[0].lon]}
                icon={allClosed ? greyIcon : icon}
                alt={group.map(({ name }) => name).join(', ')}
                restaurants={group.length}
                allClosed={allClosed}
              >
                <Popup maxWidth={240} minWidth={160}>
                  {group.length > 1 && (
                    <strong className={styles.count}>
                      {group.length} restaurants here
                    </strong>
                  )}
                  <ul className={styles.list}>
                    {group.map(({ slug, name, closed }) => (
                      <li key={slug}>
                        <Link href={`/blog/${slug}`}>
                          <a className={styles.link}>
                            <span className={styles.name}>{name}</span>
                            {closed && <span className={styles.closed}>Closed</span>}
                          </a>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Popup>
              </Marker>
            )
          })}
        </Group>
      </MapContainer>
      {credits.length > 0 && (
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
      )}
    </>
  )
}
