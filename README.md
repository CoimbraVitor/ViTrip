# ViTrip — Full-Stack AI Travel Companion PWA

A mobile-first travel planning and companion **Progressive Web App (PWA)** built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **Supabase** (PostgreSQL, Auth, Row Level Security, `pgvector`), and **Gemini AI**.

**[Live Demo](https://vi-trip.vercel.app)** · **[Interactive Demo Mode (No Login Required)](https://vi-trip.vercel.app/demo)** · **[Architecture Blueprint](./docs/ARCHITECTURE.md)**

---

## Why This Project Exists

Most travel planners scatter vouchers, hotel quotes, maps, and itineraries across PDFs, spreadsheets, and chat threads—and break the moment you lose signal at an airport. **ViTrip** consolidates the entire trip lifecycle into an offline-resilient, multi-tenant web app with grounded AI assistance, strict cost/security guardrails, and clean hexagonal boundaries.

## Key Engineering Highlights

- **Hexagonal Architecture (Ports & Adapters) with Automated Gate:** `src/domain/` stays decoupled from framework and infrastructure code, enforced automatically via `npm run arch:check` (`scripts/arch-check.mjs`).
- **PDF Voucher RAG (`pgvector` + Local Parsing):** Extracts text locally from flight/hotel/ticket PDFs (`unpdf`), stores vector chunks in PostgreSQL (`pgvector`), and retrieves scoped context (`trip_id` + `user_id`) via SQL RPC (`match_document_chunks`) for cited natural-language Q&A.
- **Grounded AI Curation & Deterministic Guardrails:** Combines Gemini structured JSON output + `Zod` schema validation + domain guardrails (`src/domain/itinerary-guardrails.ts`) + external place/photo grounding (Wikivoyage, OpenStreetMap, Wikimedia) and on-demand execution with **idempotency protection**.
- **Security & Multi-Tenant Isolation:**
  - Mandatory **Supabase Row Level Security (RLS)** (`auth.uid() = user_id`) across 8 versioned SQL migrations (`supabase/migrations/`).
  - **BYOK (Bring Your Own Key)** support storing user Gemini API keys encrypted at rest with **AES-256-GCM** (`src/infrastructure/security/crypto.ts`).
  - Authenticated daily cron job (`/api/cron/daily-pulse`, `Authorization: Bearer <CRON_SECRET>`) refreshing BRL exchange rates and Open-Meteo forecasts.
- **Offline-First Travel Wallet & Interactive Maps:** Custom Service Worker (`public/sw.js`) + local wallet sync keep boarding passes, hotel addresses, and insurance readable offline; client-side Leaflet maps display numbered day routes with Google Maps and Uber deep links.
- **Zero-Cost Demo & Automated Tests:** Dedicated `/demo` route + `MOCK_AI=true` adapter run the full UI and QA suite at zero AI token cost, backed by **75 unit tests** (`npm test`).

## System Architecture

```mermaid
flowchart LR
    UI["Next.js 15 App Router & PWA UI (React 19, Tailwind v4, Leaflet)"] --> APP["Application Layer (Use Cases + Zod)"]
    APP --> DOM["Domain Layer (Entities, Guardrails, Ports)"]
    INFRA["Infrastructure Layer (Adapters)"] --> DOM
    INFRA --> SB["Supabase (Auth, Postgres + RLS, pgvector, Storage)"]
    INFRA --> AI["Gemini API (Structured JSON, Grounding, BYOK AES-256-GCM)"]
    INFRA --> PDF["Local PDF Text Extractor (unpdf)"]
    INFRA --> EXT["External Data (Open-Meteo, Exchange Rates, OSM, Wikimedia)"]
    INFRA --> MOCK["Mock AI & Synthetic Demo Fixtures (0 tokens)"]
```

For full data modeling (ER diagrams), security decisions, and flow details, see [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend & PWA** | Next.js 15 (App Router), React 19, TypeScript 5.8, Tailwind CSS v4, Leaflet, Lucide, Service Worker |
| **Backend & Database** | Next.js Route Handlers, Supabase (PostgreSQL, Auth SSR, Storage, RLS, `pgvector`), Zod |
| **Applied AI** | `@google/genai` (Gemini API), `pgvector` RAG, Local PDF parsing (`unpdf`), AES-256-GCM BYOK encryption |
| **Quality & Ops** | `tsx --test` (75 unit tests), `scripts/arch-check.mjs` (hexagonal boundary gate), Playwright, ESLint, Vercel Cron |

## Project Structure

```text
.
├── docs/
│   └── ARCHITECTURE.md          # Architecture blueprint, ER model, security & AI flows
├── scripts/
│   └── arch-check.mjs           # Automated hexagonal boundary check
├── supabase/
│   └── migrations/              # 8 versioned SQL migrations (RLS + pgvector + pulse tables)
├── src/
│   ├── domain/                  # Pure entities, value objects, guardrails, ports & unit tests
│   ├── application/             # Use cases & Zod validation schemas
│   ├── infrastructure/          # Supabase repos, Gemini/Mock AI adapters, PDF parser, crypto/security
│   ├── app/                     # Next.js App Router pages, API Route Handlers & PWA manifest
│   ├── components/              # Mobile-first UI components, Leaflet maps, RAG tab & Travel Wallet
│   └── mocks/                   # Synthetic demo trip fixtures (zero-token demo mode)
└── public/
    └── sw.js                    # Service Worker for offline shell & Travel Wallet resilience
```

## Running Locally

You can explore the full experience locally in **zero-cost demo mode** without configuring external API keys:

```bash
# 1. Clone and install dependencies
git clone https://github.com/CoimbraVitor/ViTrip.git
cd ViTrip
npm install

# 2. Copy environment template (MOCK_AI=true is enabled by default)
cp .env.example .env.local

# 3. Run checks and unit tests
npm run arch:check
npm test

# 4. Start development server
npm run dev
```

Open `http://localhost:3000/demo` for the interactive synthetic demo, or fill in your Supabase and Gemini credentials in `.env.local` (see `.env.example`) to run with live persistence and AI.
