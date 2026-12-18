# Demo navigation & shell

Demo navigation lets an unauthenticated user enter the zero-token Lisbon & Sintra demo from the login screen, switch URL-synced tabs, toggle dark mode cleanly, and return home via the ViTrip logo.

## Sub-features

- `demo-entry` opens `/demo` from the `Ver Demonstração` link on `/login`.
- `tab-url-sync` syncs tab selection to `?tab=<id>` and preserves it across reloads.
- `dark-mode-layout` renders cleanly in `.dark` mode with zero horizontal overflow.
- `logo-home` navigates back to `/` (which redirects to `/login` when signed out or `/trips` when signed in) when clicking the header ViTrip logo.

## How to get to it (user POV)

- Open `/login` and click `Ver Demonstração`.
- Click any tab (`Resumo`, `Carteira`, `Hotéis`, `Mapa & Comida`, `Personas & IA`, `Próxima Viagem`) in `/demo`.
- Click the ViTrip logo in the top header (`header-logo-link`) or inside the mobile slide-over drawer (`drawer-logo-link`).

## Driving it with verify-vitrip

Preconditions:

- Isolated server launched via `verify-vitrip.mjs launch` with `MOCK_AI=true`.
- `verify-vitrip.mjs doctor --state-file <state>` returns `ok: true`.

- **Run full recipe.** Execute `verify-vitrip.mjs drive --state-file <state> --feature demo-navigation --out-dir <out> --viewport both`. Exit code `0`.
- **Login to demo.** Opens `/login`, clicks link `Ver Demonstração`, and lands on `/demo`.
- **Tab URL persistence.** Clicks tab `Hotéis`, verifies URL includes `?tab=hotels`, reloads page, and asserts `aria-selected="true"` remains on `Hotéis`.
- **Dark mode & overflow.** Applies `.dark` and asserts `scrollWidth <= innerWidth + 1` on both `390x844` and `1280x800`.
- **Logo home return.** Clicks `header-logo-link` and asserts navigation lands on `/login` (via `/`).
- **Proof.** Inspect `<out>/mobile-demo-navigation.png`, `<out>/desktop-demo-navigation.png`, `.aria.txt` snapshots, and `<out>/report.json` (`consoleErrors: 0`, `pageErrors: 0`).

## Gotchas

- Clicking `header-logo-link` in `/demo` points to `/`, which redirects to `/login` when unauthenticated and `/trips` when authenticated. Do not assert `/trips` without a real Supabase session.
- Authenticated desktop active-pill states (`DesktopNavLinks` on `/trips`, `/settings`, `/travelers`, `/next-trip`) require a signed-in Supabase session and are not exercised by the unauthenticated `/demo` path.
