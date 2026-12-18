# Grounded Travel Curation (Project 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade ViTrip's itinerary generator, Next Trip suggestions, and audit revalidation into a 100% free (`R$ 0`, zero billing) grounded travel curator backed by Wikivoyage + Gemini `googleSearch` grounding, strict anti-filler guardrails, verified Wikipedia/Wikimedia landmark photos, clickable sources, and safe regeneration (`replace_all` / `replace_day`).

**Architecture:** Hexagonal two-stage curation pipeline: (1) open data gathering (`WikivoyageClient` + Gemini `googleSearch` grounding extracting real `groundingChunks` URLs, with transparent `degraded` fallback if web search fails), (2) strict structured JSON synthesis with deterministic post-AI guardrails (`itinerary-guardrails.ts` stripping hotels/terminals and separating bars/restaurants into dining), and (3) parallel verified photo enrichment (`WikimediaPhotoClient`, exact-title + coordinate/type guardrails) + coastal coordinate refinement before persisting to Supabase with additive columns and `isMissingColumnError` fallbacks.

**Tech Stack:** Next.js 15 App Router, TypeScript, Tailwind CSS v4, `@google/genai` (`tools: [{ googleSearch: {} }]`), Supabase Postgres + RLS, Wikimedia/Wikivoyage/Wikipedia public REST APIs, `tsx --test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-18-grounded-travel-curation-design.md`

## Global Constraints
- Zero billing / zero credit card: use only existing `GEMINI_API_KEY` and keyless public APIs (`wikivoyage.org`, `wikipedia.org`, `commons.wikimedia.org`, `photon.komoot.io`).
- Serverless budget: `maxDuration = 60` on Vercel routes; total pipeline must complete under 45s with bounded timeouts (3.5s Wikivoyage, 3s per photo, max concurrency 4).
- Hexagonal boundaries: `npm run arch:check` must pass (zero `src/infrastructure` imports inside `src/domain` or `src/application`, zero mojibake, zero secrets).
- Never invent URLs or show unverified/unrelated photos; omit `imageUrl` cleanly when no exact verified match exists.
- Additive Supabase migration with RLS intact + `isMissingColumnError` fallback in `SupabaseItineraryRepository`.
- `MOCK_AI=true` and `/demo` remain 0-token with realistic Wikimedia photos and real Wikivoyage/Wikipedia sources.

## Review Focus
1. **Multi-city hotel/terminal filler leakage** (e.g., *Smart Hotel Montevideo*, *Terminal Tres Cruces*, *Hotel Romimar*) -> pinned by unit tests in `src/domain/itinerary-guardrails.test.ts`.
2. **Bar/restaurant leaking into attractions while keeping cultural markets** (e.g., *Bar Fun Fun* demoted to dining while *Mercado del Puerto* remains an attraction) -> pinned by unit tests in `src/domain/itinerary-guardrails.test.ts`.
3. **Wrong Wikimedia photo match** (e.g., city-wide article photo, `.svg` map/logo, or album cover like *Bodega Bouza*) -> pinned by unit tests in `src/infrastructure/places/wikimedia-photo-client.test.ts`.
4. **Search Grounding quota/failure degradation** (returns `degraded: true` + `degradedReason` without fake URLs) -> pinned by unit tests in `src/application/phase3-use-cases.test.ts`.
5. **`replace_day` preserving visited & manual stops and `replace_all` replacing only after successful generation** -> pinned by unit tests in `src/application/phase3-use-cases.test.ts`.

---

### Task 1: Domain Contracts, Anti-Filler Guardrails & Additive Migration
**Files:**
- Create: `src/domain/itinerary-guardrails.ts`
- Create: `src/domain/itinerary-guardrails.test.ts`
- Create: `supabase/migrations/202612180001_phase7_grounded_curation_photos_sources.sql`
- Modify: `src/domain/itinerary.ts`, `src/domain/ai.ts`, `src/domain/next-trip.ts`, `src/application/phase3-schemas.ts`, `src/application/phase4-schemas.ts`

- [ ] Extend domain types with `sources`, `imageUrl`, `imageAttribution`, `personaMatch`, `whyRecommended`, `degraded`, `degradedReason`, `mode` (`fill_missing | replace_all | replace_day`).
- [ ] Implement `sanitizeGeneratedDays`, `extractGroundingSources`, and `filterSourcesForCity` in `src/domain/itinerary-guardrails.ts`.
- [ ] Write & pass unit tests covering hotel/terminal removal, bar demotion vs cultural market preservation, deduplication, and source extraction/filtering.
- [ ] Write additive SQL migration `supabase/migrations/202612180001_phase7_grounded_curation_photos_sources.sql`.

### Task 2: Free Open Data Clients (Wikivoyage & Wikimedia Verified Photos)
**Files:**
- Create: `src/infrastructure/places/wikivoyage-client.ts`
- Create: `src/infrastructure/places/wikimedia-photo-client.ts`
- Create: `src/infrastructure/places/wikimedia-photo-client.test.ts`

