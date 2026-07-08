import { AnimatePresence, motion } from 'framer-motion'
import { MapPin, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { searchLocations } from '../services/weatherApi'
import type { SearchResult, WeatherLocation } from '../types/weather'
import { compactLocation } from '../utils/format'

interface SearchBoxProps {
  onSelect: (location: WeatherLocation) => void
  placeholder?: string
  className?: string
}

export function SearchBox({ onSelect, placeholder = 'Search city or airport', className = '' }: SearchBoxProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setResults([])
      setError('')
      setLoading(false)
      return
    }

    let active = true
    const timeout = window.setTimeout(async () => {
      setLoading(true)
      setError('')
      try {
        const nextResults = await searchLocations(trimmed)
        if (!active) return
        setResults(nextResults)
        setOpen(true)
        setError(nextResults.length ? '' : 'No matching locations found.')
      } catch {
        if (active) setError('Search is temporarily unavailable.')
      } finally {
        if (active) setLoading(false)
      }
    }, 240)

    return () => {
      active = false
      window.clearTimeout(timeout)
    }
  }, [query])

  const status = useMemo(() => {
    if (loading) return 'Searching...'
    if (error) return error
    if (results.length) return `${results.length} location${results.length === 1 ? '' : 's'} found`
    return ''
  }, [error, loading, results.length])

  function choose(location: WeatherLocation) {
    onSelect(location)
    setQuery('')
    setResults([])
    setOpen(false)
    inputRef.current?.blur()
  }

  function submit() {
    if (results[0]) choose(results[0])
    else if (query.trim()) setOpen(true)
  }

  return (
    <div className={`search-box ${className}`}>
      <Search size={18} aria-hidden />
      <input
        ref={inputRef}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') submit()
          if (event.key === 'Escape') setOpen(false)
        }}
        placeholder={placeholder}
        aria-label="Search for a city or location"
      />
      {query && (
        <button className="icon-button icon-button--ghost" type="button" onClick={() => setQuery('')} aria-label="Clear search">
          <X size={16} />
        </button>
      )}
      <AnimatePresence>
        {open && query.trim().length >= 2 && (
          <motion.div
            className="search-menu"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <div className="search-menu__status">{status}</div>
            {results.map((result) => (
              <button key={`${result.id}-${result.name}`} type="button" className="search-result" onMouseDown={() => choose(result)}>
                <MapPin size={16} />
                <span>
                  <strong>{result.name}</strong>
                  <small>{compactLocation(result)}</small>
                </span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
