import type {
  SpcOutlook,
  StormIntelligence,
  ThreatKind,
  ThreatLevel,
  ThreatSignal,
  TropicalCyclone,
  WeatherAlert,
  WeatherBundle,
  WeatherLocation,
} from '../types/weather'
import { formatTime, speed, windDirection } from '../utils/format'
import { isStormCode } from '../utils/weather'

const SPC_BASE = 'https://mapservices.weather.noaa.gov/vector/rest/services/outlooks/SPC_wx_outlks/MapServer'

const SPC_LAYERS: Array<{
  layer: number
  day: number
  hazard: SpcOutlook['hazard']
}> = [
  { layer: 1, day: 1, hazard: 'categorical' },
  { layer: 3, day: 1, hazard: 'tornado' },
  { layer: 5, day: 1, hazard: 'hail' },
  { layer: 7, day: 1, hazard: 'wind' },
  { layer: 9, day: 2, hazard: 'categorical' },
  { layer: 11, day: 2, hazard: 'tornado' },
  { layer: 13, day: 2, hazard: 'hail' },
  { layer: 15, day: 2, hazard: 'wind' },
  { layer: 17, day: 3, hazard: 'categorical' },
  { layer: 19, day: 3, hazard: 'any severe' },
  { layer: 21, day: 4, hazard: 'any severe' },
  { layer: 22, day: 5, hazard: 'any severe' },
  { layer: 23, day: 6, hazard: 'any severe' },
  { layer: 24, day: 7, hazard: 'any severe' },
  { layer: 25, day: 8, hazard: 'any severe' },
]

export async function fetchStormIntelligence(bundle: WeatherBundle): Promise<StormIntelligence> {
  const [spcResult, tropicalResult] = await Promise.allSettled([
    fetchSpcOutlooks(bundle.location),
    fetchTropicalCyclones(bundle.location),
  ])

  const spcOutlooks = spcResult.status === 'fulfilled' ? spcResult.value : []
  const tropicalCyclones = tropicalResult.status === 'fulfilled' ? tropicalResult.value : []

  return buildStormIntelligence(bundle, spcOutlooks, tropicalCyclones)
}

function buildStormIntelligence(
  bundle: WeatherBundle,
  spcOutlooks: SpcOutlook[],
  tropicalCyclones: TropicalCyclone[],
): StormIntelligence {
  const threatSignals = [
    ...officialAlertSignals(bundle.alerts),
    ...spcSignals(spcOutlooks),
    ...forecastSignals(bundle),
    ...tropicalSignals(tropicalCyclones, bundle),
  ]

  const primaryThreats = rankThreats(dedupeThreats(threatSignals)).slice(0, 6)
  const riskScore = Math.max(0, ...primaryThreats.map((threat) => threatScore(threat.level)), forecastBackgroundScore(bundle))
  const status = scoreToLevel(riskScore)
  const nextWindow = watchWindow(bundle)
  const headline = intelligenceHeadline(status, primaryThreats, bundle, spcOutlooks)

  return {
    updatedAt: new Date().toISOString(),
    status,
    riskScore,
    headline,
    nextWatchWindow: nextWindow,
    radarSummary: radarSummary(bundle, primaryThreats),
    primaryThreats,
    spcOutlooks,
    tropicalCyclones,
    limitations: [
      'Tornado confirmation still requires official NWS warning polygons, radar velocity analysis, trained spotter reports, or ground truth.',
      'SPC outlooks describe regional probabilities, not a street-level strike prediction.',
      'Tropical cyclone track and wind impacts can change materially between NHC advisories.',
    ],
  }
}

