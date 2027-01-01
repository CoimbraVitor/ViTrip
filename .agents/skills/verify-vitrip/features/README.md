# ViTrip verification map

This directory is the maintained source for verifying user-facing behavior in ViTrip. Read this index before driving the app, then open the matching feature file for preconditions, handles, and proof steps.

## Baseline preconditions

- Build ViTrip with `MOCK_AI=true` and placeholder Supabase vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
- Launch an isolated server with `verify-vitrip.mjs launch --port <free-port> --state-file <temp-state-file>`.
- Run `verify-vitrip.mjs doctor --state-file <temp-state-file>` and confirm `ok: true` (`mockAi: true`, cron `401`, `/demo` `200`).
- Never drive an instance on a port not started by this verification run.

## Driving conventions

- Drive every UI feature at both `390x844` (mobile-first primary) and `1280x800` (desktop), covering both Light and Dark themes.
- Prefer ARIA roles, accessible names, form labels, and stable `data-testid` handles over CSS classes or coordinates.
- Require zero `console.error`, zero uncaught `pageerror`, and zero horizontal overflow (`scrollWidth <= innerWidth + 1`).
- Keep evidence under `test-results/verify-vitrip/<run>/` (gitignored); `cleanup` must preserve all proof artifacts.

## Proof and skip reporting

- Capture action + resulting state (including reloads where persistence applies), not only the initial render.
- UI proof includes full-page screenshots (`.png`), ARIA snapshots (`.aria.txt`), and `report.json` with `buildId` and error counts.
- API proof includes HTTP status codes and validated response fields.
- Authenticated Supabase CRUD and live multi-provider AI / Vercel Cron calls require real credentials and are outside the zero-token `/demo` harness; report them explicitly as unverified by `MOCK_AI=true` when a change touches them.

## Feature entry contract

Each feature file starts with an H1 title and one summary paragraph, followed by exactly four H2 sections in this order:

1. `Sub-features`
2. `How to get to it (user POV)`
3. `Driving it with verify-vitrip`
4. `Gotchas`

## Features

- **`landing-seo-legal`** covers public Landing `/` (Light + Dark, Pino logo, H1 multi-provider ticker, `/privacidade` and `/termos` links), `/privacidade`, `/termos`, `/login` 1-line legal notice, `/robots.txt`, `/sitemap.xml`, `/opengraph-image`, `/apple-touch-icon.png`, and `/manifest.webmanifest`.
- **`demo-navigation`** ([Demo navigation & shell](./demo-navigation.md)) covers login entry to `/demo`, unified 5-tab selector (`Mapa`, `Restaurantes`, `Essenciais`, `Carteira`, `Docs`), zero duplicated stop list below map on `390x844`, `Marcar como lido` clearing the terracotta notification dot on `Essenciais`, Packing List + Reservations interactions, Light + Dark mode, and logo navigation back to `/`.
- **`itinerary-map`** ([Itinerary map & visited tracking](./itinerary-map.md)) covers Esri World Street (Light) / World Dark Gray (Dark) Leaflet client-side map rendering (zero API key watermark, OSM fallback), day switching (`Dia 1` -> `Dia 3`), attraction visited counter, route URL updates, and zero hydration/console errors.
- **`api-auth-guards`** covers `401` enforcement without session on `/api/cron/daily-pulse`, `POST /api/next-trip`, `POST /api/settings/test-key`, and private PDF download route, non-leaking `authenticated: false` on `/api/settings/ai-status`, and `/login` redirects on `/passport`, `/trips`, `/settings`, and `/next-trip`.
- **`weather-exchange-pulse`** ([Weather & exchange pulse](./weather-exchange-pulse.md)) covers `ExchangeRatesStrip`, `WeatherPulseStrip`, manual city lookup, `localStorage` persistence, and `/api/weather` validation inside `Essenciais`.
- **`hotels-multistay`** ([Multi-city hotels & BRL conversion](./hotels-multistay.md)) covers Lisboa + Sintra stays inside `Carteira`, legacy `?tab=hotels` redirect, inline hotel editing, and 4-tier `Restaurantes` filtering.
