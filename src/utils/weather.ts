import type { WeatherCondition, WeatherMood } from '../types/weather'

const CONDITIONS: Record<number, Omit<WeatherCondition, 'code'>> = {
  0: { label: 'Clear sky', shortLabel: 'Clear', mood: 'clear' },
  1: { label: 'Mostly sunny', shortLabel: 'Mostly sunny', mood: 'partly-cloudy' },
  2: { label: 'Partly cloudy', shortLabel: 'Partly cloudy', mood: 'partly-cloudy' },
  3: { label: 'Cloudy', shortLabel: 'Cloudy', mood: 'cloudy' },
  45: { label: 'Fog', shortLabel: 'Fog', mood: 'fog' },
  48: { label: 'Freezing fog', shortLabel: 'Freezing fog', mood: 'fog' },
  51: { label: 'Light drizzle', shortLabel: 'Drizzle', mood: 'rain' },
  53: { label: 'Drizzle', shortLabel: 'Drizzle', mood: 'rain' },
  55: { label: 'Heavy drizzle', shortLabel: 'Drizzle', mood: 'rain' },
  56: { label: 'Freezing drizzle', shortLabel: 'Icy drizzle', mood: 'rain' },
  57: { label: 'Heavy freezing drizzle', shortLabel: 'Icy drizzle', mood: 'rain' },
  61: { label: 'Light rain', shortLabel: 'Light rain', mood: 'rain' },
  63: { label: 'Rain', shortLabel: 'Rain', mood: 'rain' },
  65: { label: 'Heavy rain', shortLabel: 'Heavy rain', mood: 'rain' },
  66: { label: 'Freezing rain', shortLabel: 'Icy rain', mood: 'rain' },
  67: { label: 'Heavy freezing rain', shortLabel: 'Icy rain', mood: 'rain' },
  71: { label: 'Light snow', shortLabel: 'Light snow', mood: 'snow' },
  73: { label: 'Snow', shortLabel: 'Snow', mood: 'snow' },
  75: { label: 'Heavy snow', shortLabel: 'Heavy snow', mood: 'snow' },
  77: { label: 'Snow grains', shortLabel: 'Snow grains', mood: 'snow' },
  80: { label: 'Rain showers', shortLabel: 'Showers', mood: 'rain' },
  81: { label: 'Rain showers', shortLabel: 'Showers', mood: 'rain' },
  82: { label: 'Violent rain showers', shortLabel: 'Downpours', mood: 'storm' },
  85: { label: 'Snow showers', shortLabel: 'Snow showers', mood: 'snow' },
  86: { label: 'Heavy snow showers', shortLabel: 'Snow showers', mood: 'snow' },
  95: { label: 'Thunderstorms', shortLabel: 'Thunderstorms', mood: 'storm' },
  96: { label: 'Thunderstorms with hail', shortLabel: 'Storms + hail', mood: 'storm' },
  99: { label: 'Severe thunderstorms with hail', shortLabel: 'Severe storms', mood: 'storm' },
}

export function weatherCondition(code: number | undefined | null): WeatherCondition {
  const normalized = code ?? 0
  return {
    code: normalized,
    ...(CONDITIONS[normalized] || CONDITIONS[0]),
  }
}

export function dominantMood(code: number | undefined | null, windSpeed = 0): WeatherMood {
  if (windSpeed >= 32) return 'wind'
  return weatherCondition(code).mood
}

export function aqiCategory(aqi: number | undefined | null): { category: string; color: string } {
  const value = aqi ?? 0
  if (value <= 50) return { category: 'Good', color: '#4ade80' }
  if (value <= 100) return { category: 'Moderate', color: '#facc15' }
  if (value <= 150) return { category: 'Unhealthy for sensitive groups', color: '#fb923c' }
  if (value <= 200) return { category: 'Unhealthy', color: '#f87171' }
  if (value <= 300) return { category: 'Very unhealthy', color: '#c084fc' }
  return { category: 'Hazardous', color: '#ef4444' }
}

export function uvCategory(uv: number): string {
  if (uv < 3) return 'Low'
  if (uv < 6) return 'Moderate'
  if (uv < 8) return 'High'
  if (uv < 11) return 'Very high'
  return 'Extreme'
}

export function pressureTrend(hourlyPressures: number[]): 'Rising' | 'Falling' | 'Steady' {
  if (hourlyPressures.length < 4) return 'Steady'
  const delta = hourlyPressures[3] - hourlyPressures[0]
  if (delta > 0.03) return 'Rising'
  if (delta < -0.03) return 'Falling'
  return 'Steady'
}

export function isStormCode(code: number): boolean {
  return [82, 95, 96, 99].includes(code)
}