async function fetchSpcOutlooks(location: WeatherLocation): Promise<SpcOutlook[]> {
  if (!isSpcCovered(location)) return []

  const results = await Promise.allSettled(
    SPC_LAYERS.map(async (entry) => {
      const params = new URLSearchParams({
        f: 'json',
        where: '1=1',
        outFields: '*',
        returnGeometry: 'false',
        geometry: `${location.longitude},${location.latitude}`,
        geometryType: 'esriGeometryPoint',
        inSR: '4326',
        spatialRel: 'esriSpatialRelIntersects',
      })
      const data = await fetchJson<SpcQueryResponse>(`${SPC_BASE}/${entry.layer}/query?${params}`, 9000)
      const attributes = data.features?.[0]?.attributes
      if (!attributes || Number(attributes.dn || 0) <= 0) return null
      const label = normalizeSpcLabel(attributes.label, attributes.label2, entry.hazard, entry.day)
      if (!label) return null
      return {
        id: `spc-day-${entry.day}-${entry.hazard}`,
        day: entry.day,
        hazard: entry.hazard,
        label: label.label,
        detail: label.detail,
        valid: normalizeSpcTime(attributes.valid),
        expires: normalizeSpcTime(attributes.expire),
        issued: normalizeSpcTime(attributes.issue),
        probability: label.probability,
        color: attributes.fill || label.color,
        score: spcScore(label.label, entry.hazard, attributes.dn),
      } satisfies SpcOutlook
    }),
  )

  return results
    .flatMap((result) => (result.status === 'fulfilled' && result.value ? [result.value] : []))
    .sort((a, b) => a.day - b.day || b.score - a.score)
}

async function fetchTropicalCyclones(location: WeatherLocation): Promise<TropicalCyclone[]> {
  const feeds: Array<{ basin: TropicalCyclone['basin']; url: string }> = [
    { basin: 'Atlantic', url: 'https://www.nhc.noaa.gov/gis-at.xml' },
    { basin: 'Eastern Pacific', url: 'https://www.nhc.noaa.gov/gis-ep.xml' },
  ]

  const responses = await Promise.allSettled(
    feeds.map(async (feed) => {
      const xml = await fetchText(feed.url, 9000)
      return parseTropicalFeed(xml, feed.basin, location)
    }),
  )

  return responses
    .flatMap((response) => (response.status === 'fulfilled' ? response.value : []))
    .sort((a, b) => (a.distanceMiles ?? Number.POSITIVE_INFINITY) - (b.distanceMiles ?? Number.POSITIVE_INFINITY))
}

function officialAlertSignals(alerts: WeatherAlert[]): ThreatSignal[] {
  return alerts.flatMap((alert): ThreatSignal[] => {
    const event = alert.event.toLowerCase()
    const base = {
      id: `official-${alert.id}`,
      confidence: 'official' as const,
      source: 'National Weather Service',
      leadTime: alert.expires ? `Until ${new Date(alert.expires).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` : 'Active now',
      summary: alert.headline,
      detail: alert.description,
      validFrom: alert.effective,
      validUntil: alert.expires,
    }

    if (event.includes('tornado')) {
      return [
        {
          ...base,
          kind: 'tornado',
          label: alert.event,
          level: event.includes('warning') || event.includes('emergency') ? 'critical' : 'significant',
          color: '#fb7185',
        } satisfies ThreatSignal,
      ]
    }
    if (event.includes('severe thunderstorm')) {
      return [
        {
          ...base,
          kind: 'severe-thunderstorm',
          label: alert.event,
          level: event.includes('warning') ? 'significant' : 'elevated',
          color: '#fbbf24',
        } satisfies ThreatSignal,
      ]
    }
    if (event.includes('hurricane') || event.includes('tropical storm') || event.includes('storm surge')) {
      return [
        {
          ...base,
          kind: 'hurricane',
          label: alert.event,
          level: event.includes('warning') ? 'critical' : 'significant',
          color: '#a78bfa',
        } satisfies ThreatSignal,
      ]
    }
    if (event.includes('flash flood')) {
      return [
        {
          ...base,
          kind: 'flash-flood',
          label: alert.event,
          level: event.includes('warning') ? 'significant' : 'elevated',
          color: '#38bdf8',
        } satisfies ThreatSignal,
      ]
    }
    return []
  })
}

function spcSignals(outlooks: SpcOutlook[]): ThreatSignal[] {
  return outlooks
    .filter((outlook) => outlook.score >= 2)
    .map((outlook) => {
      const kind: ThreatKind =
        outlook.hazard === 'tornado'
          ? 'tornado'
          : outlook.hazard === 'wind'
            ? 'damaging-wind'
            : outlook.hazard === 'hail'
              ? 'severe-thunderstorm'
              : 'severe-thunderstorm'
      return {
        id: `signal-${outlook.id}`,
        kind,
        label: `SPC Day ${outlook.day} ${outlook.hazard}`,
        level: spcLevel(outlook.score),
        confidence: 'outlook',
        source: 'NOAA/NWS Storm Prediction Center',
        leadTime: outlook.valid ? `Valid ${new Date(outlook.valid).toLocaleString([], { weekday: 'short', hour: 'numeric' })}` : `Day ${outlook.day}`,
        summary: outlook.detail,
        validFrom: outlook.valid,
        validUntil: outlook.expires,
        probability: outlook.probability,
        color: outlook.color,
      }
    })
}

