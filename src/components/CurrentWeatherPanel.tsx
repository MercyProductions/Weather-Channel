import { motion } from 'framer-motion'
import { CalendarClock, CloudRain, MapPin, Star, ThermometerSun } from 'lucide-react'
import type { WeatherBundle } from '../types/weather'
import { formatLocation, formatLongDate, formatTime, percent, temp } from '../utils/format'
import { WeatherIcon } from './WeatherIcon'

interface CurrentWeatherPanelProps {
  bundle: WeatherBundle
  isFavorite: boolean
  onToggleFavorite: () => void
}

export function CurrentWeatherPanel({ bundle, isFavorite, onToggleFavorite }: CurrentWeatherPanelProps) {
  const { current, location, timezone } = bundle

  return (
    <motion.section
      id="dashboard"
      className="current-panel"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42 }}
    >
      <div className="current-panel__topline">
        <span>
          <MapPin size={16} />
          {formatLocation(location)}
        </span>
        <button type="button" className={`chip-button ${isFavorite ? 'is-active' : ''}`} onClick={onToggleFavorite}>
          <Star size={16} fill={isFavorite ? 'currentColor' : 'none'} />
          {isFavorite ? 'Saved' : 'Save'}
        </button>
      </div>

      <div className="current-panel__body">
        <div>
          <p className="current-panel__date">
            <CalendarClock size={16} />
            {formatLongDate(current.time, timezone)} · {formatTime(current.time, timezone)}
          </p>
          <h1>{location.name}</h1>
          <div className="current-panel__temp">{temp(current.temperature)}F</div>
          <p className="current-panel__feels">
            <ThermometerSun size={18} />
            Feels like {temp(current.feelsLike)}
          </p>
        </div>
        <div className="current-panel__condition">
          <WeatherIcon condition={current.condition} isDay={current.isDay} size={72} />
          <strong>{current.condition.label}</strong>
          <span>
            High {temp(current.high)} · Low {temp(current.low)}
          </span>
        </div>
      </div>

      <div className="current-panel__summary">
        <span>
          <CloudRain size={17} />
          Rain {percent(current.precipitationProbability)}
        </span>
        <span>Humidity {percent(current.humidity)}</span>
        <span>Cloud cover {percent(current.cloudCover)}</span>
      </div>
    </motion.section>
  )
}
