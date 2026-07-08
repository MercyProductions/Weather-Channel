import type {
  AviationReport,
  FieldCamera,
  FieldIntelligence,
  WaterGauge,
  WeatherBundle,
  WeatherLocation,
} from '../types/weather'
import { speed } from '../utils/format'

const ILLINOIS_CAMERA_SERVICE =
  'https://services2.arcgis.com/aIrBD8yn1TDTEXoz/arcgis/rest/services/TrafficCamerasTM_Public/FeatureServer/0/query'

const AIRPORTS = [
  { id: 'KORD', name: "Chicago/O'Hare Intl", latitude: 41.9602, longitude: -87.9316 },
  { id: 'KMDW', name: 'Chicago Midway Intl', latitude: 41.7868, longitude: -87.7522 },
  { id: 'KJFK', name: 'New York JFK Intl', latitude: 40.6398, longitude: -73.7789 },
  { id: 'KLGA', name: 'New York LaGuardia', latitude: 40.7772, longitude: -73.8726 },
  { id: 'KEWR', name: 'Newark Liberty Intl', latitude: 40.6925, longitude: -74.1687 },
  { id: 'KSEA', name: 'Seattle-Tacoma Intl', latitude: 47.449, longitude: -122.3094 },
  { id: 'KMIA', name: 'Miami Intl', latitude: 25.7959, longitude: -80.2871 },
  { id: 'KDEN', name: 'Denver Intl', latitude: 39.8617, longitude: -104.6731 },
  { id: 'KBNA', name: 'Nashville Intl', latitude: 36.1263, longitude: -86.6774 },
  { id: 'KMCO', name: 'Orlando Intl', latitude: 28.4294, longitude: -81.3089 },
  { id: 'KAUS', name: 'Austin-Bergstrom Intl', latitude: 30.1945, longitude: -97.6699 },
  { id: 'KATL', name: 'Atlanta Hartsfield-Jackson', latitude: 33.6367, longitude: -84.4281 },
  { id: 'KDFW', name: 'Dallas/Fort Worth Intl', latitude: 32.8998, longitude: -97.0403 },
  { id: 'KLAX', name: 'Los Angeles Intl', latitude: 33.9425, longitude: -118.4081 },
  { id: 'KSFO', name: 'San Francisco Intl', latitude: 37.619, longitude: -122.375 },
  { id: 'KBOS', name: 'Boston Logan Intl', latitude: 42.3643, longitude: -71.0052 },
  { id: 'KMSP', name: 'Minneapolis-St Paul Intl', latitude: 44.8848, longitude: -93.2223 },
  { id: 'KPHX', name: 'Phoenix Sky Harbor', latitude: 33.4343, longitude: -112.0116 },
]

export async function fetchFieldIntelligence(bundle: WeatherBundle): Promise<FieldIntelligence> {
  const [cameras, aviation, waterGauges] = await Promise.allSettled([
    fetchFieldCameras(bundle.location),
    fetchAviationReport(bundle.location),
    fetchWaterGauges(bundle.location),
  ])

  return {
    updatedAt: new Date().toISOString(),
    cameras: cameras.status === 'fulfilled' ? cameras.value : [],
    aviation: aviation.status === 'fulfilled' ? aviation.value : undefined,
    waterGauges: waterGauges.status === 'fulfilled' ? waterGauges.value : [],
    roadImpact: roadImpact(bundle),
    coverageNotes: [
      'DOT camera feeds are regional and may be snapshots rather than continuous video.',
      'Aviation reports use the nearest cataloged METAR/TAF station when available.',
      'USGS gauges are provisional and may not exist near every city or watershed.',
    ],
  }
}

