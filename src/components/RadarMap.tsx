import L from 'leaflet'
import { Crosshair, Maximize2, Pause, Play, ScanLine } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { WeatherBundle } from '../types/weather'
import { speed, windDirection } from '../utils/format'
import { Panel } from './Panel'

interface RadarMapProps {
  bundle: WeatherBundle
}

interface RainViewerFrame {
  time: number
  path: string
}

interface RainViewerResponse {
  host: string
  generated: number
  radar?: {
    past?: RainViewerFrame[]
    nowcast?: RainViewerFrame[]
  }
}

export function RadarMap({ bundle }: RadarMapProps) {
  const { location } = bundle
  const mapNode = useRef<HTMLDivElement | null>(null)
  const map = useRef<L.Map | null>(null)
  const radarLayer = useRef<L.TileLayer | null>(null)
  const rangeLayer = useRef<L.LayerGroup | null>(null)
  const corridorLayer = useRef<L.LayerGroup | null>(null)
  const marker = useRef<L.Marker | null>(null)
  const [metadata, setMetadata] = useState<RainViewerResponse | null>(null)
  const [mode, setMode] = useState<'past' | 'future'>('past')
  const [scope, setScope] = useState<'local' | 'regional'>('local')
  const [frameIndex, setFrameIndex] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [mapStatus, setMapStatus] = useState('Loading radar...')

  const frames = useMemo(() => {
    const past = metadata?.radar?.past || []
    const future = metadata?.radar?.nowcast || []
    return mode === 'future' && future.length ? future : past
  }, [metadata, mode])

  useEffect(() => {
    if (!mapNode.current || map.current) return

    map.current = L.map(mapNode.current, {
      zoomControl: false,
      attributionControl: false,
      minZoom: 3,
      maxZoom: 10,
    }).setView([location.latitude, location.longitude], 7)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map.current)

    L.control.zoom({ position: 'bottomright' }).addTo(map.current)
    L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(map.current)

    marker.current = L.marker([location.latitude, location.longitude], {
      icon: L.divIcon({
        className: 'radar-marker',
        html: '<span></span>',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      }),
    }).addTo(map.current)
    rangeLayer.current = L.layerGroup().addTo(map.current)
    corridorLayer.current = L.layerGroup().addTo(map.current)

    return () => {
      map.current?.remove()
      map.current = null
    }
  }, [location.latitude, location.longitude])

  useEffect(() => {
    if (!map.current) return
    map.current.flyTo([location.latitude, location.longitude], scope === 'regional' ? 6 : 8, { duration: 0.8 })
    marker.current?.setLatLng([location.latitude, location.longitude])
  }, [location.latitude, location.longitude, scope])

  useEffect(() => {
    if (!map.current || !rangeLayer.current || !corridorLayer.current) return
    rangeLayer.current.clearLayers()
    corridorLayer.current.clearLayers()

    const risk = bundle.stormIntelligence?.riskScore || 10
    const color = risk >= 70 ? '#fb7185' : risk >= 45 ? '#fbbf24' : '#38bdf8'
    const radii = scope === 'regional' ? [50, 100, 200] : [15, 35, 75]

    radii.forEach((radius, index) => {
      L.circle([location.latitude, location.longitude], {
        radius: radius * 1609.344,
        color,
        weight: index === 0 ? 2 : 1,
        opacity: index === 0 ? 0.68 : 0.32,
        fillOpacity: 0,
        dashArray: index === 0 ? undefined : '6 8',
      }).addTo(rangeLayer.current!)
    })

    const bearing = (bundle.current.windDirection + 180) % 360
    const corridorMiles = scope === 'regional' ? Math.max(bundle.current.windGusts * 5, 90) : Math.max(bundle.current.windGusts * 2.3, 28)
    const projected = projectPoint(location.latitude, location.longitude, bearing, corridorMiles)
    const midpoint = projectPoint(location.latitude, location.longitude, bearing, corridorMiles * 0.52)

    L.polyline(
      [
        [location.latitude, location.longitude],
        [projected.latitude, projected.longitude],
      ],
      { color, weight: 3, opacity: 0.78, dashArray: '10 9' },
    ).addTo(corridorLayer.current)

    L.circleMarker([midpoint.latitude, midpoint.longitude], {
      radius: 7,
      color: '#e0f2fe',
      fillColor: color,
      fillOpacity: 0.85,
      weight: 2,
    }).addTo(corridorLayer.current)
  }, [bundle, location.latitude, location.longitude, scope])

  useEffect(() => {
    if (import.meta.env.VITE_ENABLE_RAINVIEWER === 'false') {
      setMapStatus('Radar disabled in environment settings.')
      return
    }

    let active = true
    fetch('https://api.rainviewer.com/public/weather-maps.json')
      .then((response) => {
        if (!response.ok) throw new Error('Radar metadata unavailable')
        return response.json() as Promise<RainViewerResponse>
      })
      .then((data) => {
        if (!active) return
        setMetadata(data)
        setFrameIndex(Math.max(0, (data.radar?.past?.length || 1) - 1))
        setMapStatus('')
      })
      .catch(() => {
        if (active) setMapStatus('Radar overlay is temporarily unavailable.')
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!map.current || !metadata || !frames.length) return
    const frame = frames[Math.min(frameIndex, frames.length - 1)]
    const url = `${metadata.host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`

    if (radarLayer.current) radarLayer.current.remove()
    radarLayer.current = L.tileLayer(url, {
      tileSize: 256,
      opacity: 0.72,
      zIndex: 12,
      maxNativeZoom: 7,
      maxZoom: 10,
      className: 'radar-tiles',
    }).addTo(map.current)
  }, [metadata, frames, frameIndex])

  useEffect(() => {
    if (!playing || frames.length < 2) return
    const timer = window.setInterval(() => {
      setFrameIndex((index) => (index + 1) % frames.length)
    }, 1800)
    return () => window.clearInterval(timer)
  }, [frames.length, playing])

  const frame = frames[Math.min(frameIndex, frames.length - 1)]
  const currentFrameIndex = Math.min(frameIndex, Math.max(frames.length - 1, 0))
  const riskScore = bundle.stormIntelligence?.riskScore || 10

  return (
    <Panel
      id="radar"
      title="Radar"
      className="radar-panel"
      action={
        <div className="radar-actions">
          <button type="button" className={mode === 'past' ? 'is-active' : ''} onClick={() => setMode('past')}>
            Past
          </button>
          <button type="button" className={mode === 'future' ? 'is-active' : ''} onClick={() => setMode('future')}>
            Future
          </button>
          <button type="button" className={scope === 'local' ? 'is-active' : ''} onClick={() => setScope('local')}>
            Local
          </button>
          <button type="button" className={scope === 'regional' ? 'is-active' : ''} onClick={() => setScope('regional')}>
            Regional
          </button>
          <button type="button" className="icon-button icon-button--ghost" onClick={() => setPlaying((value) => !value)} aria-label={playing ? 'Pause radar animation' : 'Play radar animation'}>
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button type="button" className="icon-button icon-button--ghost" onClick={() => map.current?.setZoom(Math.min((map.current?.getZoom() || 7) + 1, 10))} aria-label="Zoom radar">
            <Maximize2 size={16} />
          </button>
        </div>
      }
    >
      <div className={`radar-map radar-map--risk-${riskBand(riskScore)}`} ref={mapNode}>
        <div className="radar-sweep" aria-hidden />
        <div className="radar-hud">
          <span>
            <ScanLine size={13} /> Threat scan {riskScore}
          </span>
          <span>
            <Crosshair size={13} /> {scope === 'regional' ? '200 mi' : '75 mi'} scope
          </span>
        </div>
      </div>
      <div className="radar-readout">
        <div>
          <strong>{bundle.stormIntelligence?.radarSummary || 'Radar sweep is monitoring nearby precipitation.'}</strong>
          <span>
            Corridor uses {windDirection(bundle.current.windDirection)} flow · Gusts {speed(bundle.current.windGusts)}
          </span>
        </div>
      </div>
      <label className="radar-scrubber">
        <span>Frame</span>
        <input
          type="range"
          min="0"
          max={Math.max(frames.length - 1, 0)}
          value={currentFrameIndex}
          onChange={(event) => {
            setPlaying(false)
            setFrameIndex(Number(event.target.value))
          }}
        />
        <span>{frames.length ? `${currentFrameIndex + 1}/${frames.length}` : '0/0'}</span>
      </label>
      <div className="radar-legend">
        <span>Rain</span>
        <i className="legend-rain" />
        <span>Mix</span>
        <i className="legend-mix" />
        <span>Snow</span>
        <i className="legend-snow" />
      </div>
      <div className="radar-timestamp">
        {mapStatus || (frame ? new Date(frame.time * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Radar ready')}
      </div>
    </Panel>
  )
}

function riskBand(score: number): 'low' | 'elevated' | 'high' {
  if (score >= 70) return 'high'
  if (score >= 40) return 'elevated'
  return 'low'
}

function projectPoint(latitude: number, longitude: number, bearing: number, distanceMiles: number) {
  const radius = 3958.8
  const angular = distanceMiles / radius
  const bearingRad = (bearing * Math.PI) / 180
  const latRad = (latitude * Math.PI) / 180
  const lonRad = (longitude * Math.PI) / 180
  const projectedLat = Math.asin(
    Math.sin(latRad) * Math.cos(angular) + Math.cos(latRad) * Math.sin(angular) * Math.cos(bearingRad),
  )
  const projectedLon =
    lonRad +
    Math.atan2(
      Math.sin(bearingRad) * Math.sin(angular) * Math.cos(latRad),
      Math.cos(angular) - Math.sin(latRad) * Math.sin(projectedLat),
    )
  return {
    latitude: (projectedLat * 180) / Math.PI,
    longitude: (projectedLon * 180) / Math.PI,
  }
}
