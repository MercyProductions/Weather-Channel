export type WeatherMood =
  | 'clear'
  | 'partly-cloudy'
  | 'cloudy'
  | 'rain'
  | 'storm'
  | 'snow'
  | 'fog'
  | 'wind'

export type ChartMetric = 'temperature' | 'precipitation' | 'humidity' | 'wind'

export type ThreatKind =
  | 'tornado'
  | 'severe-thunderstorm'
  | 'hurricane'
  | 'flash-flood'
  | 'damaging-wind'
  | 'winter'
  | 'lightning'

export type ThreatLevel = 'quiet' | 'guarded' | 'elevated' | 'significant' | 'critical'

export interface WeatherLocation {
  id: string
  name: string
  admin1?: string
  country?: string
  countryCode?: string
  latitude: number
  longitude: number
  timezone?: string
  source?: 'search' | 'favorite' | 'detected' | 'seed'
}

export interface WeatherCondition {
  code: number
  label: string
  shortLabel: string
  mood: WeatherMood
}

export interface CurrentWeather {
  time: string
  temperature: number
  feelsLike: number
  high: number
  low: number
  humidity: number
  dewPoint: number
  pressure: number
  surfacePressure: number
  windSpeed: number
  windDirection: number
  windGusts: number
  visibility: number
  precipitation: number
  precipitationProbability: number
  rain: number
  snowfall: number
  cloudCover: number
  uvIndex: number
  sunrise: string
  sunset: string
  isDay: boolean
  condition: WeatherCondition
}

export interface HourlyPoint {
  time: string
  hourLabel: string
  temperature: number
  feelsLike: number
  humidity: number
  precipitation: number
  precipitationProbability: number
  pressure: number
  windSpeed: number
  windDirection: number
  windGusts: number
  visibility: number
  uvIndex: number
  isDay: boolean
  condition: WeatherCondition
}

export interface DailyPoint {
  date: string
  dayLabel: string
  high: number
  low: number
  feelsHigh: number
  feelsLow: number
  precipitationProbability: number
  precipitation: number
  rain: number
  snowfall: number
  windSpeed: number
  windGusts: number
  windDirection: number
  uvIndex: number
  sunrise: string
  sunset: string
  condition: WeatherCondition
}

export interface AirQuality {
  time: string
  usAqi: number
  category: string
  color: string
  pm25: number
  pm10: number
  ozone: number
  nitrogenDioxide: number
}

export interface WeatherAlert {
  id: string
  event: string
  headline: string
  severity: string
  certainty?: string
  urgency?: string
  area?: string
  description?: string
  instruction?: string
  effective?: string
  expires?: string
  source: 'National Weather Service' | 'Forecast watch'
}

export interface ThreatSignal {
  id: string
  kind: ThreatKind
  label: string
  level: ThreatLevel
  confidence: 'observed' | 'official' | 'model' | 'outlook' | 'derived'
  source: string
  leadTime: string
  summary: string
  detail?: string
  validFrom?: string
  validUntil?: string
  probability?: string
  color: string
}

export interface SpcOutlook {
  id: string
  day: number
  hazard: 'categorical' | 'tornado' | 'hail' | 'wind' | 'any severe'
  label: string
  detail: string
  valid?: string
  expires?: string
  issued?: string
  probability?: string
  color: string
  score: number
}

export interface TropicalCyclone {
  id: string
  basin: 'Atlantic' | 'Eastern Pacific'
  title: string
  name?: string
  type?: string
  center?: { latitude: number; longitude: number }
  movement?: string
  pressure?: string
  headline?: string
  updated?: string
  link?: string
  distanceMiles?: number
}

export interface StormIntelligence {
  updatedAt: string
  status: ThreatLevel
  riskScore: number
  headline: string
  nextWatchWindow: string
  radarSummary: string
  primaryThreats: ThreatSignal[]
  spcOutlooks: SpcOutlook[]
  tropicalCyclones: TropicalCyclone[]
  limitations: string[]
}

export interface FieldCamera {
  id: string
  name: string
  direction?: string
  imageUrl: string
  pageUrl?: string
  latitude: number
  longitude: number
  distanceMiles: number
  ageMinutes?: number
  stale: boolean
  source: string
}

export interface AviationReport {
  stationId: string
  stationName: string
  distanceMiles: number
  flightCategory?: string
  observedAt?: string
  temperatureC?: number
  dewpointC?: number
  windDirection?: number
  windSpeedKt?: number
  visibility?: string
  altimeterHpa?: number
  ceiling?: string
  rawMetar?: string
  rawTaf?: string
}

export interface WaterGauge {
  id: string
  name: string
  latitude: number
  longitude: number
  distanceMiles: number
  stageFeet?: number
  dischargeCfs?: number
  observedAt?: string
  source: string
}

export interface FieldIntelligence {
  updatedAt: string
  cameras: FieldCamera[]
  aviation?: AviationReport
  waterGauges: WaterGauge[]
  roadImpact: {
    label: string
    detail: string
    level: ThreatLevel
  }
  coverageNotes: string[]
}

export interface WeatherBundle {
  location: WeatherLocation
  timezone: string
  fetchedAt: string
  current: CurrentWeather
  hourly: HourlyPoint[]
  daily: DailyPoint[]
  airQuality?: AirQuality
  alerts: WeatherAlert[]
  officialAlertsAvailable: boolean
  stormIntelligence?: StormIntelligence
  fieldIntelligence?: FieldIntelligence
}

export interface SearchResult extends WeatherLocation {
  population?: number
}
