import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Snowflake,
  Sun,
  Wind,
} from 'lucide-react'
import type { WeatherCondition, WeatherMood } from '../types/weather'

interface WeatherIconProps {
  condition?: WeatherCondition
  mood?: WeatherMood
  isDay?: boolean
  size?: number
  className?: string
}

export function WeatherIcon({ condition, mood, isDay = true, size = 32, className = '' }: WeatherIconProps) {
  const activeMood = mood || condition?.mood || 'clear'
  const iconProps = {
    size,
    strokeWidth: 1.8,
    className: `weather-icon weather-icon--${activeMood} ${className}`,
    'aria-hidden': true,
  }

  if (activeMood === 'storm') return <CloudLightning {...iconProps} />
  if (activeMood === 'rain') {
    return condition?.label.toLowerCase().includes('drizzle') ? <CloudDrizzle {...iconProps} /> : <CloudRain {...iconProps} />
  }
  if (activeMood === 'snow') return condition?.label.toLowerCase().includes('snow') ? <CloudSnow {...iconProps} /> : <Snowflake {...iconProps} />
  if (activeMood === 'fog') return <CloudFog {...iconProps} />
  if (activeMood === 'wind') return <Wind {...iconProps} />
  if (activeMood === 'partly-cloudy') return isDay ? <CloudSun {...iconProps} /> : <CloudMoon {...iconProps} />
  if (activeMood === 'cloudy') return <Cloud {...iconProps} />
  return isDay ? <Sun {...iconProps} /> : <Moon {...iconProps} />
}
