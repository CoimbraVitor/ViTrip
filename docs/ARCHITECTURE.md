# ViTrip — Architecture Blueprint

Documentação viva da arquitetura técnica, modelo de dados, fluxos de IA/RAG e estratégia de deploy do **ViTrip**.

---

## 1. Visão Geral & Arquitetura Hexagonal

O **ViTrip** utiliza **Arquitetura Hexagonal (Ports & Adapters)** sobre **Next.js (App Router) + TypeScript + Tailwind CSS**, com backend **Supabase** e IA **Gemini API** executada exclusivamente no servidor.

```mermaid
flowchart LR
    UI["Next.js App Router & UI (Mobile-First PWA)"] --> APP["Application Layer (Use Cases + Zod)"]
    APP --> DOM["Domain Layer (Entities, Rules, Ports)"]
    INFRA["Infrastructure Layer (Adapters)"] --> DOM
    INFRA --> SB["Supabase (Auth, Postgres+RLS, pgvector, Storage)"]
    INFRA --> AI["Gemini API (JSON Schema, Grounding, Embeddings)"]
    INFRA --> PDF["Local PDF Text Extractor"]
    INFRA --> MOCK["Mock AI & Demo Fixtures (0 tokens)"]
```

### Estrutura de Pastas Planejada

```text
.
├── .agent/
│   ├── rules/
│   │   ├── vitrip-domain-standards.md
│   │   └── ai-grounding-rag.md
│   └── workflows/
│       └── dev-qa-loop.md
├── docs/
│   └── ARCHITECTURE.md
├── scripts/
│   └── arch-check.mjs                # Portão automatizado de fronteiras hexagonais
├── supabase/
│   └── migrations/                   # SQL versionado (RLS + pgvector)
├── src/
│   ├── domain/                       # ZERO deps externas (entidades, VOs, interfaces de ports)
│   ├── application/                  # Casos de uso + schemas Zod
│   ├── infrastructure/
│   │   ├── supabase/                 # Clients (server/browser/middleware) & Repositories
│   │   ├── ai/                       # GeminiAdapter, MockAiAdapter, BYOK key resolver
│   │   ├── pdf/                      # Extração local de texto + normalização + fallback OCR
│   │   └── security/                 # Criptografia AES-256-GCM para BYOK
│   ├── app/                          # App Router (rotas, layouts, Route Handlers /api/*)
│   ├── components/                   # Componentes UI WCAG AA + Leaflet Map (ssr: false)
│   └── mocks/
│       └── demo-trip.ts              # Fixture 100% fictício (Lisboa & Sintra — 4 dias)
├── CONTINUITY.md
├── .env.example
└── .gitignore
```

---

## 2. Identidade Visual & Mobile-First (WCAG AA)

- **Primária (Azul Petróleo):** `#0F4C5C`
- **Destaque / Ação (Terracota):** `#E36414`
- **Fundo da Página (Areia Clara):** `#F8F9FA`
- **Superfície / Cards:** `#FFFFFF` (bordas `#E2E8F0`)
- **Texto Principal:** `#0F172A`
- **Viewports Alvo:** Mobile `390x844` (prioritário, uso em rua sob luz solar) e Desktop `1280x800`.

---

## 3. Modelo de Dados (Supabase PostgreSQL + `pgvector` + RLS)

Todas as tabelas possuem `user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` (ou relação direta com uma entidade de `user_id`) e **Row Level Security (RLS) obrigatório** garantindo isolamento multi-tenant estrito via `auth.uid() = user_id`.

```mermaid
erDiagram
    user_settings ||--o{ trips : owns
    traveler_profiles ||--o{ trip_travelers : linked_to
    trips ||--o{ trip_travelers : includes
    trips ||--o{ trip_hotel_options : has_options
    trips ||--o{ trip_flights : has_flights
    trips ||--o{ itinerary_days : has_days
    itinerary_days ||--o{ attractions : contains
    attractions ||--o{ dining_recommendations : nearby_food
    trips ||--o{ trip_alerts : has_alerts
    trips ||--o{ trip_documents : has_pdfs
    trip_documents ||--o{ document_chunks : vectorized_into
    user_settings ||--o{ next_trip_suggestions : generates
```

### Tabelas Planejadas (por Fase)

#### Fase 1 (`v0.1.0`) — Fundação & Carteira de Viagem
- **`user_settings`**: Preferências do usuário e chave BYOK criptografada (`encrypted_gemini_key`, `key_last4`, `updated_at`).
- **`trips`**: `id`, `user_id`, `title`, `destination`, `country`, `start_date`, `end_date`, `status` (`planning`, `confirmed`, `completed`), `insurance_provider`, `insurance_policy_number`, `insurance_phone`, `agency_name`, `agency_contact`, `agency_phone`, `notes`, `created_at`, `updated_at`.
- **`trip_hotel_options`**: `id`, `trip_id`, `user_id`, `option_label` (`A`, `B`, `C`...), `hotel_name`, `address`, `latitude`, `longitude`, `check_in`, `check_out`, `price_total`, `currency`, `meal_plan`, `notes`, `is_selected` (constraint parcial única: no máximo 1 `is_selected = true` por `trip_id`).
- **`trip_flights`**: `id`, `trip_id`, `user_id`, `direction` (`outbound`, `return`, `connection`), `airline`, `flight_number`, `departure_airport`, `arrival_airport`, `departure_at`, `arrival_at`, `baggage_allowance`, `booking_reference`.