function forecastSignals(bundle: WeatherBundle): ThreatSignal[] {
  const nextFortyEight = bundle.hourly.slice(0, 48)
  const stormHour = nextFortyEight.find((hour) => isStormCode(hour.condition.code))
  const damagingWind = nextFortyEight.find((hour) => hour.windGusts >= 58)
  const strongWind = nextFortyEight.find((hour) => hour.windGusts >= 45)
  const heavyRain = nextFortyEight.find((hour) => hour.precipitationProbability >= 70 && hour.precipitation >= 0.12)
  const signals: ThreatSignal[] = []

  if (stormHour) {
    signals.push({
      id: 'model-thunderstorm',
      kind: 'severe-thunderstorm',
      label: 'Thunderstorm window',
      level: stormHour.windGusts >= 45 || stormHour.precipitationProbability >= 60 ? 'elevated' : 'guarded',
      confidence: 'model',
      source: 'Open-Meteo forecast model',
      leadTime: formatTime(stormHour.time, bundle.timezone, { weekday: 'short', hour: 'numeric' }),
      summary: `${stormHour.condition.shortLabel} possible near ${formatTime(stormHour.time, bundle.timezone, { hour: 'numeric' })}.`,
      detail: `Rain ${stormHour.precipitationProbability}%, gusts ${speed(stormHour.windGusts)}, humidity ${stormHour.humidity}%.`,
      validFrom: stormHour.time,
      probability: `${stormHour.precipitationProbability}% precip`,
      color: '#fbbf24',
    })
  }

  if (damagingWind || strongWind) {
    const hour = damagingWind ?? strongWind
    if (hour) {
      signals.push({
        id: 'model-wind',
        kind: 'damaging-wind',
        label: damagingWind ? 'Damaging wind threshold' : 'Gusty wind threshold',
        level: damagingWind ? 'significant' : 'elevated',
        confidence: 'model',
        source: 'Open-Meteo forecast model',
        leadTime: formatTime(hour.time, bundle.timezone, { weekday: 'short', hour: 'numeric' }),
        summary: `Peak gusts near ${speed(hour.windGusts)} from the ${windDirection(hour.windDirection)}.`,
        validFrom: hour.time,
        color: '#67e8f9',
      })
    }
  }

  if (heavyRain) {
    signals.push({
      id: 'model-flash-flood',
      kind: 'flash-flood',
      label: 'High-intensity rain window',
      level: 'elevated',
      confidence: 'model',
      source: 'Open-Meteo forecast model',
      leadTime: formatTime(heavyRain.time, bundle.timezone, { weekday: 'short', hour: 'numeric' }),
      summary: `Heavy rain signal around ${formatTime(heavyRain.time, bundle.timezone, { hour: 'numeric' })}.`,
      detail: `${heavyRain.precipitation.toFixed(2)} in/hr forecast with ${heavyRain.precipitationProbability}% probability.`,
      validFrom: heavyRain.time,
      probability: `${heavyRain.precipitationProbability}% precip`,
      color: '#38bdf8',
    })
  }

  return signals
}

function tropicalSignals(cyclones: TropicalCyclone[], bundle: WeatherBundle): ThreatSignal[] {
  const nearby = cyclones.filter((cyclone) => (cyclone.distanceMiles ?? Number.POSITIVE_INFINITY) <= 650)
  if (!nearby.length) return []

  return nearby.slice(0, 2).map((cyclone) => ({
    id: `tropical-${cyclone.id}`,
    kind: 'hurricane',
    label: cyclone.type || 'Tropical cyclone',
    level: (cyclone.distanceMiles ?? 999) <= 250 ? 'significant' : 'elevated',
    confidence: 'official',
    source: 'National Hurricane Center',
    leadTime: cyclone.updated ? `Updated ${new Date(cyclone.updated).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric' })}` : 'Active advisory',
    summary: `${cyclone.name || cyclone.title} is about ${Math.round(cyclone.distanceMiles || 0)} mi from ${bundle.location.name}.`,
    detail: cyclone.headline || cyclone.movement,
    validFrom: cyclone.updated,
    color: '#a78bfa',
  }))
}

