import { Camera, ExternalLink, Gauge, Plane, RefreshCw, Route, Waves } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { AviationReport, WaterGauge, WeatherBundle } from '../types/weather'
import { formatTime, speed, windDirection } from '../utils/format'
import { Panel } from './Panel'

interface FieldOperationsPanelProps {
  bundle: WeatherBundle
}

export function FieldOperationsPanel({ bundle }: FieldOperationsPanelProps) {
  const intel = bundle.fieldIntelligence
  const [selectedCameraId, setSelectedCameraId] = useState<string | undefined>()
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})
  const selectedCamera = useMemo(() => {
    if (!intel?.cameras.length) return undefined
    return intel.cameras.find((camera) => camera.id === selectedCameraId) || intel.cameras[0]
  }, [intel?.cameras, selectedCameraId])
  const selectedCameraFailed = selectedCamera ? failedImages[selectedCamera.id] : false

  if (!intel) {
    return (
      <Panel title="Field Operations" className="field-ops-panel">
        <div className="field-empty">
          <Camera size={24} />
          <p>Field camera, aviation, and water-gauge feeds are loading when available for this region.</p>
        </div>
      </Panel>
    )
  }

  return (
    <Panel
      title="Field Operations"
      className="field-ops-panel"
      action={
        <span className="panel-note">
          <RefreshCw size={14} /> {formatTime(intel.updatedAt, bundle.timezone)}
        </span>
      }
    >
      <div className={`road-impact road-impact--${intel.roadImpact.level}`}>
        <Route size={18} />
        <div>
          <strong>{intel.roadImpact.label}</strong>
          <span>{intel.roadImpact.detail}</span>
        </div>
      </div>

      <div className="camera-deck">
        <div className="camera-view">
          {selectedCamera && !selectedCameraFailed ? (
            <>
              <img
                key={selectedCamera.id}
                src={selectedCamera.imageUrl}
                alt={`${selectedCamera.name} traffic camera`}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setFailedImages((current) => ({ ...current, [selectedCamera.id]: true }))}
              />
              <div className="camera-view__hud">
                <span>
                  <Camera size={13} /> {selectedCamera.source}
                </span>
                <span>{selectedCamera.ageMinutes ?? '?'} min old</span>
              </div>
            </>
          ) : selectedCamera ? (
            <div className="camera-placeholder">
              <Camera size={28} />
              <strong>Snapshot blocked or stale</strong>
              <span>{selectedCamera.name} is listed by the public camera feed, but this browser could not load the current image.</span>
            </div>
          ) : (
            <div className="camera-placeholder">
              <Camera size={28} />
              <strong>No public field camera feed near this location</strong>
              <span>DOT and city camera coverage is regional. Chicago uses Illinois Gateway snapshots.</span>
            </div>
          )}
        </div>

        {intel.cameras.length > 0 && (
          <div className="camera-strip" aria-label="Nearby traffic cameras">
            {intel.cameras.slice(0, 6).map((camera) => (
              <button
                key={camera.id}
                type="button"
                className={selectedCamera?.id === camera.id ? 'is-active' : ''}
                onClick={() => setSelectedCameraId(camera.id)}
              >
                <span>{camera.name}</span>
                <small>
                  {camera.direction && camera.direction !== 'NONE' ? `${camera.direction} · ` : ''}
                  {camera.distanceMiles.toFixed(1)} mi
                </small>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="ops-grid">
        <article>
          <Plane size={18} />
          <strong>{intel.aviation ? aviationTitle(intel.aviation) : 'Aviation feed unavailable'}</strong>
          <span>
            {intel.aviation
              ? aviationSummary(intel.aviation)
              : 'No nearby cataloged METAR station in range.'}
          </span>
        </article>
        <article>
          <Waves size={18} />
          <strong>{intel.waterGauges[0] ? intel.waterGauges[0].name : 'Hydrology feed unavailable'}</strong>
          <span>{waterGaugeSummary(intel.waterGauges[0])}</span>
        </article>
      </div>

      {intel.aviation?.rawMetar && (
        <div className="raw-report">
          <Gauge size={14} />
          <span>{intel.aviation.rawMetar}</span>
        </div>
      )}

      {selectedCamera?.pageUrl && (
        <a className="field-source-link" href={selectedCamera.pageUrl} target="_blank" rel="noreferrer">
          Open source camera page <ExternalLink size={14} />
        </a>
      )}
    </Panel>
  )
}

function aviationTitle(report: AviationReport): string {
  return report.flightCategory ? `${report.stationId} ${report.flightCategory}` : `Nearest station ${report.stationId}`
}

function aviationSummary(report: AviationReport): string {
  if (!report.rawMetar && !report.rawTaf) {
    return `${Math.round(report.distanceMiles)} mi away · live METAR/TAF unavailable`
  }
  const visibility = report.visibility ? `${report.visibility} mi vis` : 'visibility n/a'
  const wind =
    report.windSpeedKt !== undefined
      ? `${speed(report.windSpeedKt * 1.15078)} ${windDirection(report.windDirection)}`
      : 'wind n/a'
  return `${Math.round(report.distanceMiles)} mi · ${visibility} · ${wind}`
}

function waterGaugeSummary(gauge: WaterGauge | undefined): string {
  if (!gauge) return 'No nearby USGS gauge returned current stage or flow.'
  const stage = gauge.stageFeet !== undefined ? `${gauge.stageFeet.toFixed(2)} ft` : 'stage n/a'
  const flow = gauge.dischargeCfs !== undefined ? `${Math.round(gauge.dischargeCfs)} cfs` : 'flow n/a'
  return `${stage} · ${flow} · ${gauge.distanceMiles?.toFixed(1) || '?'} mi`
}
