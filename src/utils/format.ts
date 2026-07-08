import type { WeatherLocation } from '../types/weather'

export function round(value: number | undefined | null, digits = 0): number {
  if (value === undefined || value === null || Number.isNaN(value)) return 0
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

export function temp(value: number | undefined | null): string {
  return `${Math.round(value ?? 0)}°`
}

export function percent(value: number | undefined | null): string {
  return `${Math.round(value ?? 0)}%`
}

export function miles(value: number | undefined | null): string {
  return `${round(value ?? 0, value && value < 10 ? 1 : 0)} mi`
}

export function speed(value: number | undefined | null): string {
  return `${Math.round(value ?? 0)} mph`
}

export function pressure(value: number | undefined | null): string {
  return `${round(value ?? 0, 2)} inHg`
}

export function precip(value: number | undefined | null): string {
  return `${round(value ?? 0, 2)} in`
}

export function formatLocation(location: WeatherLocation): string {
  const region = location.admin1 || location.country
  return region ? `${location.name}, ${region}` : location.name
}

export function compactLocation(location: WeatherLocation): string {
  if (location.admin1) return `${location.name}, ${location.admin1}`
  if (location.countryCode) return `${location.name}, ${location.countryCode}`
  if (location.country) return `${location.name}, ${location.country}`
  return location.name
}

export function formatTime(
  iso: string | undefined,
  timezone?: string,
  options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' },
): string {
  if (!iso) return 'N/A'
  return new Intl.DateTimeFormat('en-US', {
    ...options,
    timeZone: timezone,
  }).format(new Date(iso))
}

export function formatDay(iso: string, timezone?: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: timezone,
  }).format(new Date(`${iso}T12:00:00`))
}

export function formatLongDate(iso: string, timezone?: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: timezone,
  }).format(new Date(iso))
}

export function windDirection(degrees: number | undefined | null): string {
  if (degrees === undefined || degrees === null || Number.isNaN(degrees)) return 'Calm'
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  return directions[Math.round(degrees / 45) % 8]
}

export function metersToMiles(value: number | undefined | null): number {
  return round((value ?? 0) / 1609.344, 1)
}

export function hpaToInHg(value: number | undefined | null): number {
  return round((value ?? 0) * 0.0295299830714, 2)
}

export function locationId(latitude: number, longitude: number): string {
  return `${round(latitude, 4)},${round(longitude, 4)}`
}
