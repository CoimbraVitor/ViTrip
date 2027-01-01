-- Phase 9 (Issue #4): Per-trip traveler & style profile (replaces global travelers tab)
-- Strictly additive & idempotent migration.
-- Inherits existing strict RLS policies on public.trips (auth.uid() = user_id).

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS trip_profile jsonb DEFAULT NULL;

COMMENT ON COLUMN public.trips.trip_profile IS
  'Optional JSON profile for this specific trip: { companions, groupSize, ageRange, interests, pace, mobility, dietary, notes }. NULL for legacy trips.';
