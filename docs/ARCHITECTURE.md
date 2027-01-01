# ViTrip — Architecture Blueprint

Documentação viva da arquitetura técnica, modelo de dados, fluxos de Multi-IA/RAG, mapa cartográfico, segurança e estratégia de deploy do **ViTrip**.

---

## 1. Visão Geral & Arquitetura Hexagonal

O **ViTrip** utiliza **Arquitetura Hexagonal (Ports & Adapters)** sobre **Next.js 15 (App Router) + TypeScript + Tailwind CSS v4**, com backend **Supabase** e camada Multi-IA executada exclusivamente no servidor.

```mermaid
flowchart LR
    UI["Next.js App Router & UI (Mobile-First PWA)"] --> APP["Application Layer (Use Cases + Zod)"]
    APP --> DOM["Domain Layer (Entities, Rules, Ports)"]
    INFRA["Infrastructure Layer (Adapters)"] --> DOM
    INFRA --> SB["Supabase (Auth, Postgres+RLS, pgvector, Storage)"]
    INFRA --> AI["Multi-IA BYOK + Fallback (Gemini, OpenAI, Claude, Groq, OpenRouter)"]
    INFRA --> GEO["Dados Reais Gratuitos (Wikidata, Wikivoyage, Photon, OSRM, Open-Meteo)"]
    INFRA --> PDF["Local PDF Extractor (unpdf + %PDF- / 5 MB Guard)"]
    INFRA --> MOCK["Mock AI & Demo Fixtures (0 tokens)"]
```

### Estrutura de Pastas

```text
.
├── .agent/
│   ├── rules/
│   │   ├── vitrip-domain-standards.md
│   │   ├── vitrip-taste-guard.md
│   │   ├── apple-hig-fluid-web.md
│   │   ├── ux-flow-vercel-guidelines.md
│   │   └── ai-grounding-rag.md
│   └── workflows/
│       └── dev-qa-loop.md
├── docs/
│   └── ARCHITECTURE.md
├── scripts/
│   ├── arch-check.mjs                # Portão automatizado de fronteiras hexagonais e UTF-8
│   └── eval-itinerary.mjs            # Suíte Golden Evals (Motor v2 + Próxima Viagem)
├── tests/
│   └── evals/
│       └── golden-destinations.json  # 4 cenários de referência (Paris, Londres, Uruguai, JF)
├── supabase/
│   └── migrations/                   # SQL versionado (RLS estrito + pgvector)
├── src/
│   ├── domain/                       # ZERO deps externas (entidades, VOs, regras puras, ports)
│   ├── application/                  # Casos de uso + schemas Zod
│   ├── infrastructure/
│   │   ├── supabase/                 # Clients (server/browser/middleware) & Repositories
│   │   ├── ai/                       # Gemini, OpenAI/Groq/OpenRouter, Anthropic, FallbackAiAdapter, MockAiAdapter
│   │   ├── places/                   # Wikidata, Wikivoyage, Wikimedia Photos, Photon, OSRM, Existence Gate
│   │   ├── pdf/                      # Extração local de texto + normalização + fallback OCR
│   │   └── security/                 # AES-256-GCM (BYOK), idempotência single-flight, auth de cron
│   ├── app/                          # App Router (Landing, Legal, SEO/OG, Auth, App, Route Handlers)
│   ├── components/                   # UI Proposta A WCAG AA + Leaflet Map (ssr: false) + Passaporte
│   └── mocks/
│       └── demo-trip.ts              # Fixture 100% fictício (Lisboa & Sintra, 4 dias)
├── CONTINUITY.md
├── DESIGN.md
├── .env.example
└── .gitignore
```

---

## 2. Identidade Visual & Mobile-First (Proposta A: Sol & Terracota)

