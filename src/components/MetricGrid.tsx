import { Droplets, Eye, Gauge, SunMedium, Sunrise, Sunset, Thermometer, Waves, Wind } from 'lucide-react'
import type { CSSProperties } from 'react'
import type { WeatherBundle } from '../types/weather'
import { formatTime, miles, percent, pressure, speed, temp, windDirection } from '../utils/format'
import { pressureTrend, uvCategory } from '../utils/weather'

interface MetricGridProps {
  bundle: WeatherBundle
}

export function MetricGrid({ bundle }: MetricGridProps) {
  const { current, airQuality, hourly, timezone } = bundle
  const trend = pressureTrend(hourly.slice(0, 5).map((hour) => hour.pressure))
  const metrics = [
    {
      label: 'Air Quality',
      value: airQuality ? String(airQuality.usAqi) : 'N/A',
      detail: airQuality ? `${airQuality.category} · PM2.5 ${airQuality.pm25}` : 'AQI unavailable',
      icon: <Waves />,
      accent: airQuality?.color || '#38bdf8',
    },
    {
      label: 'UV Index',
      value: String(current.uvIndex),
      detail: uvCategory(current.uvIndex),
      icon: <SunMedium />,
      accent: '#facc15',
    },
    {
      label: 'Humidity',
      value: percent(current.humidity),
      detail: `Dew point ${temp(current.dewPoint)}`,
      icon: <Droplets />,
      accent: '#38bdf8',
    },
    {
      label: 'Wind',
      value: speed(current.windSpeed),
      detail: `${windDirection(current.windDirection)} · Gusts ${speed(current.windGusts)}`,
      icon: <Wind />,
      accent: '#67e8f9',
    },
    {
      label: 'Pressure',
      value: pressure(current.pressure),
      detail: trend,
      icon: <Gauge />,
      accent: '#a7f3d0',
    },
    {
      label: 'Visibility',
      value: miles(current.visibility),
      detail: current.visibility >= 6 ? 'Good' : 'Reduced',
      icon: <Eye />,
      accent: '#60a5fa',
    },
    {
      label: 'Feels Like',
      value: `${temp(current.feelsLike)}F`,
      detail: `Actual ${temp(current.temperature)}`,
      icon: <Thermometer />,
      accent: '#fb7185',
    },
    {
      label: 'Sunrise',
      value: formatTime(current.sunrise, timezone),
      detail: `Sunset ${formatTime(current.sunset, timezone)}`,
      icon: <Sunrise />,
      accent: '#fbbf24',
    },
    {
      label: 'Sunset',
      value: formatTime(current.sunset, timezone),
      detail: current.isDay ? 'Daylight active' : 'Night mode',
      icon: <Sunset />,
      accent: '#fb923c',
    },
  ]

  return (
    <div className="metric-grid">
      {metrics.map((metric) => (
        <article key={metric.label} className="metric-card" style={{ '--metric-accent': metric.accent } as CSSProperties}>
          <div className="metric-card__icon">{metric.icon}</div>
          <span>{metric.label}</span>
          <strong>{metric.value}</strong>
          <small>{metric.detail}</small>
        </article>
      ))}
    </div>
  )
}