function parseTropicalFeed(xmlText: string, basin: TropicalCyclone['basin'], location: WeatherLocation): TropicalCyclone[] {
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml')
  return Array.from(doc.querySelectorAll('item'))
    .flatMap((item, index): TropicalCyclone[] => {
      const title = textFrom(item, 'title')
      if (!title || title.toLowerCase().includes('no tropical cyclones')) return []
      const cycloneNode = item.getElementsByTagName('nhc:Cyclone')[0] || item.getElementsByTagName('Cyclone')[0]
      const centerText = cycloneNode ? textFrom(cycloneNode, 'nhc:center') || textFrom(cycloneNode, 'center') : ''
      const center = parseCenter(centerText)
      return [{
        id: textFrom(item, 'guid') || `${basin}-${index}`,
        basin,
        title,
        name: cycloneNode ? textFrom(cycloneNode, 'nhc:name') || textFrom(cycloneNode, 'name') : undefined,
        type: cycloneNode ? textFrom(cycloneNode, 'nhc:type') || textFrom(cycloneNode, 'type') : undefined,
        center,
        movement: cycloneNode ? textFrom(cycloneNode, 'nhc:movement') || textFrom(cycloneNode, 'movement') : undefined,
        pressure: cycloneNode ? textFrom(cycloneNode, 'nhc:pressure') || textFrom(cycloneNode, 'pressure') : undefined,
        headline: cycloneNode ? textFrom(cycloneNode, 'nhc:headline') || textFrom(cycloneNode, 'headline') : undefined,
        updated: textFrom(item, 'pubDate'),
        link: textFrom(item, 'link'),
        distanceMiles: center ? distanceMiles(location.latitude, location.longitude, center.latitude, center.longitude) : undefined,
      }]
    })
}

function normalizeSpcLabel(
  label: string | null | undefined,
  label2: string | null | undefined,
  hazard: SpcOutlook['hazard'],
  day: number,
): { label: string; detail: string; probability?: string; color: string } | null {
  const raw = (label || '').trim()
  const detail = (label2 || '').trim()
  if (!raw && !detail) return day >= 4 ? null : null

  if (raw.startsWith('0.')) {
    const pct = `${Math.round(Number(raw) * 100)}%`
    return {
      label: pct,
      detail: detail || `${pct} ${hazard} risk`,
      probability: pct,
      color: '#fbbf24',
    }
  }

  return {
    label: raw || detail,
    detail: detail || raw,
    color: categoricalColor(raw),
  }
}

function normalizeSpcTime(value?: string | null): string | undefined {
  if (!value || value.length < 10) return undefined
  const year = value.slice(0, 4)
  const month = value.slice(4, 6)
  const day = value.slice(6, 8)
  const hour = value.slice(8, 10)
  const minute = value.slice(10, 12) || '00'
  return `${year}-${month}-${day}T${hour}:${minute}:00Z`
}

function textFrom(node: Element, selector: string): string {
  return node.getElementsByTagName(selector)[0]?.textContent?.trim() || ''
}

function parseCenter(value: string): TropicalCyclone['center'] | undefined {
  const [lat, lon] = value.split(',').map((part) => Number(part.trim()))
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return undefined
  return { latitude: lat, longitude: lon }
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

async function fetchText(url: string, timeoutMs: number): Promise<string> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { headers: { Accept: 'application/rss+xml,text/xml' }, signal: controller.signal })
    if (!response.ok) throw new Error(`Request failed with ${response.status}`)
    return await response.text()
  } finally {
    window.clearTimeout(timeout)
  }
}

function isSpcCovered(location: WeatherLocation): boolean {
  if (location.countryCode && location.countryCode !== 'US') return false
  return location.latitude >= 24 && location.latitude <= 50 && location.longitude >= -126 && location.longitude <= -66
}

function rankThreats(threats: ThreatSignal[]): ThreatSignal[] {
  return [...threats].sort((a, b) => threatScore(b.level) - threatScore(a.level))
}

function dedupeThreats(threats: ThreatSignal[]): ThreatSignal[] {
  const best = new Map<ThreatKind, ThreatSignal>()
  threats.forEach((threat) => {
    const existing = best.get(threat.kind)
    if (!existing || threatScore(threat.level) > threatScore(existing.level)) best.set(threat.kind, threat)
  })
  return Array.from(best.values())
}

function threatScore(level: ThreatLevel): number {
  const scores: Record<ThreatLevel, number> = {
    quiet: 8,
    guarded: 24,
    elevated: 46,
    significant: 72,
    critical: 94,
  }
  return scores[level]
}