- **Marca:** **ViTrip** com mascote **Pino** (`ViTripLogo.tsx`, `icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`).
- **Paleta Light (WCAG AA >= 4,5:1):** fundo `#FFF8F6`, superfície `#FFFFFF`, texto `#271814`, secundário `#5B403A`, acento primário Terracota `#B12400` (`#FD5832` acento gráfico), Azul Atlântico `#005F9D`.
- **Paleta Dark (WCAG AA >= 4,5:1):** fundo `#1E100C`, superfície `#271814`, texto `#F9DCD6`, acento `#D63C18`, tinta de destaque `#FFB4A3`, secundário `#9CCAFF`.
- **Tipografia 100% Self-Hosted (`next/font/local`):** `Rubik` (`--font-display`), `Plus Jakarta Sans` (`--font-sans`) e `Spline Sans Mono` (`--font-mono`, `tabular-nums`) em `src/app/fonts/*.woff2`.
- **Navegação Unificada:**
  - Barra inferior mobile em **4 abas**: `Viagens`, `Passaporte`, `Próxima`, `Ajustes`.
  - Abas internas da viagem em **5 abas**: `Mapa`, `Restaurantes`, `Essenciais`, `Carteira`, `Docs`.
- **Viewports Alvo:** Mobile `390x844` (prioritário, alvos >= `44x44px`, zero overflow horizontal) e Desktop `1280x800`.

---

## 3. Modelo de Dados (Supabase PostgreSQL + `pgvector` + RLS)

Todas as tabelas com dados de usuário possuem `user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` e **Row Level Security (RLS) obrigatório** garantindo isolamento multi-tenant via `auth.uid() = user_id`. Tabelas de cache público compartilhado (`exchange_rates`, `destination_guides_cache`) possuem RLS explícito para leitura autenticada.

```mermaid
erDiagram
    user_settings ||--o{ trips : owns
    user_settings ||--o{ user_ai_providers : configures
    user_settings ||--o{ visited_places : stamps
    user_settings ||--o{ next_trip_suggestions : generates
    trips ||--o{ trip_hotel_options : has_stays
    trips ||--o{ trip_flights : has_flights
    trips ||--o{ itinerary_days : has_days
    itinerary_days ||--o{ attractions : contains
    attractions ||--o{ dining_recommendations : nearby_food
    trips ||--o{ trip_alerts : has_alerts
    trips ||--o{ trip_documents : has_pdfs
    trip_documents ||--o{ document_chunks : vectorized_into
    trips ||--o{ trip_packing_items : has_packing
    trips ||--o{ trip_reservations : has_reservations
```

### Tabelas & Colunas por Fase

#### Fases 1 a 4 (`v0.1.0` a `v0.4.0`)
- **`user_settings`**: preferências e chave legada BYOK criptografada (`encrypted_gemini_key`, `key_last4`).
- **`trips`**: metadados da viagem (`title`, `destination`, `country`, `start_date`, `end_date`, `status`, seguro, agência, notas) + colunas aditivas da Fase 9 (`trip_legs`, `trip_profile`, `essentials_notices_read_at`).
- **`trip_hotel_options`**: hospedagens agrupáveis por cidade/estadia (`city`, `stay_group`, `is_selected`).
- **`trip_flights`**: voos com códigos IATA, horários, bagagem e localizador.
- **`traveler_profiles`** e **`trip_travelers`**: mantidos por retrocompatibilidade; novas viagens priorizam `trips.trip_profile`.
- **`itinerary_days`**, **`attractions`** e **`dining_recommendations`**: roteiro dia a dia, atrações (com `visited`, `transport_tip`, `image_url`, `image_attribution`, `persona_match`, `verification_status`) e gastronomia em 4 faixas (`fast_food`, `cost_benefit`, `must_try`, `fine_dining`, `why_recommended`, `closed_day`, `reservation_tip`, `verification_status`).
- **`trip_alerts`**, **`trip_documents`** e **`document_chunks`**: alertas em 3 pilares, PDFs no bucket privado `trip-documents` e busca vetorial `pgvector` (`vector(768)` + RPC `match_document_chunks`).
- **`next_trip_suggestions`**: histórico de sugestões geradas sob demanda.

