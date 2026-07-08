import { AnimatePresence, motion } from 'framer-motion'
import { Database, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'
import { AlertBanner } from './components/AlertBanner'
import { BriefingPanel } from './components/BriefingPanel'
import { ComparePanel } from './components/ComparePanel'
import { CurrentWeatherPanel } from './components/CurrentWeatherPanel'
import { DailyForecast } from './components/DailyForecast'
import { ErrorState } from './components/ErrorState'
import { FieldOperationsPanel } from './components/FieldOperationsPanel'
import { FavoritesPanel } from './components/FavoritesPanel'
import { ForecastStrip } from './components/ForecastStrip'
import { Header } from './components/Header'
import { LoadingState } from './components/LoadingState'
import { MetricGrid } from './components/MetricGrid'
import { RadarMap } from './components/RadarMap'
import { RecommendationCards } from './components/RecommendationCards'
import { StormCommandPanel } from './components/StormCommandPanel'
import { WeatherBackdrop } from './components/WeatherBackdrop'
import { WeatherTrends } from './components/WeatherTrends'
import { DEFAULT_LOCATION } from './data/defaultLocations'
import {
  getCachedWeather,
  getCompareLocations,
  getFavorites,
  getLastLocation,
  setCachedWeather,
  setCompareLocations,
  setFavorites,
  setLastLocation,
} from './services/cache'
import { fetchWeatherBundle, searchLocations } from './services/weatherApi'
import type { WeatherBundle, WeatherLocation } from './types/weather'
import { compactLocation, locationId } from './utils/format'

type Status = 'loading' | 'ready' | 'error'

function App() {
  const [location, setLocation] = useState<WeatherLocation>(() => getLastLocation() || DEFAULT_LOCATION)
  const [weather, setWeather] = useState<WeatherBundle | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [favorites, setFavoriteState] = useState<WeatherLocation[]>(getFavorites)
  const [compareLocations, setCompareState] = useState<WeatherLocation[]>(getCompareLocations)
  const [secondaryWeather, setSecondaryWeather] = useState<Record<string, WeatherBundle | undefined>>({})
  const [isLocating, setIsLocating] = useState(false)
  const [addingCompare, setAddingCompare] = useState(false)

  const loadWeather = useCallback(async (nextLocation: WeatherLocation) => {
    setLocation(nextLocation)
    setLastLocation(nextLocation)
    setNotice('')

    const cached = getCachedWeather(nextLocation.id)
    if (cached) {
      setWeather(cached.bundle)
      setStatus('ready')
      if (!cached.fresh) setNotice('Showing cached data while the latest forecast refreshes.')
    } else {
      setStatus('loading')
    }

    try {
      const bundle = await fetchWeatherBundle(nextLocation)
      setCachedWeather(nextLocation.id, bundle)
      setWeather(bundle)
      setSecondaryWeather((current) => ({ ...current, [bundle.location.id]: bundle }))
      setStatus('ready')
      setNotice('')
    } catch (error) {
      if (cached) {
        setWeather(cached.bundle)
        setStatus('ready')
        setNotice('Offline mode: showing the most recent cached forecast.')
        return
      }

      setStatus('error')
      setMessage(error instanceof Error ? error.message : 'Weather data is unavailable for this location.')
    }
  }, [])

  const loadSecondaryWeather = useCallback(async (nextLocation: WeatherLocation) => {
    const cached = getCachedWeather(nextLocation.id)
    if (cached) {
      setSecondaryWeather((current) => ({ ...current, [nextLocation.id]: cached.bundle }))
    }

    try {
      const bundle = await fetchWeatherBundle(nextLocation)
      setCachedWeather(nextLocation.id, bundle)
      setSecondaryWeather((current) => ({ ...current, [nextLocation.id]: bundle }))
    } catch {
      // Secondary panels degrade quietly; the main dashboard keeps priority.
    }
  }, [])

  useEffect(() => {
    loadWeather(location)
    // Run once for the saved startup location.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!weather) return
    setSecondaryWeather((current) => ({ ...current, [weather.location.id]: weather }))
  }, [weather])

  useEffect(() => {
    const unique = [...favorites, ...compareLocations].filter((candidate, index, all) => {
      return all.findIndex((item) => item.id === candidate.id) === index
    })

    unique.forEach((candidate) => {
      if (!secondaryWeather[candidate.id]) loadSecondaryWeather(candidate)
    })
  }, [compareLocations, favorites, loadSecondaryWeather, secondaryWeather])

  const isFavorite = useMemo(() => favorites.some((favorite) => favorite.id === location.id), [favorites, location.id])

  function persistFavorites(nextFavorites: WeatherLocation[]) {
    setFavoriteState(nextFavorites)
    setFavorites(nextFavorites)
  }

  function persistCompare(nextLocations: WeatherLocation[]) {
    setCompareState(nextLocations)
    setCompareLocations(nextLocations)
  }

  function toggleFavorite() {
    if (!weather) return
    if (isFavorite) {
      persistFavorites(favorites.filter((favorite) => favorite.id !== weather.location.id))
      return
    }
    persistFavorites([weather.location, ...favorites].filter((favorite, index, all) => all.findIndex((item) => item.id === favorite.id) === index))
  }

  async function addCompareCity(query: string) {
    setAddingCompare(true)
    try {
      const [result] = await searchLocations(query)
      if (!result) throw new Error('No matching city found.')
      if (compareLocations.some((candidate) => candidate.id === result.id)) throw new Error('That city is already in compare.')
      const nextLocations = [result, ...compareLocations].slice(0, 6)
      persistCompare(nextLocations)
      loadSecondaryWeather(result)
    } finally {
      setAddingCompare(false)
    }
  }

  function removeCompareCity(id: string) {
    persistCompare(compareLocations.filter((candidate) => candidate.id !== id))
  }

  function removeFavorite(id: string) {
    persistFavorites(favorites.filter((favorite) => favorite.id !== id))
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setNotice('Geolocation is not supported in this browser.')
      return
    }

    setIsLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const detected: WeatherLocation = {
          id: locationId(position.coords.latitude, position.coords.longitude),
          name: 'Current Location',
          admin1: 'Detected',
          country: 'Local device',
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          source: 'detected',
        }
        setIsLocating(false)
        loadWeather(detected)
      },
      () => {
        setIsLocating(false)
        setNotice('Location permission was not granted. Search still works for any city.')
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 1000 * 60 * 20 },
    )
  }

  if (status === 'loading' && !weather) return <LoadingState />
  if (status === 'error' && !weather) return <ErrorState message={message} onRetry={() => loadWeather(location)} />
  if (!weather) return <LoadingState />

  const appClass = `app-shell app-shell--${weather.current.condition.mood} ${weather.current.isDay ? 'is-day' : 'is-night'}`

  return (
    <div className={appClass}>
      <WeatherBackdrop weather={weather} />
      <Header
        location={weather.location}
        favoriteCount={favorites.length}
        isFavorite={isFavorite}
        isLocating={isLocating}
        onSelectLocation={loadWeather}
        onUseCurrentLocation={useCurrentLocation}
        onToggleFavorite={toggleFavorite}
      />
      <main className="app-main">
        <AnimatePresence>
          {notice && (
            <motion.div
              className="notice-bar"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              <Database size={16} />
              <span>{notice}</span>
              <button type="button" onClick={() => loadWeather(location)}>
                <RefreshCw size={15} />
                Refresh
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AlertBanner bundle={weather} />

        <div className="dashboard-grid">
          <div className="left-stack">
            <CurrentWeatherPanel bundle={weather} isFavorite={isFavorite} onToggleFavorite={toggleFavorite} />
            <MetricGrid bundle={weather} />
          </div>

          <div className="center-stack">
            <ForecastStrip bundle={weather} />
            <DailyForecast bundle={weather} />
            <WeatherTrends bundle={weather} />
          </div>

          <aside className="right-stack" aria-label="Radar, compare, and favorites">
            <RadarMap bundle={weather} />
            <StormCommandPanel bundle={weather} />
            <FieldOperationsPanel bundle={weather} />
            <ComparePanel
              locations={compareLocations}
              weather={secondaryWeather}
              adding={addingCompare}
              onAddCity={addCompareCity}
              onRemoveCity={removeCompareCity}
              onSelectCity={loadWeather}
            />
            <FavoritesPanel
              favorites={favorites}
              weather={secondaryWeather}
              activeId={weather.location.id}
              onSelect={loadWeather}
              onRemove={removeFavorite}
            />
          </aside>
        </div>

        <RecommendationCards bundle={weather} />
        <BriefingPanel bundle={weather} />
      </main>
      <footer className="app-footer">
        <span>NimbusCast</span>
        <span>Open-Meteo · NWS · SPC · NHC · RainViewer · Aviation Weather · USGS · Illinois Gateway</span>
        <span>{compactLocation(weather.location)}</span>
      </footer>
    </div>
  )
}

export default App
