import type { WeatherAlert, WeatherBundle } from '../types/weather'
import { formatTime, speed, temp, windDirection } from './format'
import { isStormCode, uvCategory } from './weather'

export interface Recommendation {
  title: string
  body: string
  meta: string
  tone: 'calm' | 'caution' | 'alert' | 'cold' | 'heat'
}

export function dailySummary(bundle: WeatherBundle): string {
  const { current, daily, hourly, location, timezone } = bundle
  const nextRainHour = hourly.find((hour) => hour.precipitationProbability >= 45)
  const strongestWind = hourly.slice(0, 24).reduce((best, hour) => (hour.windSpeed > best.windSpeed ? hour : best), hourly[0])
  const today = daily[0]
  const tomorrow = daily[1]
  const range = `${temp(today?.low)} to ${temp(today?.high)}`
  const rainWindow = nextRainHour
    ? `The next meaningful rain window is around ${formatTime(nextRainHour.time, timezone, { hour: 'numeric' })}.`
    : 'Rain chances stay limited through the next several hours.'
  const windNote = strongestWind
    ? `Peak winds look near ${speed(strongestWind.windSpeed)} from the ${windDirection(strongestWind.windDirection)}.`
    : 'Winds stay light enough for normal plans.'
  const tomorrowNote = tomorrow
    ? `Tomorrow trends ${tomorrow.condition.shortLabel.toLowerCase()} with a high near ${temp(tomorrow.high)}.`
    : ''

  return `${location.name} is running ${current.condition.shortLabel.toLowerCase()} with a feels-like temperature of ${temp(current.feelsLike)} and a ${range} day ahead. ${rainWindow} ${windNote} ${tomorrowNote}`.trim()
}

export function weatherBriefing(bundle: WeatherBundle): string {
  const { current, daily } = bundle
  const wetDays = daily.filter((day) => day.precipitationProbability >= 45).slice(0, 4)
  const warmest = daily.reduce((best, day) => (day.high > best.high ? day : best), daily[0])
  const coolest = daily.reduce((best, day) => (day.low < best.low ? day : best), daily[0])
  const wetText = wetDays.length
    ? `${wetDays.map((day) => day.dayLabel).join(', ')} carry the best precipitation odds.`
    : 'The 10-day pattern looks comparatively dry.'

  return `${current.condition.label} sets the tone right now. ${wetText} The warmest day is ${warmest.dayLabel} near ${temp(warmest.high)}, while ${coolest.dayLabel} bottoms out near ${temp(coolest.low)}.`
}

export function whatToWear(bundle: WeatherBundle): Recommendation {
  const { current } = bundle
  if (current.temperature <= 32 || current.feelsLike <= 28) {
    return {
      title: 'Layer for cold',
      body: 'Insulated outerwear, gloves, and shoes with grip will make the day more comfortable.',
      meta: `Feels like ${temp(current.feelsLike)}`,
      tone: 'cold',
    }
  }
  if (current.temperature >= 88 || current.feelsLike >= 92) {
    return {
      title: 'Dress for heat',
      body: 'Light breathable clothing, sunglasses, and water are the right move today.',
      meta: `UV ${current.uvIndex} · ${uvCategory(current.uvIndex)}`,
      tone: 'heat',
    }
  }
  if (current.precipitationProbability >= 45 || current.rain > 0 || current.condition.mood === 'rain') {
    return {
      title: 'Rain-ready layers',
      body: 'A waterproof shell and shoes that can handle wet pavement are worth bringing.',
      meta: `Rain ${current.precipitationProbability}%`,
      tone: 'caution',
    }
  }
  if (current.windGusts >= 28) {
    return {
      title: 'Secure the loose stuff',
      body: 'A wind-resistant layer will feel better than an umbrella if gusts keep up.',
      meta: `Gusts ${speed(current.windGusts)}`,
      tone: 'caution',
    }
  }
  return {
    title: 'Comfortable everyday wear',
    body: 'Standard layers should work well, with a light jacket if you will be out after sunset.',
    meta: `Feels like ${temp(current.feelsLike)}`,
    tone: 'calm',
  }
}

