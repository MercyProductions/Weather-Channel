import { BarChart3, ChevronDown } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ChartMetric, WeatherBundle } from '../types/weather'
import { Panel } from './Panel'

interface WeatherTrendsProps {
  bundle: WeatherBundle
}

const metrics: Array<{ key: ChartMetric; label: string; unit: string; color: string }> = [
  { key: 'temperature', label: 'Temperature', unit: '°F', color: '#38bdf8' },
  { key: 'precipitation', label: 'Precipitation', unit: '%', color: '#60a5fa' },
  { key: 'humidity', label: 'Humidity', unit: '%', color: '#2dd4bf' },
  { key: 'wind', label: 'Wind', unit: 'mph', color: '#fbbf24' },
]

export function WeatherTrends({ bundle }: WeatherTrendsProps) {
  const [metric, setMetric] = useState<ChartMetric>('temperature')
  const config = metrics.find((item) => item.key === metric) || metrics[0]
  const data = useMemo(
    () =>
      bundle.hourly.slice(0, 48).map((hour) => ({
        time: hour.hourLabel,
        fullTime: hour.time,
        temperature: hour.temperature,
        precipitation: hour.precipitationProbability,
        humidity: hour.humidity,
        wind: hour.windSpeed,
      })),
    [bundle.hourly],
  )

  const Chart = metric === 'precipitation' ? BarChart : AreaChart

  return (
    <Panel
      title="Weather Trends"
      className="trends-panel"
      action={
        <div className="trend-range">
          <BarChart3 size={16} />
          Next 48 Hours
          <ChevronDown size={15} />
        </div>
      }
    >
      <div className="segmented-control" role="tablist" aria-label="Trend metric">
        {metrics.map((item) => (
          <button
            key={item.key}
            type="button"
            className={metric === item.key ? 'is-active' : ''}
            onClick={() => setMetric(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="chart-wrap">
        <ResponsiveContainer width="100%" height={285}>
          <Chart data={data} margin={{ top: 18, right: 18, bottom: 0, left: -18 }}>
            <defs>
              <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={config.color} stopOpacity={0.5} />
                <stop offset="100%" stopColor={config.color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(148, 163, 184, 0.13)" vertical={false} />
            <XAxis
              dataKey="time"
              minTickGap={28}
              tick={{ fill: 'rgba(226, 242, 255, 0.66)', fontSize: 12 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              tickFormatter={(value) => `${value}${config.unit}`}
              tick={{ fill: 'rgba(226, 242, 255, 0.66)', fontSize: 12 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              cursor={{ stroke: config.color, strokeDasharray: '4 4' }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null
                return (
                  <div className="chart-tooltip">
                    <strong>{label}</strong>
                    <span>
                      {config.label}: {payload[0].value}
                      {config.unit}
                    </span>
                  </div>
                )
              }}
            />
            {metric === 'precipitation' ? (
              <Bar dataKey={metric} fill={config.color} radius={[5, 5, 0, 0]} />
            ) : (
              <Area
                type="monotone"
                dataKey={metric}
                stroke={config.color}
                strokeWidth={3}
                fill="url(#trendFill)"
                dot={{ fill: config.color, r: 2 }}
                activeDot={{ r: 6, stroke: '#e0f2fe', strokeWidth: 2 }}
              />
            )}
          </Chart>
        </ResponsiveContainer>
      </div>
    </Panel>
  )
}
