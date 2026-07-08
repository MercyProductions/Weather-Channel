import { Activity, AlertTriangle, Crosshair, RadioTower, ShieldAlert, Tornado } from 'lucide-react'
import type { CSSProperties } from 'react'
import type { ThreatKind, ThreatLevel, WeatherBundle } from '../types/weather'
import { formatTime } from '../utils/format'
import { Panel } from './Panel'

interface StormCommandPanelProps {
  bundle: WeatherBundle
}

const threatLabels: Array<{ kind: ThreatKind; label: string }> = [
  { kind: 'tornado', label: 'Tornado' },
  { kind: 'severe-thunderstorm', label: 'Severe T-Storm' },
  { kind: 'hurricane', label: 'Tropical' },
  { kind: 'flash-flood', label: 'Flash Flood' },
]

export function StormCommandPanel({ bundle }: StormCommandPanelProps) {
  const intelligence = bundle.stormIntelligence

  if (!intelligence) {
    return (
      <Panel title="Storm Command" className="storm-command-panel">
        <div className="storm-command-empty">
          <RadioTower size={28} />
          <div>
            <strong>Threat feeds warming up</strong>
            <p>Official alert, SPC outlook, NHC tropical, and model guidance channels will appear here when available.</p>
          </div>
        </div>
      </Panel>
    )
  }

  const visibleThreats = intelligence.primaryThreats.slice(0, 4)

  return (
    <Panel
      title="Storm Command"
      className={`storm-command-panel storm-command-panel--${intelligence.status}`}
      action={
        <span className="panel-note">
          <Activity size={14} /> {formatTime(intelligence.updatedAt, bundle.timezone)}
        </span>
      }
    >
      <div className="storm-score">
        <div className="storm-score__dial" style={{ '--score': `${intelligence.riskScore}%` } as CSSProperties}>
          <span>{intelligence.riskScore}</span>
          <small>Risk</small>
        </div>
        <div className="storm-score__copy">
          <strong>{levelLabel(intelligence.status)}</strong>
          <p>{intelligence.headline}</p>
          <small>{intelligence.nextWatchWindow}</small>
        </div>
      </div>

      <div className="threat-matrix">
        {threatLabels.map((threat) => {
          const signal = intelligence.primaryThreats.find((item) => item.kind === threat.kind)
          const level = signal?.level || 'quiet'
          return (
            <article key={threat.kind} className={`threat-tile threat-tile--${level}`}>
              <span>{threatIcon(threat.kind)}</span>
              <strong>{threat.label}</strong>
              <small>{signal ? levelLabel(level) : 'No direct signal'}</small>
            </article>
          )
        })}
      </div>

      <div className="storm-feed">
        {visibleThreats.length ? (
          visibleThreats.map((threat) => (
            <article key={threat.id} className={`storm-feed-item storm-feed-item--${threat.level}`}>
              <span style={{ '--threat-color': threat.color } as CSSProperties} />
              <div>
                <strong>{threat.label}</strong>
                <p>{threat.summary}</p>
                <small>
                  {threat.source} · {threat.leadTime}
                  {threat.probability ? ` · ${threat.probability}` : ''}
                </small>
              </div>
            </article>
          ))
        ) : (
          <article className="storm-feed-item storm-feed-item--quiet">
            <span />
            <div>
              <strong>No active severe signal</strong>
              <p>{intelligence.radarSummary}</p>
              <small>Monitoring forecast guidance and official products</small>
            </div>
          </article>
        )}
      </div>

      <div className="spc-timeline">
        <div className="spc-timeline__header">
          <ShieldAlert size={15} />
          <span>SPC Outlook Intersections</span>
        </div>
        <div className="spc-chip-row">
          {intelligence.spcOutlooks.length ? (
            intelligence.spcOutlooks.slice(0, 8).map((outlook) => (
              <span key={outlook.id} className="spc-chip" style={{ '--spc-color': outlook.color } as CSSProperties}>
                D{outlook.day} {outlook.label}
              </span>
            ))
          ) : (
            <span className="spc-chip spc-chip--quiet">No SPC polygon intersecting this point</span>
          )}
        </div>
      </div>

      <div className="tropical-watch">
        <div className="spc-timeline__header">
          <Crosshair size={15} />
          <span>NHC Tropical Watch</span>
        </div>
        {intelligence.tropicalCyclones.length ? (
          intelligence.tropicalCyclones.slice(0, 2).map((cyclone) => (
            <p key={cyclone.id}>
              <strong>{cyclone.name || cyclone.title}</strong>
              {cyclone.distanceMiles ? ` · ${Math.round(cyclone.distanceMiles)} mi away` : ''}
              {cyclone.headline ? ` · ${cyclone.headline}` : ''}
            </p>
          ))
        ) : (
          <p>No active Atlantic or Eastern Pacific tropical cyclone feed item.</p>
        )}
      </div>

      <div className="storm-disclaimer">
        <AlertTriangle size={14} />
        <span>{intelligence.limitations[0]}</span>
      </div>
    </Panel>
  )
}

function levelLabel(level: ThreatLevel): string {
  const labels: Record<ThreatLevel, string> = {
    quiet: 'Quiet',
    guarded: 'Guarded',
    elevated: 'Elevated',
    significant: 'Significant',
    critical: 'Critical',
  }
  return labels[level]
}

function threatIcon(kind: ThreatKind) {
  if (kind === 'tornado') return <Tornado size={19} />
  if (kind === 'hurricane') return <RadioTower size={19} />
  if (kind === 'flash-flood') return <Crosshair size={19} />
  return <ShieldAlert size={19} />
}