- [ ] Implement `fetchWikivoyageCityGuides(destination, country, { isMock })` with 3.5s timeout, `pt` -> `en` fallback, section extraction (`Ver/See`, `Fazer/Do`, `Comer/Eat`), and 4,000-char cap.
- [ ] Implement `verifyWikimediaPhotoCandidate` (pure validator) + `enrichItineraryWithVerifiedPhotos` + `fetchVerifiedPlacePhoto` using exact Wikipedia title lookup (`pt` -> `es` -> `en`), coordinate proximity check (<= 25 km), city-article rejection, and non-photo MIME/extension rejection.
- [ ] Write & pass unit tests for photo candidate validation (rejects `.svg`, album/logo filenames, city-level mismatch, > 25 km mismatch; accepts valid landmark `.jpg`/`.jpeg`).

### Task 3: Grounded 2-Stage Gemini Adapter & Realistic Mock Adapter
**Files:**
- Modify: `src/infrastructure/ai/gemini-ai-adapter.ts`
- Modify: `src/infrastructure/ai/mock-ai-adapter.ts`
- Modify: `src/infrastructure/ai/mock-next-trip-catalog.ts`
- Modify: `src/mocks/demo-trip.ts`

- [ ] Implement `runGroundedResearch(prompt, timeoutMs)` using `tools: [{ googleSearch: {} }]` + `extractGroundingSources`, degrading transparently when unavailable.
- [ ] Upgrade `generateItinerary`, `suggestNextTrips`, and `auditItinerary` to use 2-stage grounded curation, personas research, strict anti-filler prompts, and real sources.
- [ ] Upgrade `MockAiAdapter`, `mock-next-trip-catalog.ts`, and `demo-trip.ts` with verified Wikimedia Commons photos, `whyRecommended`, `personaMatch`, and real Wikivoyage/Wikipedia sources.

### Task 4: Repository, Use-Cases (`replace_all` / `replace_day`) & API Routes
**Files:**
- Modify: `src/infrastructure/supabase/itinerary-repository.ts`
- Modify: `src/application/phase3-use-cases.ts`
- Modify: `src/application/phase3-use-cases.test.ts`
- Modify: `src/application/phase4-use-cases.ts`
- Modify: `src/app/api/trips/[id]/generate-itinerary/route.ts`
- Modify: `src/app/api/next-trip/route.ts`
- Modify: `src/app/api/trips/[id]/audit/route.ts`

- [ ] Persist & read `sources`, `imageUrl`, `imageAttribution`, `personaMatch`, `whyRecommended` in `SupabaseItineraryRepository` with `isMissingColumnError` fallback; add `updateDay` and `removeUnvisitedAiAttractionsInDay`.
- [ ] Implement `mode: "fill_missing" | "replace_all" | "replace_day"` + `targetDayNumber` in `generateAndPersistItinerary`, applying `sanitizeGeneratedDays` + photo enrichment + coastal refinement BEFORE mutating DB.
- [ ] Add unit tests proving `replace_day` keeps visited/manual stops, `replace_all` leaves DB intact on generation error, and `degraded` propagates cleanly.
- [ ] Wire `WikivoyageClient` + `WikimediaPhotoClient` + `mode` body parsing in API routes.

### Task 5: Editorial UI for Verified Photos, Clickable Sources, Degraded Banner & Regeneration
**Files:**
- Modify: `src/components/itinerary/DayItineraryMapView.tsx`
- Modify: `src/components/trips/TripItineraryTab.tsx`
- Modify: `src/components/next-trip/NextTripOptionCard.tsx`
- Modify: `src/components/next-trip/NextTripPanel.tsx`
- Modify: `src/components/demo/DemoTripExplorer.tsx`
- Modify: `src/components/trips/TripDetailClient.tsx`

- [ ] Show verified editorial photo banner on attraction cards (omitted cleanly when `imageUrl` is null), `personaMatch` highlight, `whyRecommended` in dining items, and collapsible `Fontes consultadas (N)` per day.
- [ ] Add 2-step `ConfirmActionButton` for `Refazer roteiro` (`replace_all`) and `Refazer este dia` (`replace_day`) plus transparent degraded-mode banner.
- [ ] Show verified destination photo, collapsible `Fontes da pesquisa (N)`, and degraded notice in `NextTripOptionCard` / `NextTripPanel`.

### Task 6: Apply Remote Migration, Full Verification & Continuity Commit
- [ ] Apply `202612180001_phase7_grounded_curation_photos_sources.sql` on remote Supabase project `ViTrip` (`vposrdiuzpqubinjvcra`) via `supabase_mcp`.
- [ ] Run `arch:check`, `tsc --noEmit`, `next lint`, `tsx --test`, `impeccable detect --json --changed`, `next build`, and Playwright visual QA (`390x844` + `1280x800`) inspecting screenshots of verified photos & clickable sources.
- [ ] Update `CONTINUITY.md` (ADR-019) and commit cleanly.