async function fetchFieldCameras(location: WeatherLocation): Promise<FieldCamera[]> {
  if (import.meta.env.VITE_ENABLE_FIELD_CAMERAS === 'false') return []
  if (!insideIllinoisGatewayExtent(location)) return []

  const params = new URLSearchParams({
    f: 'json',
    where: '1=1',
    outFields: '*',
    returnGeometry: 'true',
    outSR: '4326',
    geometry: `${location.longitude},${location.latitude}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    distance: '55',
    units: 'esriSRUnit_StatuteMile',
    resultRecordCount: '8',
  })

  const data = await fetchJson<ArcGisCameraResponse>(`${ILLINOIS_CAMERA_SERVICE}?${params}`, 9000)
  return (data.features || [])
    .flatMap((feature): FieldCamera[] => {
      const attrs = feature.attributes
      const lat = feature.geometry?.y ?? Number(attrs.y)
      const lon = feature.geometry?.x ?? Number(attrs.x)
      const imageUrl = normalizeHttps(attrs.SnapShot)
      if (!imageUrl || !Number.isFinite(lat) || !Number.isFinite(lon)) return []
      const age = Number(attrs.AgeInMinutes)
      const distanceMilesFromLocation = distanceMiles(location.latitude, location.longitude, lat, lon)
      return [{
        id: String(attrs.OBJECTID),
        name: attrs.CameraLocation || 'Traffic camera',
        direction: attrs.CameraDirection,
        imageUrl,
        pageUrl: normalizeHttps(attrs.ImgPath),
        latitude: lat,
        longitude: lon,
        distanceMiles: distanceMilesFromLocation,
        ageMinutes: Number.isFinite(age) ? age : undefined,
        stale: attrs.TooOld === 'true' || attrs.WarningAge === 'true',
        source: 'Illinois Gateway / Travel Midwest',
      }]
    })
    .filter((camera) => camera.distanceMiles <= 60)
    .sort((a, b) => {
      if (a.stale !== b.stale) return a.stale ? 1 : -1
      const ageA = a.ageMinutes ?? Number.POSITIVE_INFINITY
      const ageB = b.ageMinutes ?? Number.POSITIVE_INFINITY
      return a.distanceMiles - b.distanceMiles || ageA - ageB
    })
    .slice(0, 8)
}

async function fetchAviationReport(location: WeatherLocation): Promise<AviationReport | undefined> {
  const nearest = AIRPORTS.map((airport) => ({
    ...airport,
    distanceMiles: distanceMiles(location.latitude, location.longitude, airport.latitude, airport.longitude),
  })).sort((a, b) => a.distanceMiles - b.distanceMiles)[0]

  if (!nearest || nearest.distanceMiles > 160) return undefined

  const [metarResult, tafResult] = await Promise.allSettled([
    fetchJson<AviationMetar[]>(`https://aviationweather.gov/api/data/metar?ids=${nearest.id}&format=json`, 9000),
    fetchJson<AviationTaf[]>(`https://aviationweather.gov/api/data/taf?ids=${nearest.id}&format=json`, 9000),
  ])

  const metar = metarResult.status === 'fulfilled' ? metarResult.value[0] : undefined
  const taf = tafResult.status === 'fulfilled' ? tafResult.value[0] : undefined
  if (!metar && !taf) {
    return {
      stationId: nearest.id,
      stationName: nearest.name,
      distanceMiles: nearest.distanceMiles,
    }
  }

  return {
    stationId: nearest.id,
    stationName: metar?.name || nearest.name,
    distanceMiles: nearest.distanceMiles,
    flightCategory: metar?.fltCat,
    observedAt: metar?.reportTime,
    temperatureC: metar?.temp,
    dewpointC: metar?.dewp,
    windDirection: metar?.wdir,
    windSpeedKt: metar?.wspd,
    visibility: metar?.visib,
    altimeterHpa: metar?.altim,
    ceiling: metar?.cover,
    rawMetar: metar?.rawOb,
    rawTaf: taf?.rawTAF || taf?.rawOb,
  }
}

