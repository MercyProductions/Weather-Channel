import { Bot, ChevronRight, Newspaper, Sparkles } from 'lucide-react'
import type { WeatherBundle } from '../types/weather'
import { dailySummary, weatherBriefing } from '../utils/recommendations'
import { Panel } from './Panel'

interface BriefingPanelProps {
  bundle: WeatherBundle
}

export function BriefingPanel({ bundle }: BriefingPanelProps) {
  return (
    <div id="briefing" className="briefing-grid">
      <Panel
        title="AI Daily Outlook"
        className="outlook-panel"
        action={
          <span className="panel-note">
            <Sparkles size={14} /> Plain English
          </span>
        }
      >
        <div className="outlook-body">
          <div className="orbital-icon">
            <Bot size={30} />
          </div>
          <p>{dailySummary(bundle)}</p>
        </div>
      </Panel>

      <Panel
        title="Weather Briefing"
        className="news-panel"
        action={
          <button className="text-action" type="button" onClick={() => document.getElementById('forecast')?.scrollIntoView({ behavior: 'smooth' })}>
            Read forecast <ChevronRight size={16} />
          </button>
        }
      >
        <div className="news-body">
          <Newspaper size={28} />
          <p>{weatherBriefing(bundle)}</p>
        </div>
      </Panel>
    </div>
  )
}
