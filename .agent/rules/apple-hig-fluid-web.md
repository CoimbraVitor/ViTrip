# ViTrip — Apple HIG & Fluid Interfaces for Web

Diretrizes visuais e de movimento inspiradas no **Apple Human Interface Guidelines (iOS/Web)** e em **Designing Fluid Interfaces (WWDC)** para o ViTrip.

---

## 1. Sistema de Cores (Apple Light Neutral + Single Accent, WCAG AA >= 4.5:1)

| Token | Papel | Valor | Contraste |
| :--- | :--- | :--- | :--- |
| `--vitrip-bg` | Canvas agrupado (iOS off-white) | `#F5F5F7` | Base neutra clara e legível ao sol |
| `--vitrip-surface` | Cartões e folhas elevadas | `#FFFFFF` | Separação nítida sobre `#F5F5F7` |
| `--vitrip-glass` | Barra superior, controles do mapa, bottom-sheet | `rgba(255, 255, 255, 0.84)` + `backdrop-filter: blur(20px) saturate(160%)` | Profundidade nativa sem sombras pesadas |
| `--vitrip-hairline` | Bordas e divisores ultrafinos `1px` | `rgba(29, 29, 31, 0.09)` | Estrutura discreta e precisa |
| `--vitrip-text` | Tinta principal | `#1D1D1F` | `16.8:1` sobre branco (AAA) |
| `--vitrip-muted` | Tinta secundária | `#515154` | `7.9:1` sobre branco (AAA) |
| `--vitrip-accent` | Único accent primário (Apple Ocean Blue) | `#0066CC` (`hover: #004FA3`) | `5.57:1` com texto branco e sobre branco (WCAG AA estrito) |
| `--vitrip-warning` | Alertas de esforço físico / Indispensável | `#B94A00` sobre `#FFF7ED` | `5.2:1` com branco (WCAG AA estrito) |
| `--vitrip-danger` | Ações destrutivas | `#C91D2A` | `5.7:1` com branco |

---

## 2. Tipografia & Ritmo Espacial

- **Família:** `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", system-ui, sans-serif`
- **Títulos:** `tracking-tight` (`-0.02em`), `text-wrap: balance`, peso `600/700`, sem eyebrow pills acima do `<h1>`.
- **Números e metadados:** `font-variant-numeric: tabular-nums` obrigatório em horários, datas, preços, distâncias a pé e contadores.
- **Alvos de toque:** mínimo `44px` (`min-h-11`) em todos os controles móveis (`390x844`).
- **Superfícies:** máximo 1 nível de container; listas internas usam divisores hairline `1px` (`divide-y`), nunca cards dentro de cards.

---

## 3. Movimento Fluido (Fluid Interfaces)

- **Resposta imediata ao toque:** `active:scale-[0.98]` em botões, chips e cards clicáveis.
- **Curva fluida (sem overshoot exagerado):** `cubic-bezier(0.22, 1, 0.36, 1)` em propriedades nomeadas (`transform`, `opacity`, `background-color`, `border-color`, `color` — nunca `transition: all`).
- **Acessibilidade obrigatória:** `@media (prefers-reduced-motion: reduce)` desativa escalas e animações decorativas mantendo feedback instantâneo de cor/foco.

---

## 4. Mapa Interativo (Leaflet estilo Apple Maps)

- **Tiles base:** Esri World Topo Map (`https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}`), gratuito sem necessidade de API key, estilo limpo claro com ruas, parques e edificações, e atribuição discreta.
- **Zero pinos azuis padrão do Leaflet e zero popups HTML padrão:**
  - Marcadores `L.divIcon` minimalistas (pílula escura `#1D1D1F` para hotel, círculos numerados `#0066CC` para paradas do dia, marcadores limpos por categoria para restaurantes).
  - Rota de duas camadas (halo branco + linha `#0066CC` com `lineCap: "round"`).
  - Controles flutuantes translúcidos no canto superior direito (`+`, `−`, centralizar, travar/mover mapa no mobile).
  - Card flutuante/bottom-sheet translúcido com `backdrop-blur-xl` na base do mapa ao tocar em qualquer pino, com atalhos diretos para Google Maps e Uber.
