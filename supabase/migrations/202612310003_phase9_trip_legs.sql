-- Phase 9 (Issue #5): Multi-destination trip legs (Eurotrip / multi-city trips)
-- Strictly additive & idempotent migration.
-- Inherits existing strict RLS policies on public.trips (auth.uid() = user_id).

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS trip_legs jsonb DEFAULT NULL;

COMMENT ON COLUMN public.trips.trip_legs IS
  'Ordered JSON array of trip legs: [{ city, country, countryCode, startDate, endDate, latitude, longitude }]. NULL for legacy single-destination trips.';
