import { useEffect, useRef, useState } from 'react'
import maplibregl, { type Map as MapLibreMap, type Marker } from 'maplibre-gl'
import AMapLoader from '@amap/amap-jsapi-loader'
import type { PlaceSummary } from '../types'
import { categoryShortLabels } from '../lib/format'

const HANGZHOU_CENTER: [number, number] = [120.165, 30.248]

declare global {
  interface Window {
    _AMapSecurityConfig?: { securityJsCode: string }
    AMap?: AMapNamespace
  }
}

type AMapMarker = {
  setMap(map: AMapInstance | null): void
  on(event: string, handler: () => void): void
}

type AMapInstance = {
  add(items: AMapMarker[]): void
  remove(items: AMapMarker[]): void
  destroy(): void
  setZoomAndCenter(zoom: number, center: [number, number]): void
  setFitView(items?: AMapMarker[]): void
  on(event: string, handler: (event: { lnglat?: { getLng(): number; getLat(): number } }) => void): void
}

type AMapNamespace = {
  Map: new (container: HTMLElement, options: Record<string, unknown>) => AMapInstance
  Marker: new (options: Record<string, unknown>) => AMapMarker
}

function markerContent(place: PlaceSummary, active: boolean, label?: string, tone?: string) {
  const markerLabel = label ?? categoryShortLabels[place.category]
  const markerTone = tone ?? place.category
  return `<span class="map-marker__bubble map-marker__bubble--${markerTone}${active ? ' is-active' : ''}">${markerLabel}</span>`
}

export function MapCanvas({
  places,
  selectedId,
  onSelect,
  interactive = true,
  onMapClick,
  className = '',
  markerLabels,
  markerTones,
}: {
  places: PlaceSummary[]
  selectedId?: string
  onSelect?: (place: PlaceSummary) => void
  interactive?: boolean
  onMapClick?: (longitude: number, latitude: number) => void
  className?: string
  markerLabels?: Record<string, string>
  markerTones?: Record<string, string>
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | AMapInstance | null>(null)
  const markersRef = useRef<Map<string, Marker | AMapMarker>>(new Map())
  const onSelectRef = useRef(onSelect)
  const onMapClickRef = useRef(onMapClick)
  const [ready, setReady] = useState(false)
  const amapKey = import.meta.env.VITE_AMAP_KEY as string | undefined
  const amapSecurityCode = import.meta.env.VITE_AMAP_SECURITY_CODE as string | undefined
  const useAmap = Boolean(amapKey)

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  useEffect(() => {
    onMapClickRef.current = onMapClick
  }, [onMapClick])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let disposed = false
    let activeMap: MapLibreMap | AMapInstance | null = null
    const currentMarkers = markersRef.current

    if (useAmap) {
      window._AMapSecurityConfig = { securityJsCode: amapSecurityCode ?? '' }
      AMapLoader.load({ key: amapKey ?? '', version: '2.0', plugins: [] })
        .then((loaded: unknown) => {
          if (disposed) return
          const AMap = loaded as AMapNamespace
          window.AMap = AMap
          const map = new AMap.Map(container, {
            zoom: 12.3,
            center: HANGZHOU_CENTER,
            viewMode: '2D',
            mapStyle: 'amap://styles/whitesmoke',
            showLabel: true,
          })
          activeMap = map
          mapRef.current = map
          map.on('click', (event) => {
            if (event.lnglat) onMapClickRef.current?.(event.lnglat.getLng(), event.lnglat.getLat())
          })
          setReady(true)
        })
        .catch(() => {
          if (!disposed) setReady(false)
        })
    } else {
      const map = new maplibregl.Map({
        container,
        center: HANGZHOU_CENTER,
        zoom: 12.25,
        minZoom: 10,
        maxZoom: 18,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        style: {
          version: 8,
          sources: {
            osm: {
              type: 'raster',
              tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              attribution: '© OpenStreetMap contributors',
            },
          },
          layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
        },
      })
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
      map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right')
      map.on('click', (event) => onMapClickRef.current?.(event.lngLat.lng, event.lngLat.lat))
      if (!interactive) {
        map.dragPan.disable()
        map.scrollZoom.disable()
        map.doubleClickZoom.disable()
      }
      activeMap = map
      mapRef.current = map
      map.on('load', () => setReady(true))
    }

    return () => {
      disposed = true
      currentMarkers.clear()
      if (activeMap) {
        if ('destroy' in activeMap) activeMap.destroy()
        else activeMap.remove()
      }
      mapRef.current = null
    }
  }, [amapKey, amapSecurityCode, interactive, useAmap])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return

    for (const marker of markersRef.current.values()) {
      if ('remove' in marker) marker.remove()
      else marker.setMap(null)
    }
    markersRef.current.clear()

    for (const place of places) {
      const active = place.id === selectedId
      if (useAmap) {
        if (!window.AMap) continue
        const marker = new window.AMap.Marker({
          position: [place.longitude, place.latitude],
          anchor: 'bottom-center',
          content: `<button type="button" class="map-marker" data-place-id="${place.id}" aria-label="查看 ${place.name}"><span class="map-marker__shadow"></span>${markerContent(place, active, markerLabels?.[place.id], markerTones?.[place.id])}</button>`,
          zIndex: active ? 120 : 100,
        })
        marker.on('click', () => onSelectRef.current?.(place))
        ;(map as AMapInstance).add([marker])
        markersRef.current.set(place.id, marker)
      } else {
        const element = document.createElement('button')
        element.type = 'button'
        element.className = 'map-marker'
        element.setAttribute('aria-label', `查看 ${place.name}`)
        element.innerHTML = `<span class="map-marker__shadow"></span>${markerContent(place, active, markerLabels?.[place.id], markerTones?.[place.id])}`
        element.addEventListener('click', (event) => {
          event.stopPropagation()
          onSelectRef.current?.(place)
        })
        const marker = new maplibregl.Marker({ element, anchor: 'bottom' })
          .setLngLat([place.longitude, place.latitude])
          .addTo(map as MapLibreMap)
        markersRef.current.set(place.id, marker)
      }
    }

    const selected = places.find((place) => place.id === selectedId)
    if (selected) {
      if (useAmap) {
        ;(map as AMapInstance).setZoomAndCenter(14.6, [selected.longitude, selected.latitude])
      } else {
        ;(map as MapLibreMap).flyTo({ center: [selected.longitude, selected.latitude], zoom: 14.6, duration: 700 })
      }
    }
  }, [places, ready, selectedId, useAmap, markerLabels, markerTones])

  return (
    <div className={`map-canvas ${className}`}>
      <div ref={containerRef} className="map-canvas__viewport" />
      <div className="map-canvas__wash" aria-hidden="true" />
      {!useAmap && <span className="map-provider-tag">杭州 · OpenStreetMap 预览</span>}
    </div>
  )
}