async function fetchWaterGauges(location: WeatherLocation): Promise<WaterGauge[]> {
  if (!isLikelyUnitedStates(location)) return []
  const margin = 0.35
  const bBox = [
    location.longitude - margin,
    location.latitude - margin,
    location.longitude + margin,
    location.latitude + margin,
  ].join(',')
  const params = new URLSearchParams({
    format: 'json',
    bBox,
    parameterCd: '00065,00060',
    siteStatus: 'active',
    period: 'PT4H',
  })

  const data = await fetchJson<UsgsResponse>(`https://waterservices.usgs.gov/nwis/iv/?${params}`, 10000)
  const gauges = new Map<string, WaterGauge>()

  for (const series of data.value?.timeSeries || []) {
    const siteCode = series.sourceInfo.siteCode?.[0]?.value
    const siteName = series.sourceInfo.siteName
    const geo = series.sourceInfo.geoLocation?.geogLocation
    const variableCode = series.variable?.variableCode?.[0]?.value
    const value = Number(series.values?.[0]?.value?.[0]?.value)
    const dateTime = series.values?.[0]?.value?.[0]?.dateTime
    if (!siteCode || !geo || !Number.isFinite(value)) continue

    const existing =
      gauges.get(siteCode) ||
      ({
        id: siteCode,
        name: siteName,
        latitude: geo.latitude,
        longitude: geo.longitude,
        distanceMiles: distanceMiles(location.latitude, location.longitude, geo.latitude, geo.longitude),
        source: 'USGS Water Services',
      } satisfies WaterGauge)

    if (variableCode === '00065') existing.stageFeet = value
    if (variableCode === '00060') existing.dischargeCfs = value
    existing.observedAt = dateTime || existing.observedAt
    gauges.set(siteCode, existing)
  }

  return Array.from(gauges.values())
    .sort((a, b) => a.distanceMiles - b.distanceMiles)
    .slice(0, 4)
}

function roadImpact(bundle: WeatherBundle): FieldIntelligence['roadImpact'] {
  const nextSix = bundle.hourly.slice(0, 6)
  const rainRisk = Math.max(...nextSix.map((hour) => hour.precipitationProbability))
  const gusts = Math.max(...nextSix.map((hour) => hour.windGusts))
  const visibility = Math.min(...nextSix.map((hour) => hour.visibility))

  if (rainRisk >= 70 || visibility <= 2) {
    return {
      label: 'Road weather impact likely',
      detail: `Wet pavement, spray, or reduced visibility possible. Rain risk ${rainRisk}%.`,
      level: 'elevated',
    }
  }
  if (gusts >= 35) {
    return {
      label: 'Wind-sensitive travel',
      detail: `High-profile vehicles may feel gusts near ${speed(gusts)}.`,
      level: 'guarded',
    }
  }
  return {
    label: 'Road impact low',
    detail: 'No major near-term road weather impact is showing in the next six hours.',
    level: 'quiet',
  }
}

function normalizeHttps(value?: string): string | undefined {
  if (!value) return undefined
  if (value.startsWith('https://')) return value
  if (value.startsWith('http://')) return value.replace('http://', 'https://')
  if (value.startsWith('https//')) return value.replace('https//', 'https://')
  return value
}

async function fetchJson<T>(url: string, timeoutMs: number): Promise<T> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal })
    if (!response.ok) throw new Error(`Request failed with ${response.status}`)
    return (await response.json()) as T
  } finally {
    window.clearTimeout(timeout)
  }
}

function insideIllinoisGatewayExtent(location: WeatherLocation): boolean {
  return location.latitude >= 36.7 && location.latitude <= 42.7 && location.longitude >= -91.7 && location.longitude <= -87.3
}

function isLikelyUnitedStates(location: WeatherLocation): boolean {
  if (location.countryCode && location.countryCode !== 'US') return false
  return location.latitude >= 18 && location.latitude <= 72 && location.longitude >= -180 && location.longitude <= -66
}

function distanceMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const radius = 3958.8
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function toRad(value: number): number {
  return (value * Math.PI) / 180
}

interface ArcGisCameraResponse {
  features?: Array<{
    attributes: {
      OBJECTID: number
      ImgPath?: string
      CameraLocation?: string
      CameraDirection?: string
      y?: number | string
      x?: number | string
      SnapShot?: string
      WarningAge?: string
      TooOld?: string
      AgeInMinutes?: string
    }
    geometry?: { x: number; y: number }
  }>
}

interface AviationMetar {
  icaoId: string
  reportTime?: string
  temp?: number
  dewp?: number
  wdir?: number
  wspd?: number
  visib?: string
  altim?: number
  rawOb?: string
  name?: string
  cover?: string
  fltCat?: string
}

interface AviationTaf {
  rawTAF?: string
  rawOb?: string
}

interface UsgsResponse {
  value?: {
    timeSeries?: Array<{
      sourceInfo: {
        siteName: string
        siteCode?: Array<{ value: string }>
        geoLocation?: { geogLocation: { latitude: number; longitude: number } }
      }
      variable?: { variableCode?: Array<{ value: string }> }
      values?: Array<{ value?: Array<{ value: string; dateTime?: string }> }>
    }>
  }
}
