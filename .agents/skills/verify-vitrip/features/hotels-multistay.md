# Multi-city hotels & BRL conversion

Multi-city hotels groups accommodation options independently per city/stay (such as Lisboa and Sintra), displays approximate BRL conversion for foreign-currency prices, and lets users switch the primary hotel per city.

## Sub-features

- `stay-groups` renders separate sections per stay city (`Lisboa` and `Sintra`) inside `hotel-stay-groups`.
- `brl-conversion` displays estimated `≈ R$` totals next to foreign-currency prices (`EUR`).
- `independent-selection` updates the primary hotel in one city without clearing the selected hotel in another city.

## How to get to it (user POV)

- Open `/demo?tab=hotels` (or the `Hotéis` tab on any `/trips/[id]`).
- Click `Escolher Opção A` (or another option button) on an unselected hotel card.

## Driving it with verify-vitrip

Preconditions:

- Isolated server launched via `verify-vitrip.mjs launch` with `MOCK_AI=true`.
- `verify-vitrip.mjs doctor --state-file <state>` returns `ok: true`.

- **Run full recipe.** Execute `verify-vitrip.mjs drive --state-file <state> --feature hotels-multistay --out-dir <out> --viewport both`. Exit code `0`.
- **Inspect groups & BRL estimate.** Navigates to `/demo?tab=hotels`, asserts `hotel-stay-groups` contains `Lisboa`, `Sintra`, and `≈ R$`.
- **Switch primary hotel.** Clicks `Escolher Opção A` and verifies the Lisboa stay header updates to `Principal: Baixa Prata`.
- **Proof.** Inspect `<out>/mobile-hotels-multistay.png`, `<out>/desktop-hotels-multistay.png`, `.aria.txt` snapshots, and `<out>/report.json`.

## Gotchas

- In `/demo`, hotel selection mutates React state only (no database persistence on reload). Authenticated Supabase persistence (`selectHotelOptionAction`) is verified separately against Supabase.
- Conversion `≈ R$` only renders when the hotel currency is not `BRL` and a matching rate exists in `exchangeRates`.
