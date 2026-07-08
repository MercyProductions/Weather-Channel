import { AlertTriangle, ChevronRight, ShieldCheck } from 'lucide-react'
import type { WeatherAlert, WeatherBundle } from '../types/weather'
import { formatTime } from '../utils/format'
import { derivedAlert } from '../utils/recommendations'

interface AlertBannerProps {
  bundle: WeatherBundle
}

export function AlertBanner({ bundle }: AlertBannerProps) {
  const official = bundle.alerts[0]
  const watch = derivedAlert(bundle)
  const alert = official || watch

  if (!alert) {
    return (
      <section id="alerts" className="alert-banner alert-banner--clear">
        <ShieldCheck size={20} />
        <div>
          <strong>No active severe alerts</strong>
          <span>Current guidance shows no official NWS alert for this location.</span>
        </div>
      </section>
    )
  }

  const expires = alert.expires ? formatTime(alert.expires, bundle.timezone, { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : ''
  const sourceLabel = alert.source === 'National Weather Service' ? 'Official alert' : 'Forecast watch'

  return (
    <section id="alerts" className={`alert-banner alert-banner--${severityTone(alert)}`}>
      <AlertTriangle size={21} />
      <div>
        <strong>{alert.event}</strong>
        <span>{alert.headline}</span>
      </div>
      <small>
        {sourceLabel}
        {expires ? ` · Until ${expires}` : ''}
      </small>
      <ChevronRight size={18} aria-hidden />
    </section>
  )
}

function severityTone(alert: WeatherAlert): 'minor' | 'moderate' | 'severe' {
  const severity = alert.severity.toLowerCase()
  if (severity.includes('extreme') || severity.includes('severe')) return 'severe'
  if (severity.includes('moderate')) return 'moderate'
  return 'minor'
}
