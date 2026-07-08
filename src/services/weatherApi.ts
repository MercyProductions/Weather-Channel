import type {
  AirQuality,
  CurrentWeather,
  DailyPoint,
  HourlyPoint,
  SearchResult,
  WeatherAlert,
  WeatherBundle,
  WeatherLocation,
} from '../types/weather'
import { hpaToInHg, locationId, metersToMiles, round } from '../utils/format'
import { aqiCategory, weatherCondition } from '../utils/weather'
import { fetchFieldIntelligence } from './fieldIntelligence'
import { fetchStormIntelligence } from './stormIntelligence'

const FORECAST_BASE = 'https://api.open-meteo.com/v1/forecast'
const GEOCODE_BASE = 'https://geocoding-api.open-meteo.com/v1/search'
const AIR_BASE = 'https://air-quality-api.open-meteo.com/v1/air-quality'
const NWS_ALERTS_BASE = 'https://api.weather.gov/alerts/active'

async function fetchJson<T>(url: string, timeoutMs = 12000): Promise<T> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`Request failed with ${response.status}`)
    return (await response.json()) as T
  } finally {
    window.clearTimeout(timeout)
  }
}

export async function searchLocations(query: string): Promise<SearchResult[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []

  const params = new URLSearchParams({
    name: trimmed,
    count: '8',
    language: 'en',
    format: 'json',
  })

  const data = await fetchJson<{
    results?: Array<{
      id: number
      name: string
      latitude: number
      longitude: number
      elevation?: number
      feature_code?: string
      country_code?: string
      admin1?: string
      country?: string
      timezone?: string
      population?: number
    }>
  }>(`${GEOCODE_BASE}?${params}`)

  return (data.results || []).map((result) => ({
    id: locationId(result.latitude, result.longitude),
    name: result.name,
    admin1: result.admin1,
    country: result.country,
    countryCode: result.country_code,
    latitude: result.latitude,
    longitude: result.longitude,
    timezone: result.timezone,
    population: result.population,
    source: 'search',
  }))
}

export async function fetchWeatherBundle(location: WeatherLocation): Promise<WeatherBundle> {
  const [forecast, airQuality, alerts] = await Promise.allSettled([
    fetchForecast(location),
    fetchAirQuality(location),
    fetchAlerts(location),
  ])

  if (forecast.status === 'rejected') {
    throw forecast.reason instanceof Error ? forecast.reason : new Error('Weather data unavailable')
  }

  const baseBundle: WeatherBundle = {
    ...forecast.value,
    airQuality: airQuality.status === 'fulfilled' ? airQuality.value : undefined,
    alerts: alerts.status === 'fulfilled' ? alerts.value.alerts : [],
    officialAlertsAvailable: alerts.status === 'fulfilled' ? alerts.value.available : false,
  }

  const stormIntelligence = await fetchStormIntelligence(baseBundle).catch(() => undefined)
  const fieldIntelligence = await fetchFieldIntelligence(baseBundle).catch(() => undefined)

  return {
    ...baseBundle,
    stormIntelligence,
    fieldIntelligence,
  }
}

