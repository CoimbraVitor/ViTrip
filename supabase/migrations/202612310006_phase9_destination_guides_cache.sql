-- ============================================================================
-- ViTrip — Phase 9 (Issue #9) Destination Guides Cache & Engine v2 Metadata
-- Strictly additive & idempotent migration with RLS.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.destination_guides_cache (
  destination_key text PRIMARY KEY,
  city text NOT NULL,
  country text NOT NULL,
  classics jsonb NOT NULL DEFAULT '[]'::jsonb,
  eat_guide text,
  see_guide text,
  sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '90 days')
);

CREATE INDEX IF NOT EXISTS idx_destination_guides_cache_expires
  ON public.destination_guides_cache (expires_at);

ALTER TABLE public.destination_guides_cache ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'destination_guides_cache'
      AND policyname = 'destination_guides_cache_select_authenticated'
  ) THEN
    CREATE POLICY "destination_guides_cache_select_authenticated"
      ON public.destination_guides_cache FOR SELECT
      USING (auth.role() = 'authenticated');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'destination_guides_cache'
      AND policyname = 'destination_guides_cache_insert_authenticated'
  ) THEN
    CREATE POLICY "destination_guides_cache_insert_authenticated"
      ON public.destination_guides_cache FOR INSERT
      WITH CHECK (auth.role() = 'authenticated');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'destination_guides_cache'
      AND policyname = 'destination_guides_cache_update_authenticated'
  ) THEN
    CREATE POLICY "destination_guides_cache_update_authenticated"
      ON public.destination_guides_cache FOR UPDATE
      USING (auth.role() = 'authenticated')
      WITH CHECK (auth.role() = 'authenticated');
  END IF;
END $$;

-- Additive verification & gastronomy detail columns (gracefully optional in repositories)
ALTER TABLE public.attractions
  ADD COLUMN IF NOT EXISTS verification_status text DEFAULT 'verified';

ALTER TABLE public.dining_recommendations
  ADD COLUMN IF NOT EXISTS verification_status text DEFAULT 'verified';

ALTER TABLE public.dining_recommendations
  ADD COLUMN IF NOT EXISTS closed_day text DEFAULT NULL;

ALTER TABLE public.dining_recommendations
  ADD COLUMN IF NOT EXISTS reservation_tip text DEFAULT NULL;

COMMENT ON TABLE public.destination_guides_cache IS
  'Shared 90-day cache of verified Wikidata classics and Wikivoyage See/Eat excerpts per destination.';
