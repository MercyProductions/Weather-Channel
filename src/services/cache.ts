import { DEFAULT_COMPARE_LOCATIONS, STARTER_FAVORITES } from '../data/defaultLocations'
import type { WeatherBundle, WeatherLocation } from '../types/weather'

const WEATHER_CACHE_PREFIX = 'nimbuscast.weather.'
const FAVORITES_KEY = 'nimbuscast.favorites'
const COMPARE_KEY = 'nimbuscast.compare'
const LAST_LOCATION_KEY = 'nimbuscast.last-location'

const ttlMinutes = Number(import.meta.env.VITE_CACHE_TTL_MINUTES || 20)
const STALE_TTL = 1000 * 60 * 60 * 18

interface CacheEnvelope<T> {
  savedAt: number
  value: T
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be disabled or full; the app should still run.
  }
}

export function getCachedWeather(locationId: string): { bundle: WeatherBundle; fresh: boolean } | null {
  const envelope = readJson<CacheEnvelope<WeatherBundle>>(`${WEATHER_CACHE_PREFIX}${locationId}`)
  if (!envelope) return null
  const age = Date.now() - envelope.savedAt
  if (age > STALE_TTL) return null
  return {
    bundle: envelope.value,
    fresh: age < ttlMinutes * 60 * 1000,
  }
}

export function setCachedWeather(locationId: string, bundle: WeatherBundle): void {
  writeJson(`${WEATHER_CACHE_PREFIX}${locationId}`, { savedAt: Date.now(), value: bundle })
}

export function getFavorites(): WeatherLocation[] {
  return readJson<WeatherLocation[]>(FAVORITES_KEY) || STARTER_FAVORITES
}

export function setFavorites(locations: WeatherLocation[]): void {
  writeJson(FAVORITES_KEY, locations.slice(0, 12))
}

export function getCompareLocations(): WeatherLocation[] {
  return readJson<WeatherLocation[]>(COMPARE_KEY) || DEFAULT_COMPARE_LOCATIONS
}

export function setCompareLocations(locations: WeatherLocation[]): void {
  writeJson(COMPARE_KEY, locations.slice(0, 6))
}

export function getLastLocation(): WeatherLocation | null {
  return readJson<WeatherLocation>(LAST_LOCATION_KEY)
}

export function setLastLocation(location: WeatherLocation): void {
  writeJson(LAST_LOCATION_KEY, location)
}