async function fetchForecast(location: WeatherLocation): Promise<Omit<WeatherBundle, 'airQuality' | 'alerts' | 'officialAlertsAvailable'>> {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    timezone: location.timezone || 'auto',
    temperature_unit: 'fahrenheit',
    wind_speed_unit: 'mph',
    precipitation_unit: 'inch',
    forecast_days: '10',
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'rain',
      'snowfall',
      'weather_code',
      'cloud_cover',
      'pressure_msl',
      'surface_pressure',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
    ].join(','),
    hourly: [
      'temperature_2m',
      'relative_humidity_2m',
      'dew_point_2m',
      'apparent_temperature',
      'precipitation_probability',
      'precipitation',
      'weather_code',
      'pressure_msl',
      'cloud_cover',
      'visibility',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
      'uv_index',
      'is_day',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'apparent_temperature_max',
      'apparent_temperature_min',
      'sunrise',
      'sunset',
      'uv_index_max',
      'precipitation_sum',
      'rain_sum',
      'snowfall_sum',
      'precipitation_probability_max',
      'wind_speed_10m_max',
      'wind_gusts_10m_max',
      'wind_direction_10m_dominant',
    ].join(','),
  })

  const data = await fetchJson<OpenMeteoForecast>(`${FORECAST_BASE}?${params}`)
  const timezone = data.timezone || location.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone
  const hourly = mapHourly(data, timezone)
  const daily = mapDaily(data, timezone)
  const nowIndex = nearestIndex(data.hourly.time, data.current.time)
  const today = daily[0]

  const current: CurrentWeather = {
    time: data.current.time,
    temperature: round(data.current.temperature_2m),
    feelsLike: round(data.current.apparent_temperature),
    high: today?.high ?? round(data.current.temperature_2m),
    low: today?.low ?? round(data.current.temperature_2m),
    humidity: round(data.current.relative_humidity_2m),
    dewPoint: round(data.hourly.dew_point_2m?.[nowIndex]),
    pressure: hpaToInHg(data.current.pressure_msl),
    surfacePressure: hpaToInHg(data.current.surface_pressure),
    windSpeed: round(data.current.wind_speed_10m),
    windDirection: round(data.current.wind_direction_10m),
    windGusts: round(data.current.wind_gusts_10m),
    visibility: metersToMiles(data.hourly.visibility?.[nowIndex]),
    precipitation: round(data.current.precipitation, 2),
    precipitationProbability: round(data.hourly.precipitation_probability?.[nowIndex]),
    rain: round(data.current.rain, 2),
    snowfall: round(data.current.snowfall, 2),
    cloudCover: round(data.current.cloud_cover),
    uvIndex: round(data.hourly.uv_index?.[nowIndex] ?? today?.uvIndex ?? 0, 1),
    sunrise: today?.sunrise || '',
    sunset: today?.sunset || '',
    isDay: Boolean(data.current.is_day),
    condition: weatherCondition(data.current.weather_code),
  }

  return {
    location: { ...location, timezone },
    timezone,
    fetchedAt: new Date().toISOString(),
    current,
    hourly,
    daily,
  }
}

async function fetchAirQuality(location: WeatherLocation): Promise<AirQuality> {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    timezone: location.timezone || 'auto',
    forecast_days: '2',
    hourly: ['us_aqi', 'pm2_5', 'pm10', 'ozone', 'nitrogen_dioxide'].join(','),
  })

  const data = await fetchJson<OpenMeteoAir>(`${AIR_BASE}?${params}`)
  const index = nearestIndex(data.hourly.time, new Date().toISOString())
  const usAqi = round(data.hourly.us_aqi?.[index])
  const category = aqiCategory(usAqi)

  return {
    time: data.hourly.time[index],
    usAqi,
    category: category.category,
    color: category.color,
    pm25: round(data.hourly.pm2_5?.[index], 1),
    pm10: round(data.hourly.pm10?.[index], 1),
    ozone: round(data.hourly.ozone?.[index], 1),
    nitrogenDioxide: round(data.hourly.nitrogen_dioxide?.[index], 1),
  }
}

async function fetchAlerts(location: WeatherLocation): Promise<{ available: boolean; alerts: WeatherAlert[] }> {
  if (!isLikelyUnitedStates(location)) return { available: false, alerts: [] }

  const params = new URLSearchParams({
    point: `${round(location.latitude, 4)},${round(location.longitude, 4)}`,
    status: 'actual',
    message_type: 'alert',
  })

  const data = await fetchJson<{
    features?: Array<{
      id: string
      properties: {
        event?: string
        headline?: string
        severity?: string
        certainty?: string
        urgency?: string
        areaDesc?: string
        description?: string
        instruction?: string
        effective?: string
        expires?: string
      }
    }>
  }>(`${NWS_ALERTS_BASE}?${params}`, 9000)

  return {
    available: true,
    alerts: (data.features || []).slice(0, 5).map((feature) => ({
      id: feature.id,
      event: feature.properties.event || 'Weather Alert',
      headline: feature.properties.headline || feature.properties.event || 'Active weather alert',
      severity: feature.properties.severity || 'Unknown',
      certainty: feature.properties.certainty,
      urgency: feature.properties.urgency,
      area: feature.properties.areaDesc,
      description: feature.properties.description,
      instruction: feature.properties.instruction,
      effective: feature.properties.effective,
      expires: feature.properties.expires,
      source: 'National Weather Service',
    })),
  }
}

