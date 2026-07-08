import { ChevronRight } from 'lucide-react'
import type { WeatherBundle } from '../types/weather'
import { percent, precip, speed, temp } from '../utils/format'
import { Panel } from './Panel'
import { WeatherIcon } from './WeatherIcon'

interface DailyForecastProps {
  bundle: WeatherBundle
}

export function DailyForecast({ bundle }: DailyForecastProps) {
  const lows = bundle.daily.map((day) => day.low)
  const highs = bundle.daily.map((day) => day.high)
  const min = Math.min(...lows)
  const max = Math.max(...highs)
  const range = Math.max(max - min, 1)

  return (
    <Panel
      id="forecast"
      title="10-Day Forecast"
      action={
        <button type="button" className="text-action" onClick={() => document.getElementById('forecast')?.scrollIntoView({ behavior: 'smooth' })}>
          Full outlook <ChevronRight size={16} />
        </button>
      }
      className="daily-panel"
    >
      <div className="daily-list">
        {bundle.daily.map((day) => {
          const left = ((day.low - min) / range) * 100
          const width = Math.max(((day.high - day.low) / range) * 100, 14)

          return (
            <article key={day.date} className="daily-row">
              <strong>{day.dayLabel}</strong>
              <WeatherIcon condition={day.condition} size={26} />
              <span className="daily-row__condition">{day.condition.shortLabel}</span>
              <span className="daily-row__rain">{percent(day.precipitationProbability)}</span>
              <span className="daily-row__low">{temp(day.low)}</span>
              <span className="temp-track" aria-hidden>
                <span style={{ left: `${left}%`, width: `${width}%` }} />
              </span>
              <span className="daily-row__high">{temp(day.high)}</span>
              <small>{precip(day.precipitation)} · {speed(day.windSpeed)}</small>
            </article>
          )
        })}
      </div>
    </Panel>
  )
}
