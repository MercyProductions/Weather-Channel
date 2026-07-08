import { Edit3, Star, X } from 'lucide-react'
import type { WeatherBundle, WeatherLocation } from '../types/weather'
import { compactLocation, temp } from '../utils/format'
import { Panel } from './Panel'
import { WeatherIcon } from './WeatherIcon'

interface FavoritesPanelProps {
  favorites: WeatherLocation[]
  weather: Record<string, WeatherBundle | undefined>
  activeId: string
  onSelect: (location: WeatherLocation) => void
  onRemove: (locationId: string) => void
}

export function FavoritesPanel({ favorites, weather, activeId, onSelect, onRemove }: FavoritesPanelProps) {
  return (
    <Panel
      title="Your Favorites"
      className="favorites-panel"
      action={
        <span className="panel-note">
          <Edit3 size={14} /> {favorites.length}/12
        </span>
      }
    >
      <div className="favorite-list">
        {favorites.length === 0 && <p className="empty-copy">Save locations from the current conditions panel to build your personal weather list.</p>}
        {favorites.map((favorite) => {
          const bundle = weather[favorite.id]
          return (
            <article key={favorite.id} className={`favorite-row ${activeId === favorite.id ? 'is-active' : ''}`}>
              <button type="button" onClick={() => onSelect(favorite)}>
                <Star size={15} fill="currentColor" />
                <span>{compactLocation(favorite)}</span>
                {bundle ? (
                  <>
                    <WeatherIcon condition={bundle.current.condition} isDay={bundle.current.isDay} size={24} />
                    <strong>{temp(bundle.current.temperature)}F</strong>
                    <small>{bundle.current.condition.shortLabel}</small>
                  </>
                ) : (
                  <small>Syncing...</small>
                )}
              </button>
              <button type="button" className="icon-button icon-button--ghost" onClick={() => onRemove(favorite.id)} aria-label={`Remove ${favorite.name}`}>
                <X size={14} />
              </button>
            </article>
          )
        })}
      </div>
    </Panel>
  )
}
