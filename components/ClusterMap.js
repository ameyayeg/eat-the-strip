import { useEffect, useRef } from 'react'
import {
  createElementObject,
  createLayerComponent,
  extendContext,
} from '@react-leaflet/core'
import L from 'leaflet'
import { useMap } from 'react-leaflet'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import { BaseMap } from './Map'
import styles from './Map.module.css'

// Counts restaurants, not pins, as a pin can stand for several.
function clusterIcon(cluster) {
  const pins = cluster.getAllChildMarkers().map(({ options }) => options)
  const count = pins.reduce((sum, { slugs }) => sum + slugs.length, 0)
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

const boundsOf = (places) => places.map(({ lat, lon }) => [lat, lon])
// No closer than zoom 15, so a single restaurant keeps its surroundings.
const FIT = { padding: [30, 30], maxZoom: 15 }

// Moves the map when the filters change, and gives the restaurant list its
// two controls: show(slug, returnTo) and highlight(slug or null).
const MapControls = ({ fitTo, fitKey, controls, groupRef }) => {
  const map = useMap()
  const fitted = useRef(fitKey)

  useEffect(() => {
    if (fitted.current === fitKey) return
    fitted.current = fitKey
    map.closePopup()
    map.fitBounds(boundsOf(fitTo), FIT)
  }, [map, fitKey, fitTo])

  useEffect(() => {
    const container = map.getContainer()
    const findPin = (slug) =>
      groupRef.current
        .getLayers()
        .find(({ options }) => options.slugs.includes(slug))
    let latest = null
    let returnTo = null // where the keyboard goes when the pop-up closes
    let lit = null

    const highlight = (slug) => {
      if (lit) lit.classList.remove(styles.highlight)
      const pin = slug && findPin(slug)
      // The pin, or the circle it's in. Neither is there if it's off-screen.
      const visible = pin && groupRef.current.getVisibleParent(pin)
      lit = (visible && visible.getElement()) || null
      if (lit) lit.classList.add(styles.highlight)
    }

    const show = (slug, from) => {
      const pin = findPin(slug)
      if (!pin) return
      latest = slug
      highlight(null)
      groupRef.current.zoomToShowLayer(pin, () => {
        if (latest !== slug) return // another one was chosen meanwhile
        latest = null
        returnTo = null
        pin.openPopup()
        if (!from) return
        returnTo = from
        // After React has filled the pop-up.
        setTimeout(() => {
          const popup = pin.getPopup().getElement()
          const link =
            popup &&
            popup.querySelectorAll('li a')[pin.options.slugs.indexOf(slug)]
          if (link) link.focus({ preventScroll: true })
        }, 50)
      })
    }

    const onPopupClose = ({ popup }) => {
      const element = popup.getElement()
      if (returnTo && element && element.contains(document.activeElement)) {
        returnTo.focus()
      }
      returnTo = null
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') map.closePopup()
    }

    map.on('popupclose', onPopupClose)
    container.addEventListener('keydown', onKeyDown)
    controls.current = { show, highlight }
    return () => {
      map.off('popupclose', onPopupClose)
      container.removeEventListener('keydown', onKeyDown)
      controls.current = null
    }
  }, [map, controls, groupRef])

  return null
}

// The map on /all, with nearby pins gathered into numbered circles. Kept apart
// from Map.js so restaurant pages don't load the clustering code.
// places: the ones to show. fitTo: the ones to keep in view, never empty; the
// map opens on them and goes back to them whenever `fitKey` changes.
export default function ClusterMap({ places, fitTo, fitKey, controls }) {
  const groupRef = useRef(null)
  return (
    <BaseMap
      places={places}
      view={{ bounds: boundsOf(fitTo), boundsOptions: FIT }}
      height="100%"
      wrapPins={(pins) => (
        <>
          <ClusterGroup ref={groupRef}>{pins}</ClusterGroup>
          <MapControls
            fitTo={fitTo}
            fitKey={fitKey}
            controls={controls}
            groupRef={groupRef}
          />
        </>
      )}
    />
  )
}