function scoreToLevel(score: number): ThreatLevel {
  if (score >= 85) return 'critical'
  if (score >= 65) return 'significant'
  if (score >= 40) return 'elevated'
  if (score >= 18) return 'guarded'
  return 'quiet'
}

function spcScore(label: string, hazard: SpcOutlook['hazard'], dn?: number): number {
  const normalized = label.toUpperCase()
  if (normalized.includes('HIGH')) return 6
  if (normalized.includes('MDT') || normalized.includes('MODERATE')) return 5
  if (normalized.includes('ENH')) return 4
  if (normalized.includes('SLGT') || normalized.includes('SLIGHT')) return 3
  if (normalized.includes('MRGL') || normalized.includes('MARGINAL')) return 2
  if (normalized.includes('TSTM')) return 1
  const numeric = Number(label.replace('%', ''))
  if (Number.isFinite(numeric)) {
    if (hazard === 'tornado' && numeric >= 10) return 5
    if (numeric >= 30) return 4
    if (numeric >= 15) return 3
    if (numeric >= 5) return 2
    if (numeric >= 2) return 1
  }
  return Math.min(Math.max(Number(dn || 0), 0), 6)
}

function spcLevel(score: number): ThreatLevel {
  if (score >= 5) return 'significant'
  if (score >= 3) return 'elevated'
  if (score >= 1) return 'guarded'
  return 'quiet'
}

function categoricalColor(label: string): string {
  const normalized = label.toUpperCase()
  if (normalized.includes('HIGH')) return '#ef4444'
  if (normalized.includes('MDT')) return '#fb7185'
  if (normalized.includes('ENH')) return '#fb923c'
  if (normalized.includes('SLGT')) return '#fbbf24'
  if (normalized.includes('MRGL')) return '#4ade80'
  if (normalized.includes('TSTM')) return '#38bdf8'
  return '#7dd3fc'
}

function forecastBackgroundScore(bundle: WeatherBundle): number {
  const nextDay = bundle.hourly.slice(0, 24)
  const gust = Math.max(...nextDay.map((hour) => hour.windGusts))
  const rain = Math.max(...nextDay.map((hour) => hour.precipitationProbability))
  if (gust >= 58) return 70
  if (nextDay.some((hour) => isStormCode(hour.condition.code))) return 46
  if (gust >= 40 || rain >= 70) return 36
  return 10
}

function watchWindow(bundle: WeatherBundle): string {
  const firstSignal = bundle.hourly
    .slice(0, 72)
    .find((hour) => isStormCode(hour.condition.code) || hour.windGusts >= 40 || (hour.precipitationProbability >= 65 && hour.precipitation >= 0.08))
  if (!firstSignal) return 'No high-impact model window in the next 72 hours'
  return `${formatTime(firstSignal.time, bundle.timezone, { weekday: 'short', hour: 'numeric' })} · ${firstSignal.condition.shortLabel}, ${speed(firstSignal.windGusts)} gusts`
}

function radarSummary(bundle: WeatherBundle, threats: ThreatSignal[]): string {
  const highest = threats[0]
  const wind = windDirection(bundle.current.windDirection)
  if (highest) return `${highest.label}: ${highest.summary}`
  return `No immediate severe signature. Radar sweep is watching ${wind} flow, ${speed(bundle.current.windGusts)} gusts, and ${bundle.current.precipitationProbability}% rain odds.`
}

function intelligenceHeadline(status: ThreatLevel, threats: ThreatSignal[], bundle: WeatherBundle, outlooks: SpcOutlook[]): string {
  const official = threats.find((threat) => threat.confidence === 'official')
  if (official) return `${official.label} is active for ${bundle.location.name}.`
  const spc = outlooks.find((outlook) => outlook.score >= 2)
  if (spc) return `${bundle.location.name} intersects SPC Day ${spc.day} ${spc.detail}.`
  if (status === 'elevated' || status === 'significant') return `Model guidance flags a watch window for ${bundle.location.name}.`
  return `No major severe signal is intersecting ${bundle.location.name} right now.`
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

interface SpcQueryResponse {
  features?: Array<{
    attributes: {
      dn?: number
      valid?: string | null
      expire?: string | null
      issue?: string | null
      label?: string | null
      label2?: string | null
      fill?: string | null
    }
  }>
}
