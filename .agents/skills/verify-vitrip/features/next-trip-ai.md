# Next Trip AI suggestions

Next Trip AI generates 3 distinct destination options tailored to origin city, budget tier, car availability, and traveler personas, displaying transport cost, a 3-part budget breakdown, and concrete attractions linked to Google Maps.

## Sub-features

- `origin-and-constraints` accepts `Cidade de saída`, `Orçamento`, `Duração`, `Sem carro`, and notes.
- `budget-car-differentiation` returns genuinely different destinations when switching between low budget with car and flexible budget without car.
- `cost-breakdown` displays `Passagem / Transporte`, `Hospedagem`, and `Alimentação & Passeios` plus round-trip transport estimate.
- `google-maps-places` renders 4–5 concrete activities per destination with direct `https://www.google.com/maps/search/` links.

## How to get to it (user POV)

- Open `/demo?tab=nextTrip` (or `/next-trip` when signed in).
- Fill `Cidade de saída` (`#next-origin`), select `Orçamento` (`#next-budget`), toggle `Sem carro`, and click `Gerar 3 sugestões de próxima viagem` (`next-trip-generate-btn`).

## Driving it with verify-vitrip

Preconditions:

- Isolated server launched via `verify-vitrip.mjs launch` with `MOCK_AI=true`.
- `verify-vitrip.mjs doctor --state-file <state>` returns `ok: true`.

- **Run full recipe.** Execute `verify-vitrip.mjs drive --state-file <state> --feature next-trip-ai --out-dir <out> --viewport both`. Exit code `0`.
- **Low budget + with car.** Opens `/demo?tab=nextTrip`, fills `#next-origin` with `Juiz de Fora, MG`, selects `low`, unchecks `Sem carro`, clicks `next-trip-generate-btn`, and asserts `Tiradentes`, `Passagem / Transporte`, `O que fazer lá`, and at least 4 Google Maps links inside `next-trip-activities-1`.
- **Flexible budget + no car.** Switches `#next-budget` to `flexible`, checks `Sem carro`, clicks `next-trip-generate-btn`, waits for 2 `next-trip-result` sections, and asserts the newest result contains `Santiago`.
- **Proof.** Inspect `<out>/mobile-next-trip-ai.png`, `<out>/desktop-next-trip-ai.png`, `.aria.txt` snapshots, and `<out>/report.json`.

## Gotchas

- Under `MOCK_AI=true`, `/api/demo/next-trip` uses `MockAiAdapter` (`mock-next-trip-catalog.ts`) with zero Gemini tokens. Real Gemini prompt quality and `excludeDestinations` behavior against Supabase history are only exercised with `MOCK_AI=false`.
- Rapid double-clicks on `next-trip-generate-btn` are locked client-side via `genLockRef` and server-side via `runIdempotent`.
