import { MapContainer, Marker, TileLayer, Popup } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import Link from 'next/link'
import { useMemo } from 'react'
import MapCredit from './MapCredit'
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

// Restaurants at the same spot share a pin. Rounded to about 10 metres.
function groupByPosition(places) {
  const groups = new Map()
  places.forEach((place) => {
    const key = `${place.lat.toFixed(4)},${place.lon.toFixed(4)}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(place)
  })
  return [...groups.values()]
}

// The map itself, filling the height it's given. A pin is grey when every
// place there is marked closed. `view` is where the map opens; later changes
// to it don't move the map. `wrapPins` can put the pins in a layer of their
// own (components/ClusterMap.js).
export function BaseMap({ places, view, height, wrapPins = (pins) => pins }) {
  const groups = useMemo(() => groupByPosition(places), [places])
  const pins = groups.map((group) => {
    const slugs = group.map(({ slug }) => slug)
    const allClosed = group.every(({ closed }) => closed)
    return (
      <Marker
        // Leaflet only reads most options once, so a pin that gains or loses a
        // restaurant is made again.
        key={slugs.join()}
        position={[group[0].lat, group[0].lon]}
        icon={allClosed ? greyIcon : icon}
        alt={group.map(({ name }) => name).join(', ')}
        slugs={slugs}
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
  })

  return (
    <MapContainer
      {...view}
      // isolation keeps Leaflet's layers (z-index up to 1000) inside the map,
      // so they scroll under the sticky header and the menu.
      style={{ height, isolation: 'isolate' }}
      scrollWheelZoom={true}
    >
      <TileLayer
        attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {wrapPins(pins)}
    </MapContainer>
  )
}

// The small map on a restaurant's page.
// places: one { slug, name, lat, lon, source }, from utils/location.js.
export default function RestaurantMap({ places }) {
  const [{ lat, lon }] = places
  return (
    <>
      <BaseMap
        places={places}
        view={{ center: [lat, lon], zoom: 17 }}
        height="60vh"
      />
      <MapCredit places={places} />
    </>
  )
}
