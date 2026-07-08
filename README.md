# NimbusCast Weather

NimbusCast is a premium Weather Channel-style web app built as a React + Vite PWA. It uses real no-key weather services for forecasts, geocoding, air quality, U.S. alerts, radar overlays, severe storm outlooks, traffic cameras, aviation observations, and hydrology context.

## Run Locally

```bash
npm install
npm run dev
```

Then open the local URL printed by Vite.

For a production check:

```bash
npm run typecheck
npm run lint
npm run build
npm run preview
```

## API Setup

No API key is required for the current build.

- Forecast, geocoding, and air quality: Open-Meteo public APIs
- U.S. severe weather alerts: National Weather Service API
- Severe storm outlooks: NOAA/NWS Storm Prediction Center outlook polygons
- Tropical cyclone feeds: National Hurricane Center GIS RSS feeds
- Field traffic cameras: Illinois Gateway / Travel Midwest public camera snapshots
- Aviation observations and forecasts: Aviation Weather Center METAR/TAF APIs
- Hydrology: USGS Water Services instantaneous values
- Radar tiles: RainViewer public weather maps API
- Base map: OpenStreetMap tiles through Leaflet

Copy `.env.example` to `.env` only if you want to change the default city, cache TTL, or disable RainViewer:

```bash
cp .env.example .env
```

## Features

- Current conditions with feels-like temperature, day/night mode, high/low, rain chance, and dynamic weather atmosphere
- Hourly forecast strip and full 10-day forecast
- Severe weather banner with official NWS alerts when available plus local forecast-watch guidance
- Live radar map using Leaflet, OpenStreetMap, and RainViewer radar tiles
- Storm Command severe-weather desk with NWS alerts, SPC day 1-8 outlook intersections, NHC tropical cyclone monitoring, forecast-derived lead windows, risk scoring, and source labels
- Radar range rings, local/regional scope controls, animated scan HUD, frame scrubber, and storm-corridor overlay
- Field Operations desk with Illinois DOT/Travel Midwest camera snapshots, road-impact classification, nearby METAR/TAF context, and USGS water-gauge readings
- Air quality, UV index, humidity, wind, pressure, visibility, sunrise, sunset, dew point, precipitation, rain, and snow indicators
- Interactive charts for temperature, precipitation, humidity, and wind
- Search for cities and locations with Open-Meteo geocoding
- Browser geolocation support for current-location weather
- Saved favorite locations with local persistence
- Compare weather between multiple cities
- Local cache and production service worker for fast reloads and offline-friendly fallback
- Plain-English daily weather summary, what-to-wear guidance, commute outlook, travel outlook, and forecast briefing
- Responsive desktop, tablet, and mobile layouts

## Notes And Future Upgrades

- Official alerts are available for U.S. points through the National Weather Service. Non-U.S. locations still show derived forecast-watch guidance when conditions warrant it.
- Tornado detection is intentionally source-gated: the app surfaces official NWS tornado watches/warnings, SPC tornado outlook intersections, and supporting model windows. It does not claim street-level tornado confirmation without radar velocity/spotter/official warning data.
- SPC outlooks are regional probability products, not exact path predictions.
- NHC tropical cyclone feeds are experimental GIS/RSS products and should be treated as situational awareness, not life-safety automation.
- Field camera coverage is regional. The current no-key camera implementation supports Illinois Gateway / Travel Midwest snapshots when the selected location is inside that coverage area.
- Aviation context uses a curated nearest-station catalog for reliable METAR/TAF IDs. Additional stations can be added in `src/services/fieldIntelligence.ts`.
- USGS hydrology context is provisional and may not return nearby gauges for every city.
- Radar depends on RainViewer coverage and network availability. If it is unavailable, the app degrades to the map and status message.
- Weather news is implemented as a data-driven forecast briefing. A future upgrade could integrate a licensed weather-news provider.
- Future upgrades could add Level II radar velocity, lightning networks, mesoscale model fields like CAPE/shear/SRH, push alerts, and storm chaser report ingestion.
- A future account layer could sync favorites across devices instead of storing them locally.

## GitHub Readiness

This repository includes:

- MIT license
- Contribution and security docs
- GitHub Actions CI for install, typecheck, lint, and build
- Pull request template
- Bug report and feature request issue templates
