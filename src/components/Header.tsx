import { Crosshair, MapPinned, Menu, Star } from 'lucide-react'
import type { WeatherLocation } from '../types/weather'
import { compactLocation } from '../utils/format'
import { SearchBox } from './SearchBox'

interface HeaderProps {
  location: WeatherLocation
  favoriteCount: number
  isFavorite: boolean
  isLocating: boolean
  onSelectLocation: (location: WeatherLocation) => void
  onUseCurrentLocation: () => void
  onToggleFavorite: () => void
}

const navItems = [
  ['Dashboard', 'dashboard'],
  ['Hourly', 'hourly'],
  ['10-Day', 'forecast'],
  ['Maps', 'radar'],
  ['Alerts', 'alerts'],
  ['Briefing', 'briefing'],
] as const

export function Header({
  location,
  favoriteCount,
  isFavorite,
  isLocating,
  onSelectLocation,
  onUseCurrentLocation,
  onToggleFavorite,
}: HeaderProps) {
  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <header className="app-header">
      <div className="brand" aria-label="NimbusCast home">
        <span className="brand__mark" aria-hidden>
          <span />
        </span>
        <span>NimbusCast</span>
      </div>
      <SearchBox onSelect={onSelectLocation} />
      <button className="header-button" type="button" onClick={onUseCurrentLocation} disabled={isLocating}>
        <Crosshair size={17} />
        <span>{isLocating ? 'Locating...' : 'Current Location'}</span>
      </button>
      <nav className="desktop-nav" aria-label="Weather dashboard sections">
        {navItems.map(([label, id]) => (
          <button key={id} type="button" onClick={() => scrollTo(id)}>
            {label}
          </button>
        ))}
      </nav>
      <button className={`header-button header-button--favorite ${isFavorite ? 'is-active' : ''}`} type="button" onClick={onToggleFavorite}>
        <Star size={17} fill={isFavorite ? 'currentColor' : 'none'} />
        <span>{isFavorite ? 'Saved' : 'Save'}</span>
        <small>{favoriteCount}</small>
      </button>
      <button className="header-button header-button--compact" type="button" onClick={() => scrollTo('radar')}>
        <MapPinned size={17} />
        <span>{compactLocation(location)}</span>
      </button>
      <button className="icon-button mobile-menu" type="button" onClick={() => scrollTo('briefing')} aria-label="Jump to briefing">
        <Menu size={18} />
      </button>
    </header>
  )
}