#### Fase 2 (`v0.2.0`) — Personas, Mapa & Alimentação
- **`traveler_profiles`**: `id`, `user_id`, `name`, `age`, `profession_interests`, `mobility_level` (`low_effort`, `moderate`, `high`), `mobility_notes`, `dietary_preferences`, `created_at`.
- **`trip_travelers`**: Tabela associativa (`trip_id`, `traveler_id`, `user_id`).
- **`itinerary_days`**: `id`, `trip_id`, `user_id`, `day_number`, `date`, `title`, `summary`.
- **`attractions`**: `id`, `itinerary_day_id`, `trip_id`, `user_id`, `order_index`, `name`, `description`, `best_time_to_visit`, `curiosities`, `physical_effort_warning`, `latitude`, `longitude`, `address`, `source` (`manual`, `agency_pdf`, `ai`).
- **`dining_recommendations`**: `id`, `attraction_id`, `trip_id`, `user_id`, `name`, `category` (`fast_food`, `cost_benefit`, `must_try`), `specialty`, `price_range`, `walking_minutes`, `latitude`, `longitude`, `address`.

#### Fase 3 (`v0.3.0`) — IA Auditora, Documentos & RAG (`pgvector`)
- **`trip_alerts`**: `id`, `trip_id`, `user_id`, `category` (`seasonal`, `event`, `mobility`, `persona`, `logistics`), `severity` (`info`, `warning`, `critical`), `title`, `description`, `recommendation`, `sources` (JSONB com citações do Google Search Grounding), `created_at`.
- **`trip_documents`**: `id`, `trip_id`, `user_id`, `file_name`, `storage_path`, `doc_type` (`itinerary_pdf`, `quote_pdf`, `voucher`, `insurance`, `other`), `extraction_mode` (`local_text`, `ocr_fallback`), `char_count`, `indexed_at`.
- **`document_chunks`**: `id`, `document_id`, `trip_id`, `user_id`, `chunk_index`, `content`, `metadata` (JSONB), `embedding vector(768)` + índice HNSW/IVFFlat + função RPC `match_document_chunks(query_embedding, match_trip_id, match_threshold, match_count)` com checagem `auth.uid() = user_id`.

#### Fase 4 (`v0.4.0`) — Próxima Viagem & PWA
- **`next_trip_suggestions`**: `id`, `user_id`, `traveler_ids` (`uuid[]`), `constraints` (JSONB: orçamento, sem carro, duração, etc.), `suggestions` (JSONB validado por Zod com 3 destinos, melhores datas e justificativa), `created_at`.

---

## 4. Fluxos Críticos de Engenharia

### 4.1 Autenticação & Modo Demonstração
- Supabase Auth com `@supabase/ssr` (cookies HTTP-only) e validação obrigatória via `supabase.auth.getUser()` em middleware, Server Components e Route Handlers.
- Botão **"Ver Demonstração"** no login redireciona para rota `/demo` (ou ativa contexto demo local) carregando `src/mocks/demo-trip.ts` (Lisboa & Sintra — 4 dias) sem autenticação e sem consumo de tokens.

### 4.2 Mapas Leaflet & Deep-Links
- Componente de mapa carregado exclusivamente via `next/dynamic(..., { ssr: false })`.
- Tiles gratuitos OpenStreetMap com atribuição correta.
- Mobile scroll protection: no viewport `390x844`, arrastar com um dedo não deve aprisionar o usuário no mapa (controle explícito de interação / altura adequada).
- Deep-links por atração/restaurante:
  - Google Maps: `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>`
  - Uber: `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=<lat>&dropoff[longitude]=<lng>&dropoff[nickname]=<name>`

### 4.3 Pipeline de IA Econômica & RAG
1. **PDF → Texto Local:** `pdf-parse` / `pdfjs-dist` extrai e limpa texto. Apenas se `< 80` caracteres úteis, recorre ao PDF bruto (OCR).
2. **Estruturação + Grounding:** Gemini API com `responseSchema` estrito + `googleSearch` (na auditoria) + validação Zod → persistência imediata no Postgres.
3. **Chat RAG:** Consulta `match_document_chunks` (top 4–6 trechos) filtrada por `trip_id` + `user_id` → resposta enxuta com citações.
4. **Modo `MOCK_AI=true`:** Curto-circuita todas as chamadas externas via `MockAiAdapter` para QA e testes com custo zero.

---

## 5. PWA Offline & Deploy (Netlify)

- **PWA (Fase 4 — Entregue):**
  - `src/app/manifest.ts` (`/manifest.webmanifest`, `theme_color: #0F4C5C`, `display: standalone`).
  - `public/sw.js` (Service Worker cacheando app shell, `/demo`, `/offline`, ícones e assets estáticos; network-first com fallback offline para navegações; nunca cacheia mutações nem `/api/*`).
  - `src/app/offline/page.tsx` + `src/components/pwa/PwaRegistrar.tsx`: espelha automaticamente a última Carteira de Viagem (`OFFLINE_WALLET_STORAGE_KEY`) no dispositivo para acesso instantâneo sem internet (voos, hotel selecionado, seguro e agência).
- **Deploy Netlify (Preparado):**
  - `netlify.toml` configurado com `@netlify/plugin-nextjs`, Node 22, `Cache-Control: no-cache` para `/sw.js` e headers de segurança (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`).
  - Checklist completo de produção em [`docs/NETLIFY_DEPLOY_CHECKLIST.md`](./NETLIFY_DEPLOY_CHECKLIST.md).
  - Variáveis de ambiente configuradas no painel da Netlify (nunca versionadas no Git); `MOCK_AI=false` em produção com suporte a BYOK.
