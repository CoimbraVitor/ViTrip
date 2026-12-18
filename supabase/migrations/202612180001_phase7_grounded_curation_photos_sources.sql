-- ViTrip Phase 7 — Grounded Travel Curation: Verified Photos, Clickable Sources & Persona/Dining Context
-- Additive-only migration (safe to apply without downtime; existing RLS policies cover new columns automatically).

ALTER TABLE public.itinerary_days
  ADD COLUMN IF NOT EXISTS sources jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.attractions
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS image_attribution text,
  ADD COLUMN IF NOT EXISTS persona_match text;

ALTER TABLE public.dining_recommendations
  ADD COLUMN IF NOT EXISTS why_recommended text NOT NULL DEFAULT '';
