import { motion } from 'framer-motion'
import type { WeatherBundle } from '../types/weather'
import { percent, speed, temp } from '../utils/format'
import { Panel } from './Panel'
import { WeatherIcon } from './WeatherIcon'

interface ForecastStripProps {
  bundle: WeatherBundle
}

export function ForecastStrip({ bundle }: ForecastStripProps) {
  const hours = bundle.hourly.slice(0, 14)

  return (
    <Panel
      id="hourly"
      title="Hourly Forecast"
      action={<span className="panel-note">Next 14 hours</span>}
      className="hourly-panel"
    >
      <div className="hourly-strip" role="list">
        {hours.map((hour, index) => (
          <motion.article
            role="listitem"
            className="hour-card"
            key={hour.time}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: index * 0.025 }}
          >
            <span>{index === 0 ? 'Now' : hour.hourLabel}</span>
            <WeatherIcon condition={hour.condition} isDay={hour.isDay} size={30} />
            <strong>{temp(hour.temperature)}</strong>
            <small className="rain-dot">{percent(hour.precipitationProbability)}</small>
            <small>{speed(hour.windSpeed)}</small>
          </motion.article>
        ))}
      </div>
    </Panel>
  )
}