#### Fases 6 a 8 — Daily Pulse, Curadoria Grounded e Gastronomia
- **`exchange_rates`** e **`trip_weather_cache`**: cotações diárias para `BRL` e cache climático Open-Meteo atualizados pelo cron diário (`GET /api/cron/daily-pulse`, `vercel.json`).
- **Colunas de curadoria e gastronomia:** `itinerary_days.sources`, `attractions.image_url`/`image_attribution`/`persona_match`, `dining_recommendations.why_recommended` e categoria `fine_dining`.

#### Fase 9 (Onda 4 — Issues `#1` a `#11`, Migrations `202612310001..0006`)
Todas as 6 migrations abaixo são **estritamente aditivas**, com RLS habilitado e **fallback gracioso** nos repositórios enquanto aguardam aplicação remota via Supabase MCP:

1. **`user_ai_providers`** (`202612310001`): chaves BYOK criptografadas (AES-256-GCM) para 5 provedores (`gemini`, `openai`, `anthropic`, `groq`, `openrouter`), modelo selecionado, `key_last4`, `priority` (`1` principal, `2` reserva) e `enabled`.
2. **`visited_places`** (`202612310002`): passaporte de países e cidades visitadas (`country_code`, `country_name`, `city`, `visited_month`, `visited_year`, `trip_id` opcional) com RLS por `auth.uid() = user_id`.
3. **`trips.trip_legs`** (`202612310003`): array JSONB ordenado de trechos multi-destino (`[{ city, country, countryCode, startDate, endDate, latitude, longitude }]`), permitindo encadeamento inteligente de datas e viagens noturnas.
4. **`trips.trip_profile`** (`202612310004`): JSONB opcional por viagem (`{ companions, groupSize, ageRange, interests, pace, mobility, dietary, notes }`) substituindo o cadastro global burocrático de viajantes.
5. **`trip_packing_items`, `trip_reservations` e `trips.essentials_notices_read_at`** (`202612310005`): lista de mala categorizada (`documents`, `clothes`, `electronics`, `other`), controle de reservas antecipadas (`pending` / `reserved`) e timestamp de leitura dos avisos pré-embarque na aba `Essenciais`.
6. **`destination_guides_cache` + metadados do Motor v2** (`202612310006`): cache compartilhado de 90 dias com clássicos verificados (Wikidata) e trechos `See`/`Eat` (Wikivoyage), além de `verification_status` em `attractions`/`dining_recommendations` e `closed_day`/`reservation_tip` em restaurantes.

---

## 4. Fluxos Críticos de Engenharia

### 4.1 Autenticação, Segurança & Proteção de PDFs
- Autenticação server-side obrigatória via `await supabase.auth.getUser()` em middleware, Server Components, Server Actions e Route Handlers (nunca `getSession()`).
- Rotas privadas (`/trips`, `/passport`, `/settings`, `/next-trip`, `/travelers`) redirecionam para `/login` quando sem sessão; APIs protegidas (`/api/cron/daily-pulse`, `POST /api/next-trip`, `POST /api/settings/test-key`, download privado de PDF) retornam `401`.
- Upload de PDFs valida **tamanho máximo de 5 MB** e **magic bytes `%PDF-`** (`src/domain/pdf-validation.ts`) antes de gravar no bucket privado `trip-documents`. O download ocorre pela rota autenticada `GET /api/trips/[id]/documents/[docId]/download` verificando `user_id`, `trip_id` e sanitização do nome do arquivo.

### 4.2 Multi-IA BYOK & Fallback Automático
- `resolveAiProviderForUser` lê `user_ai_providers` (com fallback transparente para a coluna legada `user_settings.encrypted_gemini_key` e para `OWNER_EMAIL` + `GEMINI_API_KEY`).
- Suporte nativo a **Gemini**, **OpenAI**, **Claude (Anthropic)**, **Groq** e **OpenRouter**, todos implementando `AiProviderPort`.
- Quando há chave principal (prioridade 1) e chave reserva (prioridade 2), `FallbackAiAdapter` comuta automaticamente para a reserva em falhas recuperáveis (`429`, `503`, `timeout`), sem mascarar erro de chave inválida (`401`).
- Em `MOCK_AI=true`, todo o fluxo roda em `MockAiAdapter` com gasto zero de tokens.

