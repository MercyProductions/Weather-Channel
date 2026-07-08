import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import type { WeatherBundle, WeatherLocation } from '../types/weather'
import { compactLocation, percent, temp } from '../utils/format'
import { Panel } from './Panel'
import { WeatherIcon } from './WeatherIcon'

interface ComparePanelProps {
  locations: WeatherLocation[]
  weather: Record<string, WeatherBundle | undefined>
  adding: boolean
  onAddCity: (query: string) => Promise<void>
  onRemoveCity: (locationId: string) => void
  onSelectCity: (location: WeatherLocation) => void
}

export function ComparePanel({ locations, weather, adding, onAddCity, onRemoveCity, onSelectCity }: ComparePanelProps) {
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!query.trim()) return
    setError('')
    try {
      await onAddCity(query)
      setQuery('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add city.')
    }
  }

  return (
    <Panel
      title="Compare Cities"
      className="compare-panel"
      action={
        <form onSubmit={submit} className="mini-form">
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Add city" aria-label="Add city to compare" />
          <button type="submit" disabled={adding} aria-label="Add city">
            <Plus size={16} />
          </button>
        </form>
      }
    >
      {error && <p className="inline-error">{error}</p>}
      <div className="compare-list">
        {locations.map((location) => {
          const bundle = weather[location.id]
          return (
            <article key={location.id} className="compare-card">
              <button className="compare-card__body" type="button" onClick={() => onSelectCity(location)}>
                <span>{compactLocation(location)}</span>
                {bundle ? (
                  <>
                    <strong>{temp(bundle.current.temperature)}F</strong>
                    <WeatherIcon condition={bundle.current.condition} isDay={bundle.current.isDay} size={32} />
                    <small>{bundle.current.condition.shortLabel} · Rain {percent(bundle.current.precipitationProbability)}</small>
                  </>
                ) : (
                  <small>Loading weather...</small>
                )}
              </button>
              <button className="icon-button icon-button--ghost" type="button" onClick={() => onRemoveCity(location.id)} aria-label={`Remove ${location.name}`}>
                <X size={15} />
              </button>
            </article>
          )
        })}
      </div>
    </Panel>
  )
}