function mapHourly(data: OpenMeteoForecast, timezone: string): HourlyPoint[] {
  return data.hourly.time.map((time, index) => ({
    time,
    hourLabel: new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      timeZone: timezone,
    }).format(new Date(time)),
    temperature: round(data.hourly.temperature_2m[index]),
    feelsLike: round(data.hourly.apparent_temperature[index]),
    humidity: round(data.hourly.relative_humidity_2m[index]),
    precipitation: round(data.hourly.precipitation[index], 2),
    precipitationProbability: round(data.hourly.precipitation_probability[index]),
    pressure: hpaToInHg(data.hourly.pressure_msl[index]),
    windSpeed: round(data.hourly.wind_speed_10m[index]),
    windDirection: round(data.hourly.wind_direction_10m[index]),
    windGusts: round(data.hourly.wind_gusts_10m[index]),
    visibility: metersToMiles(data.hourly.visibility[index]),
    uvIndex: round(data.hourly.uv_index[index], 1),
    isDay: Boolean(data.hourly.is_day[index]),
    condition: weatherCondition(data.hourly.weather_code[index]),
  }))
}

function mapDaily(data: OpenMeteoForecast, timezone: string): DailyPoint[] {
  return data.daily.time.map((date, index) => ({
    date,
    dayLabel:
      index === 0
        ? 'Today'
        : new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: timezone }).format(
            new Date(`${date}T12:00:00`),
          ),
    high: round(data.daily.temperature_2m_max[index]),
    low: round(data.daily.temperature_2m_min[index]),
    feelsHigh: round(data.daily.apparent_temperature_max[index]),
    feelsLow: round(data.daily.apparent_temperature_min[index]),
    precipitationProbability: round(data.daily.precipitation_probability_max[index]),
    precipitation: round(data.daily.precipitation_sum[index], 2),
    rain: round(data.daily.rain_sum[index], 2),
    snowfall: round(data.daily.snowfall_sum[index], 2),
    windSpeed: round(data.daily.wind_speed_10m_max[index]),
    windGusts: round(data.daily.wind_gusts_10m_max[index]),
    windDirection: round(data.daily.wind_direction_10m_dominant[index]),
    uvIndex: round(data.daily.uv_index_max[index], 1),
    sunrise: data.daily.sunrise[index],
    sunset: data.daily.sunset[index],
    condition: weatherCondition(data.daily.weather_code[index]),
  }))
}

function nearestIndex(times: string[], targetTime: string): number {
  const target = new Date(targetTime).getTime()
  let bestIndex = 0
  let bestDistance = Number.POSITIVE_INFINITY

  times.forEach((time, index) => {
    const distance = Math.abs(new Date(time).getTime() - target)
    if (distance < bestDistance) {
      bestIndex = index
      bestDistance = distance
    }
  })

  return bestIndex
}

function isLikelyUnitedStates(location: WeatherLocation): boolean {
  if (location.countryCode && location.countryCode !== 'US') return false
  return (
    location.latitude >= 18 &&
    location.latitude <= 72 &&
    location.longitude >= -180 &&
    location.longitude <= -66
  )
}

interface OpenMeteoForecast {
  timezone?: string
  current: {
    time: string
    temperature_2m: number
    relative_humidity_2m: number
    apparent_temperature: number
    is_day: number
    precipitation: number
    rain: number
    snowfall: number
    weather_code: number
    cloud_cover: number
    pressure_msl: number
    surface_pressure: number
    wind_speed_10m: number
    wind_direction_10m: number
    wind_gusts_10m: number
  }
  hourly: {
    time: string[]
    temperature_2m: number[]
    relative_humidity_2m: number[]
    dew_point_2m: number[]
    apparent_temperature: number[]
    precipitation_probability: number[]
    precipitation: number[]
    weather_code: number[]
    pressure_msl: number[]
    cloud_cover: number[]
    visibility: number[]
    wind_speed_10m: number[]
    wind_direction_10m: number[]
    wind_gusts_10m: number[]
    uv_index: number[]
    is_day: number[]
  }
  daily: {
    time: string[]
    weather_code: number[]
    temperature_2m_max: number[]
    temperature_2m_min: number[]
    apparent_temperature_max: number[]
    apparent_temperature_min: number[]
    sunrise: string[]
    sunset: string[]
    uv_index_max: number[]
    precipitation_sum: number[]
    rain_sum: number[]
    snowfall_sum: number[]
    precipitation_probability_max: number[]
    wind_speed_10m_max: number[]
    wind_gusts_10m_max: number[]
    wind_direction_10m_dominant: number[]
  }
}

interface OpenMeteoAir {
  hourly: {
    time: string[]
    us_aqi: number[]
    pm2_5: number[]
    pm10: number[]
    ozone: number[]
    nitrogen_dioxide: number[]
  }
}
