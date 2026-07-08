import type { CSSProperties } from 'react'
import type { WeatherBundle } from '../types/weather'

interface WeatherBackdropProps {
  weather?: WeatherBundle
}

export function WeatherBackdrop({ weather }: WeatherBackdropProps) {
  const mood = weather?.current.condition.mood || 'cloudy'
  const isNight = weather ? !weather.current.isDay : true
  const particleCount = mood === 'storm' || mood === 'rain' ? 38 : mood === 'snow' ? 46 : 12

  return (
    <div className={`weather-backdrop weather-backdrop--${mood} ${isNight ? 'is-night' : 'is-day'}`} aria-hidden>
      <div className="weather-backdrop__sky" />
      <div className="weather-backdrop__radial" />
      <div className="weather-backdrop__cloud weather-backdrop__cloud--one" />
      <div className="weather-backdrop__cloud weather-backdrop__cloud--two" />
      {Array.from({ length: particleCount }).map((_, index) => (
        <span
          key={index}
          className="weather-backdrop__particle"
          style={
            {
              '--x': `${(index * 37) % 100}%`,
              '--delay': `${(index % 11) * -0.27}s`,
              '--duration': `${1.3 + (index % 7) * 0.16}s`,
              '--scale': `${0.7 + (index % 5) * 0.16}`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
