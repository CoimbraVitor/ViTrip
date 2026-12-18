# Weather & exchange pulse

Weather & exchange pulse displays reference travel currency rates against BRL alongside live destination weather and lets the user manually search or select any city with local persistence.

## Sub-features

- `exchange-strip` renders `ExchangeRatesStrip` (`USD`, `EUR`, `GBP`, `UYU` in demo) with `tabular-nums`.
- `weather-strip` renders `WeatherPulseStrip` with trip destination cards first and featured world cities filling up to 4 cards.
- `weather-manual-quick` lets the user open `Outro local`, tap a quick city (`Roma`), and pin it with a `Manual` badge.
- `weather-manual-persist` retains the manually selected city in `localStorage` across page reloads.
- `weather-manual-search` supports free-text city lookup (`Orlando`) via `GET /api/weather?q=...`.
- `weather-manual-clear` removes the manual city and restores the baseline strip.
- `weather-api-validation` rejects short queries (`GET /api/weather?q=a` -> `400`) and serves valid queries (`200`).

## How to get to it (user POV)

- Open `/trips` (authenticated) or `/demo` (Summary tab) to view `ExchangeRatesStrip` and `WeatherPulseStrip`.
- Click `Outro local` (`weather-manual-toggle-btn`), choose a quick city button or type a city name into `#weather-manual-city` and submit `Ver clima` (`weather-manual-submit-btn`).
- Click the remove button (`weather-manual-clear-btn`) on the manual weather card to clear it.

## Driving it with verify-vitrip

Preconditions:

- Isolated server launched via `verify-vitrip.mjs launch` with `MOCK_AI=true`.
- `verify-vitrip.mjs doctor --state-file <state>` returns `ok: true`.

- **Run full recipe.** Execute `verify-vitrip.mjs drive --state-file <state> --feature weather-exchange-pulse --out-dir <out> --viewport both`. Exit code `0`.
- **API validation.** Sends `GET /api/weather?q=a` (asserts `400`) and `GET /api/weather?q=Roma` (asserts `200`).
- **Quick pick & persistence.** Opens `/demo`, confirms `exchange-rates-strip` and `weather-pulse-strip`, clicks `weather-manual-toggle-btn` then `Roma`, reloads the page, and asserts `weather-spot-manual` still shows `Roma`.
- **Free-text lookup & clear.** Opens picker again, fills `#weather-manual-city` with `Orlando`, clicks `weather-manual-submit-btn`, confirms `Orlando` renders in `weather-spot-manual`, captures evidence, then clicks `weather-manual-clear-btn` and confirms `weather-spot-manual` detaches.
- **Proof.** Inspect `<out>/mobile-weather-exchange-pulse.png`, `<out>/desktop-weather-exchange-pulse.png`, `.aria.txt` snapshots, and `<out>/report.json`.

## Gotchas

- Under `MOCK_AI=true`, `/api/weather` returns deterministic mock weather without hitting Open-Meteo. Changes to live Open-Meteo geocoding or batch parsing must also be verified with unit tests (`npm test`) or a targeted live check.
- Authenticated `/trips` trip-to-world backfill logic is unit-tested in `src/domain/travel-pulse.test.ts` because `/demo` uses static fixtures.
