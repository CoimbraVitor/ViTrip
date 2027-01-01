-- ============================================================================
-- ViTrip — Phase 9 (Issue #10) Trip Essentials (Packing List, Reservations, Notices)
-- Strictly additive & idempotent migration with RLS (auth.uid() = user_id)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.trip_packing_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL,
  category text NOT NULL CHECK (category IN ('documents', 'clothes', 'electronics', 'other')),
  packed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_trip_packing_items_trip_user
  ON public.trip_packing_items (trip_id, user_id, created_at ASC);

ALTER TABLE public.trip_packing_items ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'trip_packing_items'
      AND policyname = 'trip_packing_items_select_own'
  ) THEN
    CREATE POLICY "trip_packing_items_select_own"
      ON public.trip_packing_items FOR SELECT
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'trip_packing_items'
      AND policyname = 'trip_packing_items_insert_own'
  ) THEN
    CREATE POLICY "trip_packing_items_insert_own"
      ON public.trip_packing_items FOR INSERT
      WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'trip_packing_items'
      AND policyname = 'trip_packing_items_update_own'
  ) THEN
    CREATE POLICY "trip_packing_items_update_own"
      ON public.trip_packing_items FOR UPDATE
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'trip_packing_items'
      AND policyname = 'trip_packing_items_delete_own'
  ) THEN
    CREATE POLICY "trip_packing_items_delete_own"
      ON public.trip_packing_items FOR DELETE
      USING (auth.uid() = user_id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.trip_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  subtitle text,
  url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reserved')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_trip_reservations_trip_user
  ON public.trip_reservations (trip_id, user_id, created_at ASC);

ALTER TABLE public.trip_reservations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'trip_reservations'
      AND policyname = 'trip_reservations_select_own'
  ) THEN
    CREATE POLICY "trip_reservations_select_own"
      ON public.trip_reservations FOR SELECT
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'trip_reservations'
      AND policyname = 'trip_reservations_insert_own'
  ) THEN
    CREATE POLICY "trip_reservations_insert_own"
      ON public.trip_reservations FOR INSERT
      WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'trip_reservations'
      AND policyname = 'trip_reservations_update_own'
  ) THEN
    CREATE POLICY "trip_reservations_update_own"
      ON public.trip_reservations FOR UPDATE
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'trip_reservations'
      AND policyname = 'trip_reservations_delete_own'
  ) THEN
    CREATE POLICY "trip_reservations_delete_own"
      ON public.trip_reservations FOR DELETE
      USING (auth.uid() = user_id);
  END IF;
END $$;

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS essentials_notices_read_at timestamptz DEFAULT NULL;

COMMENT ON COLUMN public.trips.essentials_notices_read_at IS
  'Timestamp when the traveler marked the Essenciais pre-departure notice strip as read.';