export function commuteOutlook(bundle: WeatherBundle): Recommendation {
  const nextSix = bundle.hourly.slice(0, 6)
  const worstVisibility = nextSix.reduce((best, hour) => (hour.visibility < best.visibility ? hour : best), nextSix[0])
  const rainRisk = Math.max(...nextSix.map((hour) => hour.precipitationProbability))
  const windRisk = Math.max(...nextSix.map((hour) => hour.windGusts))

  if (rainRisk >= 65 || worstVisibility?.visibility < 3) {
    return {
      title: 'Wet commute likely',
      body: 'Plan for slower roads, reduced visibility, and extra stopping distance.',
      meta: `Impact: Moderate`,
      tone: 'caution',
    }
  }
  if (windRisk >= 35) {
    return {
      title: 'Gusty travel window',
      body: 'High-profile vehicles and open roads may feel the wind more than usual.',
      meta: `Gusts ${speed(windRisk)}`,
      tone: 'caution',
    }
  }
  return {
    title: 'Normal commute window',
    body: 'No major weather slowdowns stand out in the next few hours.',
    meta: `Impact: Low`,
    tone: 'calm',
  }
}

export function travelOutlook(bundle: WeatherBundle): Recommendation {
  const nextTwelve = bundle.hourly.slice(0, 12)
  const stormWindow = nextTwelve.find((hour) => isStormCode(hour.condition.code))
  const maxWind = Math.max(...nextTwelve.map((hour) => hour.windGusts))

  if (stormWindow) {
    return {
      title: 'Flight delays possible',
      body: `Storm chances around ${formatTime(stormWindow.time, bundle.timezone, { hour: 'numeric' })} may affect regional departures.`,
      meta: 'Airport impact: Watch',
      tone: 'alert',
    }
  }
  if (maxWind >= 32) {
    return {
      title: 'Check crosswinds',
      body: 'Gusty conditions may ripple into bridges, exposed routes, and airport operations.',
      meta: `Peak gust ${speed(maxWind)}`,
      tone: 'caution',
    }
  }
  return {
    title: 'Travel-friendly pattern',
    body: 'Weather looks manageable for errands, road trips, and regional travel.',
    meta: 'Airport impact: Low',
    tone: 'calm',
  }
}

export function derivedAlert(bundle: WeatherBundle): WeatherAlert | null {
  const { current, hourly } = bundle
  const nextEight = hourly.slice(0, 8)
  const stormHour = nextEight.find((hour) => isStormCode(hour.condition.code))
  const heavyRain = nextEight.find((hour) => hour.precipitationProbability >= 70 && hour.precipitation >= 0.08)
  const strongWind = nextEight.find((hour) => hour.windGusts >= 38)

  if (stormHour) {
    return {
      id: 'derived-storm',
      event: 'Storm Risk',
      headline: `Thunderstorm potential near ${formatTime(stormHour.time, bundle.timezone, { hour: 'numeric' })}`,
      severity: 'Moderate',
      description: 'Model guidance indicates storm conditions in the short-range forecast.',
      source: 'Forecast watch',
    }
  }
  if (heavyRain || current.precipitationProbability >= 75) {
    return {
      id: 'derived-rain',
      event: 'Heavy Rain Watch',
      headline: 'Periods of rain may affect outdoor plans and travel',
      severity: 'Minor',
      description: 'Rain probabilities are elevated in the near-term forecast.',
      source: 'Forecast watch',
    }
  }
  if (strongWind) {
    return {
      id: 'derived-wind',
      event: 'Gusty Wind Watch',
      headline: `Gusts may reach ${speed(strongWind.windGusts)} from the ${windDirection(strongWind.windDirection)}`,
      severity: 'Minor',
      description: 'Secure loose outdoor items and use caution on exposed roads.',
      source: 'Forecast watch',
    }
  }
  return null
}
