-- ============================================================================
-- ViTrip — Phase 4 (v0.4.0) Next Trip Suggestions Panel Migration
-- Multi-tenant schema with strict Row Level Security (RLS) by user_id
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.next_trip_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  traveler_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  constraints jsonb NOT NULL DEFAULT '{}'::jsonb,
  suggestions jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_next_trip_suggestions_user
  ON public.next_trip_suggestions (user_id, created_at DESC);

ALTER TABLE public.next_trip_suggestions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "next_trip_suggestions_select_own"
  ON public.next_trip_suggestions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "next_trip_suggestions_insert_own"
  ON public.next_trip_suggestions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "next_trip_suggestions_delete_own"
  ON public.next_trip_suggestions FOR DELETE
  USING (auth.uid() = user_id);
