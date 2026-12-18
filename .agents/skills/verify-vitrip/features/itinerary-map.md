# Itinerary map & visited tracking

Itinerary map renders the client-side Leaflet map (`ssr: false`) with custom pins per day, tracks visited attractions with a live counter, and switches days cleanly across multi-city stays without hijacking mobile vertical scroll.

## Sub-features

- `leaflet-render` mounts `vitrip-leaflet-map` client-side with zero SSR hydration errors.
- `visited-toggle` toggles an attraction's visited checkbox and updates `day-visited-counter`.
- `day-switching` switches from `Dia 1` (Lisboa) to `Dia 3` (Sintra) cleanly without Leaflet unmount/zoom crashes.

## How to get to it (user POV)

- Open `/demo?tab=itinerary` (or the `Mapa & Comida` tab in `/trips/[id]`).
- Check an attraction's visited checkbox and observe the day progress counter update.
- Click `Dia 3` in the day selector bar.

## Driving it with verify-vitrip

Preconditions:

- Isolated server launched via `verify-vitrip.mjs launch` with `MOCK_AI=true`.
- `verify-vitrip.mjs doctor --state-file <state>` returns `ok: true`.

- **Run full recipe.** Execute `verify-vitrip.mjs drive --state-file <state> --feature itinerary-map --out-dir <out> --viewport both`. Exit code `0`.
- **Mount & visited counter.** Opens `/demo?tab=itinerary`, waits for `vitrip-leaflet-map` and `day-visited-counter`, clicks the first visited checkbox, and asserts the counter text changes.
- **Day switch.** Clicks `Dia 3`, checks zero horizontal overflow and zero console/page errors on both `390x844` and `1280x800`.
- **Proof.** Inspect `<out>/mobile-itinerary-map.png`, `<out>/desktop-itinerary-map.png`, `.aria.txt` snapshots, and `<out>/report.json`.

## Gotchas

- Map tiles load from Esri (`server.arcgisonline.com`). In offline/restricted environments tiles may not render, though Leaflet markers and controls must still mount without throwing console errors.
- Always assert zero `pageerror` after switching days rapidly to catch Leaflet `_leaflet_pos` regressions.
