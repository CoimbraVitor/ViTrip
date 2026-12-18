<!-- impeccable:product-schema 1 -->

# ViTrip — Product Truth

## What ViTrip Is
ViTrip is a **mobile-first Brazilian travel companion PWA** built with Next.js App Router, Tailwind CSS v4, Supabase (Postgres + Auth + `pgvector`), and Gemini AI (BYOK / on-demand). It helps solo travelers, couples, and small families organize real trips from planning to boarding — with an offline-ready Travel Wallet, multi-city hotel quote comparison in BRL, day-by-day interactive itinerary & map, traveler personas (age, mobility, dietary needs), PDF voucher RAG, and structured "Next Trip" destination suggestions.

## Core User & Context
- **Primary user:** Brazilian travelers organizing national or international trips (e.g., Europe, Mercosur, Serra/interior trips) who consult their itinerary on mobile while walking through a city, often with intermittent roaming or offline in airports/trains.
- **Language:** Portuguese (`pt-BR`), BRL (`R$`) as the baseline currency for cost comparisons.
- **Key real-world tasks:**
  1. Check boarding passes, locator codes, insurance policy, and hotel addresses offline in seconds.
  2. Compare multiple hotel options per city/stay group and convert quotes to BRL using daily exchange rates.
  3. Follow a day-by-day itinerary that respects traveler mobility and shows where each stop is relative to the selected hotel.
  4. Upload PDF vouchers (flights, hotels, tickets) and ask natural-language questions over them via local PDF parsing + `pgvector` RAG.
  5. Explore 3 concrete "Next Trip" ideas tailored to origin city, budget, car/no-car preference, and duration, with Google Maps links and approximate costs.

## Non-Negotiable Product Rules
- **Zero automatic AI calls:** Every Gemini action (itinerary generation, revalidation, RAG chat, PDF prefill, Next Trip) runs strictly on explicit user click, protected against duplicate submissions.
- **Privacy & zero PII leaks:** Personal trip data and PDFs remain private per authenticated user (Supabase RLS). Demo mode (`/demo`) runs on synthetic data at zero AI token cost (`MOCK_AI=true`).
- **Offline resilience:** Travel Wallet data syncs to IndexedDB so flights, hotels, and insurance stay readable without signal.
- **Honest states:** No fake data disguised as live; clear indication when running in local demo simulation vs. live Gemini/Supabase.
