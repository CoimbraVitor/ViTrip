# ViTrip — Design System (`DESIGN.md`)

## Direction: Caderno Editorial Acolhedor de Viagem
ViTrip feels like a **bespoke, well-crafted travel notebook** — warm, tactile, calm, and legible outdoors on a phone screen. It rejects cold clinical blue settings UIs (`#0066CC` / `#F2F2F7`) and generic AI SaaS templates in favor of warm paper surfaces, espresso ink, terracotta accents, and editorial serif headings paired with clean geometric sans UI typography.

## Color System (Light & Dark, WCAG AA >= 4.5:1)

### Light Mode (Warm Paper)
| Token | Value | Role |
| --- | --- | --- |
| `--vitrip-bg` | `#FAF7F2` | Primary warm paper canvas |
| `--vitrip-surface` | `#FFFDF9` | Card and sheet surface |
| `--vitrip-surface-subtle` | `#EFE9DF` | Soft warm stone fill for chips, counts, hover states |
| `--vitrip-surface-tint` | `#F5F0E7` | Editorial inset & hero wash |
| `--vitrip-hero-tint` | `#F4E4D8` | Subtle warm terracotta tint at hero corner |
| `--vitrip-text` | `#1C1917` | Primary espresso ink (`15.6:1` on surface) |
| `--vitrip-muted` | `#5C554E` | Secondary warm stone text (`6.8:1` on surface) |
| `--vitrip-accent` | `#B84A27` | Primary terracotta CTA fill (`5.19:1` with `#FFFFFF`) |
| `--vitrip-accent-hover` | `#993A1C` | Primary CTA hover (`6.89:1` with `#FFFFFF`) |
| `--vitrip-accent-ink` | `#A23F1F` | Links, active tab border/text (`6.28:1` on `#FAF7F2`) |
| `--vitrip-secondary` | `#2D5A4C` | Editorial pine green for positive travel highlights (`7.5:1` with white) |
| `--vitrip-border` | `rgba(44, 34, 24, 0.12)` | Crisp warm hairline border |
| `--vitrip-border-strong` | `rgba(44, 34, 24, 0.22)` | Inputs and outlined controls |
| `--vitrip-divider` | `rgba(44, 34, 24, 0.08)` | Hairline internal separators |

### Dark Mode (Warm Charcoal)
| Token | Value | Role |
| --- | --- | --- |
| `--vitrip-bg` | `#121110` | Warm charcoal canvas |
| `--vitrip-surface` | `#1C1A17` | Elevated charcoal paper surface |
| `--vitrip-surface-subtle` | `#272420` | Interactive warm dark fill |
| `--vitrip-surface-tint` | `#211E1A` | Editorial inset & hero wash |
| `--vitrip-hero-tint` | `#2D221C` | Subtle warm ember wash at hero corner |
| `--vitrip-text` | `#F4EFE8` | Warm parchment ink |
| `--vitrip-muted` | `#B3AAA0` | Secondary warm gray ink |
| `--vitrip-accent` | `#B84A27` | Primary CTA fill (`5.19:1` with `#FFFFFF`) |
| `--vitrip-accent-hover` | `#CD5731` | Primary CTA hover |
| `--vitrip-accent-ink` | `#F08A64` | Links & active indicators (`7.4:1` on `#1C1A17`) |
| `--vitrip-secondary` | `#6DB59F` | Pine green ink on dark |

### Semantic Status Tokens
- **Success:** `#1F6B4E` (light) / `#63D4A3` (dark)
- **Warning:** `#A64B00` (light) / `#FBB35B` (dark)
- **Danger:** `#B91C2C` (light) / `#FF8585` (dark)

## Typography
- **Display / Editorial Headings (`--font-editorial`):** `Newsreader` (Google Font via `next/font/google`), optical sizing enabled, weights `500`, `600`, `700`. Used for page `<h1>` titles, trip hero titles, and primary section `<h2>` headings (`letter-spacing: -0.02em`, `text-wrap: balance`).
- **UI & Body (`--font-sans`):** `Plus Jakarta Sans` (Google Font via `next/font/google`), weights `400`, `500`, `600`, `700`. Used for navigation, forms, dense travel metadata, tables, and body copy.
- **Numeric Precision:** Always apply `tabular-nums` to dates, prices, currencies, temperatures, coordinates, flight times, and counters.

## Surfaces, Elevation & Layout Rules
- **Single elevation declaration:** Cards (`.vitrip-card`) use a crisp `1px solid var(--vitrip-border)` on a distinct surface tone (`#FFFDF9` over `#FAF7F2`) — **never** stack a 1px border with a soft diffused drop shadow.
- **No nested cards:** Inside a card or hero banner, separate subsections using whitespace and hairline dividers (`border-t border-[var(--vitrip-divider)]`), not boxes inside boxes.
- **No kickers/eyebrows above headings:** Lead directly with the real heading (`<h1>` / `<h2>`) and let subtitle metadata sit cleanly underneath.
- **No one-sided accent bars:** Avoid `border-l-4` strips on rounded containers.
- **Border radii:** Cards `16px` (`rounded-2xl`), inputs/buttons `12px` (`rounded-xl`), pills (`rounded-full`) strictly for compact controls/chips.
- **Touch targets & overflow:** Every interactive element meets `>= 44×44px` (`min-h-11`), zero horizontal overflow on `390×844` mobile viewports.

## Motion & Accessibility
- Fluid easing `--vitrip-ease-fluid: cubic-bezier(0.22, 1, 0.36, 1)` with subtle tactile press (`scale(0.98)`), fully disabled under `prefers-reduced-motion: reduce`.
- Translucent bars (`.vitrip-glass`, `.vitrip-glass-strong`) degrade to solid `--vitrip-surface` under `prefers-reduced-transparency: reduce`.
- WAI-ARIA Tabs (`TripTabs`) support `ArrowLeft`, `ArrowRight`, `Home`, `End`, roving `tabIndex`, and browser back/forward history (`pushState` + `popstate`).
