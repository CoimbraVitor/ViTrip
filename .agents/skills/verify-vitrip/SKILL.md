---
name: verify-vitrip
description: "Drive the real ViTrip Next.js PWA (mobile 390x844 + desktop 1280x800) and API routes with Playwright in zero-token MOCK_AI=true mode, capturing screenshots and ARIA snapshots as proof. Use whenever verifying UI, routing, Leaflet maps, weather/exchange pulse, Next Trip AI flows, or API guards in ViTrip."
---

# Verify ViTrip

Scripted, isolated end-to-end verification harness for **ViTrip** (Next.js 15 App Router PWA + API Route Handlers). Drives the real production build in Playwright at both required viewports (`390x844` mobile and `1280x800` desktop) with zero Gemini API spend (`MOCK_AI=true`).

Read [features/README.md](./features/README.md) before driving a feature.

## Runtime Prerequisite (Node >= 22)

Tailwind v4 (`@tailwindcss/node`) requires Node `>= 20.19` / `22+`. On Windows machines where system `node` is older than 20.19, invoke the helper with Antigravity's bundled Node 24 binary:

```powershell
$NODE = if ((node -v) -match '^v(2[2-9]|[3-9]\d)\.') { "node" } else { "$env:APPDATA\Antigravity\bin\agy-node.cmd" }
```

## Launch

1. Build the production bundle with placeholder Supabase vars (never commit real secrets) and `MOCK_AI=true`:

```powershell
$env:NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co"
$env:NEXT_PUBLIC_SUPABASE_ANON_KEY = "verify-demo-anon-key"
$env:MOCK_AI = "true"
& $NODE .\node_modules\next\dist\bin\next build
```

2. Start an isolated server on a free port (`--port 3100` by default; pass a distinct `--port` and `--state-file` for parallel runs — `launch` refuses to attach to an occupied port so two runs never collide):

```powershell
$STATE = "$env:TEMP\vitrip-verify-$PID.json"
& $NODE .\.agents\skills\verify-vitrip\scripts\verify-vitrip.mjs launch --port 3100 --state-file $STATE
```

`launch` waits until `GET /api/health` returns `{ status: "ok", app: "vitrip", mockAi: true }`, writes `{ pid, port, baseUrl, buildId, logFile }` to `$STATE`, and exits `0`.

## Doctor

Run this read-only check before driving or whenever anything looks off:

```powershell
& $NODE .\.agents\skills\verify-vitrip\scripts\verify-vitrip.mjs doctor --state-file $STATE
```

Confirms all five invariants:
- Started server PID is alive.
- Target port is listening on `127.0.0.1`.
- `GET /api/health` returns `200` with `app: "vitrip"` and `mockAi: true`.
- `GET /api/cron/daily-pulse` enforces auth (`401` without Bearer token).
- `GET /demo` serves `200`.

## Drive

Run a mapped feature from [features/README.md](./features/README.md) across both viewports (`390x844` and `1280x800`), asserting zero `console.error`, zero uncaught `pageerror`, and zero horizontal overflow:

```powershell
$OUT = "test-results\verify-vitrip\run-$(Get-Date -Format yyyyMMdd-HHmmss)"
& $NODE .\.agents\skills\verify-vitrip\scripts\verify-vitrip.mjs drive `
  --state-file $STATE `
  --feature weather-exchange-pulse `
  --out-dir $OUT `
  --viewport both
```

Available `--feature` recipes:
- `demo-navigation`
- `weather-exchange-pulse`
- `hotels-multistay`
- `itinerary-map`
- `next-trip-ai`

Prefer ARIA roles (`getByRole`), form labels, and stable `data-testid` handles (`exchange-rates-strip`, `weather-pulse-strip`, `hotel-stay-groups`, `vitrip-leaflet-map`, `next-trip-result`, `header-logo-link`) over CSS classes or coordinates.

## Evidence

Proof artifacts are written to `--out-dir` (default under `test-results/verify-vitrip/`, which is gitignored):
- `mobile-<feature>.png` and `desktop-<feature>.png` (full-page screenshots)
- `mobile-<feature>.aria.txt` and `desktop-<feature>.aria.txt` (accessibility tree snapshots)
- `report.json` (feature ID, build ID, viewports, console/page error counts, artifact paths)

Proof standards:
- Exercise the real user path (clicks, inputs, URL reloads, `localStorage` persistence, real API route responses), never test-only setters.
- Verify side effects alongside visible UI (e.g., reload after selecting a manual weather city; check `401` on protected routes; inspect `report.json`).
- **What `MOCK_AI=true` skips vs executes:** `MOCK_AI=true` short-circuits external Gemini, Photon, and Open-Meteo network calls inside the app's own production adapter boundaries (`MockAiAdapter`, `/api/places/search`, `/api/weather`). Next.js routing, Zod validation, middleware auth redirects, Leaflet map rendering, PWA shell, and React state run identically to production. Authenticated Supabase DB writes are NOT covered by `/demo`; verify Supabase schema/cron changes separately via Supabase/Vercel MCP or unit tests.

## Cleanup

Always tear down after every run (pass or fail):

```powershell
& $NODE .\.agents\skills\verify-vitrip\scripts\verify-vitrip.mjs cleanup --state-file $STATE
```

`cleanup` kills **only the exact PID tree recorded in `$STATE`** (never kills `node` globally), verifies the port is free, removes the temp state/log files, and **never deletes `--out-dir` evidence artifacts**. Confirm the proof files still exist in `$OUT` after cleanup.

## Helpers

- [scripts/verify-vitrip.mjs](./scripts/verify-vitrip.mjs) — standalone Node ESM harness using the repo's installed `playwright-core` (no extra dependencies).
- [features/README.md](./features/README.md) — maintained index of mapped user features and exact verification steps.
