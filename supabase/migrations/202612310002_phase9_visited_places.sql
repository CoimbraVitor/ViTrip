-- ============================================================================
-- ViTrip — Phase 9 (Issue #7) Visited Places / Passport Migration
-- Multi-tenant schema with strict Row Level Security (RLS) by user_id
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.visited_places (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  country_code text NOT NULL,
  country_name text NOT NULL,
  city text NOT NULL,
  visited_month smallint CHECK (visited_month BETWEEN 1 AND 12),
  visited_year smallint CHECK (visited_year BETWEEN 1900 AND 2100),
  trip_id uuid REFERENCES public.trips(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_visited_places_user_recency
  ON public.visited_places (user_id, visited_year DESC NULLS LAST, visited_month DESC NULLS LAST, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_visited_places_trip
  ON public.visited_places (trip_id)
  WHERE trip_id IS NOT NULL;

ALTER TABLE public.visited_places ENABLE ROW LEVEL SECURITY;

CREATE POLICY "visited_places_select_own"
  ON public.visited_places FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "visited_places_insert_own"
  ON public.visited_places FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "visited_places_update_own"
  ON public.visited_places FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "visited_places_delete_own"
  ON public.visited_places FOR DELETE
  USING (auth.uid() = user_id);
