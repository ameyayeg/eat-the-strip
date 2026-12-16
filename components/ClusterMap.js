import {
  createElementObject,
  createLayerComponent,
  extendContext,
} from '@react-leaflet/core'
import L from 'leaflet'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import RestaurantMap from './Map'
import styles from './Map.module.css'

// Counts restaurants, not pins, as a pin can stand for several.
function clusterIcon(cluster) {
  const pins = cluster.getAllChildMarkers().map(({ options }) => options)
  const count = pins.reduce((sum, { restaurants }) => sum + restaurants, 0)
  const grey = pins.every(({ allClosed }) => allClosed)
  return L.divIcon({
    html: `${count}<span class="${styles.hidden}"> restaurants, zoom in</span>`,
    className: `${styles.cluster} ${grey ? styles.grey : ''}`,
    iconSize: [44, 44],
  })
}

const ClusterGroup = createLayerComponent((props, context) => {
  const group = L.markerClusterGroup({
    iconCreateFunction: clusterIcon,
    maxClusterRadius: 50,
    disableClusteringAtZoom: 17, // street level: every pin shows
    spiderfyOnMaxZoom: false,
    showCoverageOnHover: false,
  })
  return createElementObject(
    group,
    extendContext(context, { layerContainer: group })
  )
})

// The map with nearby pins gathered into numbered circles, for /all. Kept apart
// from Map.js so restaurant pages don't load the clustering code.
export default function ClusterMap({ places }) {
  return <RestaurantMap places={places} Group={ClusterGroup} />
}