### 4.3 Motor de Roteiros v2, Porteiro de Existência & Golden Evals
1. **Calendário real (`itinerary-calendar.ts`):** calcula dias da semana reais e dias de troca de cidade a partir de `trip_legs` e `selectedHotels`.
2. **Fontes reais gratuitas:** consulta `wikidata-client.ts` (clássicos ordenados por relevância e locais temáticos de interesse), `wikivoyage-client.ts` (seções `See` e `Eat` com orçamento independente) e `osm-dining-client.ts`, com cache de 90 dias em `destination_guides_cache`.
3. **Estruturação em lotes progressivos:** gera roteiros em lotes de até 3 dias evitando timeouts, passa pelo guardrail determinístico `sanitizeGeneratedDays` e valida cada parada/restaurante no Porteiro de Existência (`existence-gate.ts`). Locais não confirmados em fontes reais recebem selo transparente `unverified_ai` (`"Sugestão da IA, conferir no Maps"`).
4. **Regressão automatizada:** `npm run eval:itinerary` executa os 4 cenários Golden (`paris-classics`, `london-psychology`, `montevideo-punta-legs`, `next-trip-juiz-de-fora`) garantindo zero alucinações e zero emojis Unicode.

### 4.4 Mapa Leaflet, Aba `Essenciais` & OSRM
- Mapa carregado apenas no cliente (`dynamic(..., { ssr: false })`) com tiles gratuitos **Esri World Street Map** (Modo Claro) e **Esri World Dark Gray Base + Reference** (Modo Escuro), zero API key e zero marca d'água, com fallback automático para **OpenStreetMap**.
- No mobile (`390x844`), a lista lateral `map-stop-rail` fica oculta para não duplicar o bottom sheet arrastável (`peek` / `half` / `full`), mantendo `touch-action: pan-y` até tocar em **"Mover mapa"**.
- A aba **Essenciais** combina dados determinísticos por país (`country-essentials.ts` com bandeiras SVG reais), previsão Open-Meteo, aviso pré-embarque dispensável (`Marcar como lido` limpando o indicador terracota na aba), Lista de Mala, Reservas e Trajetos reais enriquecidos por `osrm-client.ts` (com fallback geodésico silencioso quando não há rota terrestre).

### 4.5 Passaporte, SEO Técnico, OpenGraph & LGPD
- **Passaporte (`/passport`):** mapa mundial vetorial (`world-atlas` + `topojson-client`), carimbos com bandeiras SVG reais (`CountryFlag`), exclusão simétrica e exportação de sticker transparente estilo Strava para Stories.
- **Landing & Legal:** Landing pública em `/` (usuários autenticados redirecionam para `/trips`), `/privacidade` (LGPD, AES-256-GCM, RLS, sem cookies de anúncio) e `/termos`.
- **SEO & OG:** `src/app/robots.ts` (`/robots.txt` liberando rotas públicas e bloqueando rotas privadas), `src/app/sitemap.ts` (`/sitemap.xml`), `src/app/opengraph-image.tsx` (`/opengraph-image`, 1200x630 PNG dinâmico), `JSON-LD` `WebApplication` e metadata canônica por rota.

---

## 5. PWA Offline & Deploy (Vercel + Fallback Netlify)

- **PWA:** `src/app/manifest.ts` (`/manifest.webmanifest`), `public/sw.js` (app shell + `/demo` + `/offline`, sem cachear `/api/*`) e espelhamento da Carteira ativa em `localStorage` via `useOfflineWalletSync`.
- **Deploy Principal (Vercel):** push na `main` dispara deploy automático na Vercel, com `vercel.json` agendando o cron diário `GET /api/cron/daily-pulse` às `11:00 UTC`. `netlify.toml` permanece versionado como alternativa de hospedagem.
