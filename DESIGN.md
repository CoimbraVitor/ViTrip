# ViTrip — Sistema de Design (Proposta A: Sol & Terracota)

> Aprovado no Stitch (`projects/4347710117535480192`) e implementado no ViTrip PWA (Next.js 15 + Tailwind v4).

## Identidade & Direção Visual

- **Marca:** **ViTrip** com símbolo **Rota-V** (squircle terracota com trajetória em V e ponto de chegada coral).
- **Arquitetura Híbrida:**
  - **Airbnb (clareza espacial):** barra de busca/ação em pílula flutuante, mapa full-bleed no roteiro diário com **bottom sheet arrastável** (`peek` / `half` / `full`) e navegação inferior nativa em 4 abas.
  - **GetYourGuide (descoberta visual):** hierarquia **photo-first 65/35** (65% fotografia editorial verificada, 35% metadados curtos em 2–3 linhas), curiosidades e notas longas recolhidas em folha expansível de detalhes, carrosséis horizontais com `scroll-snap-type: x mandatory`.
- **Idioma e moeda:** 100% `pt-BR`, valores em `R$`, contraste mínimo **WCAG AA (4,5:1)** sob luz solar intensa (Modo Claro) e leitura noturna confortável (Modo Escuro).

## Cores — Proposta A (Sol & Terracota)

### Modo Claro (Leitura Solar)
| Token CSS | Hex / Valor | Papel |
|---|---|---|
| `--vitrip-bg` | `#FFF8F6` | Superfície base quente |
| `--vitrip-surface` | `#FFFFFF` | Cards elevados e sheets |
| `--vitrip-surface-low` | `#FFF0ED` | Superfície secundária e pills suaves |
| `--vitrip-surface-subtle` | `#FFE9E4` | Containers tonais e toggles |
| `--vitrip-surface-high` | `#FFE2DB` | Hover / destaque sutil |
| `--vitrip-text` | `#271814` | Texto principal (espresso) |
| `--vitrip-muted` | `#5B403A` | Metadados e subtítulos |
| `--vitrip-border` | `#E4BEB6` | Bordas suaves tonais |
| `--vitrip-accent` | `#B12400` | Primary CTA, pins ativos, indicador de rota |
| `--vitrip-accent-bright` | `#FD5832` | Acento gráfico e sublinhado editorial |
| `--vitrip-secondary` | `#005F9D` | Azul Atlântico (links de transporte, clima, info) |

### Modo Escuro (Noturno & Mapa)
| Token CSS | Hex / Valor | Papel |
|---|---|---|
| `--vitrip-bg` | `#1E100C` | Fundo noturno quente |
| `--vitrip-surface` | `#271814` | Cards e sheets |
| `--vitrip-surface-subtle` | `#2B1C18` | Containers |
| `--vitrip-surface-high` | `#372622` | Superfície elevada |
| `--vitrip-text` | `#F9DCD6` | Texto principal |
| `--vitrip-muted` | `#E4BEB6` | Texto secundário |
| `--vitrip-accent` | `#D63C18` | Primary CTA |
| `--vitrip-accent-ink` | `#FFB4A3` | Links e destaques legíveis em dark |
| `--vitrip-secondary` | `#9CCAFF` | Azul Atlântico claro |

### Badges Gastronômicos (4 Níveis)
- **Econômico:** `.vitrip-badge-economico` (`#CCFBF1` / `#0F766E` claro)
- **Custo-Benefício:** `.vitrip-badge-custo` (`#E0F2FE` / `#005F9D` claro)
- **Indispensável:** `.vitrip-badge-indispensavel` (`#FFEDE9` / `#B12400` claro)
- **Famoso / Especial:** `.vitrip-badge-especial` (`#FEF3C7` / `#92400E` claro)

## Tipografia (Self-Hosted `.woff2` via `next/font/local`)

- **Display / Títulos (`--font-display`):** `Rubik` (500–800) — `src/app/fonts/rubik-latin.woff2`
- **Interface / Corpo (`--font-sans`):** `Plus Jakarta Sans` (400–700) — `src/app/fonts/plus-jakarta-sans-latin.woff2`
- **Dados / Preços / Horários (`--font-mono`):** `Spline Sans Mono` (400–700, `tabular-nums`) — `src/app/fonts/spline-sans-mono-latin.woff2`

## Movimento Nativo (GPU-only `transform` + `opacity`, respeita `prefers-reduced-motion`)

- **`.vitrip-press`:** `120ms cubic-bezier(0.2, 0, 0, 1)` com `scale(0.97)` ao toque.
- **`.vitrip-tab-slide`:** `240ms cubic-bezier(0.32, 0.72, 0, 1)` indicador deslizante na navegação inferior e abas.
- **`.vitrip-sheet-spring`:** `380ms cubic-bezier(0.22, 1, 0.36, 1)` transições de detents (`peek`, `half`, `full`) do bottom sheet do mapa.
- **`.vitrip-snap-carousel`:** `scroll-snap-type: x mandatory` com peek lateral nos carrosséis.
- **`.vitrip-shimmer`:** skeleton suave durante carregamentos.
