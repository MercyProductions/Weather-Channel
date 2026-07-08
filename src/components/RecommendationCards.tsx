import { Car, CloudSun, Shirt, Plane } from 'lucide-react'
import type { WeatherBundle } from '../types/weather'
import { commuteOutlook, travelOutlook, whatToWear } from '../utils/recommendations'

interface RecommendationCardsProps {
  bundle: WeatherBundle
}

export function RecommendationCards({ bundle }: RecommendationCardsProps) {
  const cards = [
    { icon: <Shirt />, ...whatToWear(bundle) },
    { icon: <Car />, ...commuteOutlook(bundle) },
    { icon: <Plane />, ...travelOutlook(bundle) },
    {
      icon: <CloudSun />,
      title: 'Outdoor Window',
      body: bestOutdoorWindow(bundle),
      meta: 'Updated from hourly forecast',
      tone: 'calm' as const,
    },
  ]

  return (
    <section className="recommendation-grid" aria-label="Weather recommendations">
      {cards.map((card) => (
        <article key={card.title} className={`recommendation-card recommendation-card--${card.tone}`}>
          <div className="recommendation-card__icon">{card.icon}</div>
          <div>
            <h2>{card.title}</h2>
            <p>{card.body}</p>
            <small>{card.meta}</small>
          </div>
        </article>
      ))}
    </section>
  )
}

function bestOutdoorWindow(bundle: WeatherBundle): string {
  const daylight = bundle.hourly
    .slice(0, 18)
    .filter((hour) => hour.isDay && hour.precipitationProbability < 35 && hour.windGusts < 28)

  if (!daylight.length) return 'Outdoor plans look weather-sensitive; check the radar before heading out.'

  const best = daylight.reduce((candidate, hour) => {
    const candidateScore = Math.abs(candidate.temperature - 72) + candidate.precipitationProbability / 5 + candidate.windSpeed / 2
    const hourScore = Math.abs(hour.temperature - 72) + hour.precipitationProbability / 5 + hour.windSpeed / 2
    return hourScore < candidateScore ? hour : candidate
  }, daylight[0])

  return `${best.hourLabel} looks like the most comfortable near-term window, around ${Math.round(best.temperature)} degrees with ${Math.round(best.precipitationProbability)}% rain odds.`
}
