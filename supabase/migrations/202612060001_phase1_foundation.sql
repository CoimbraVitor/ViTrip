-- ============================================================================
-- ViTrip — Phase 1 (v0.1.0) Foundation Migration
-- Multi-tenant schema with strict Row Level Security (RLS) by user_id
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. user_settings (BYOK encrypted key storage ready for Phase 3)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  encrypted_gemini_key text,
  key_last4 text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_settings_select_own"
  ON public.user_settings FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "user_settings_insert_own"
  ON public.user_settings FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "user_settings_update_own"
  ON public.user_settings FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "user_settings_delete_own"
  ON public.user_settings FOR DELETE
  USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trg_user_settings_updated_at ON public.user_settings;
CREATE TRIGGER trg_user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. trips (Core trip + Travel Wallet insurance & agency metadata)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  destination text NOT NULL,
  country text NOT NULL DEFAULT '',
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'planning' CHECK (status IN ('planning', 'confirmed', 'completed')),
  insurance_provider text NOT NULL DEFAULT '',
  insurance_policy_number text NOT NULL DEFAULT '',
  insurance_phone text NOT NULL DEFAULT '',
  agency_name text NOT NULL DEFAULT '',
  agency_contact text NOT NULL DEFAULT '',
  agency_phone text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT trips_valid_dates CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_trips_user_start ON public.trips (user_id, start_date DESC);

ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;

CREATE POLICY "trips_select_own"
  ON public.trips FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "trips_insert_own"
  ON public.trips FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "trips_update_own"
  ON public.trips FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "trips_delete_own"
  ON public.trips FOR DELETE
  USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trg_trips_updated_at ON public.trips;
CREATE TRIGGER trg_trips_updated_at
  BEFORE UPDATE ON public.trips
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. trip_hotel_options (Options A, B, C... with single selected option)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trip_hotel_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  option_label text NOT NULL,
  hotel_name text NOT NULL,
  address text NOT NULL DEFAULT '',
  latitude double precision,
  longitude double precision,
  check_in date,
  check_out date,
  price_total numeric(12, 2),
  currency text NOT NULL DEFAULT 'BRL',
  meal_plan text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  is_selected boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_trip_hotel_options_trip ON public.trip_hotel_options (trip_id, option_label);
CREATE UNIQUE INDEX IF NOT EXISTS idx_trip_hotel_options_trip_label
  ON public.trip_hotel_options (trip_id, option_label);
CREATE UNIQUE INDEX IF NOT EXISTS idx_trip_hotel_options_one_selected
  ON public.trip_hotel_options (trip_id)
  WHERE is_selected = true;

ALTER TABLE public.trip_hotel_options ENABLE ROW LEVEL SECURITY;

CREATE POLICY "trip_hotel_options_select_own"
  ON public.trip_hotel_options FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "trip_hotel_options_insert_own"
  ON public.trip_hotel_options FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = trip_id AND t.user_id = auth.uid()
    )
  );

CREATE POLICY "trip_hotel_options_update_own"
  ON public.trip_hotel_options FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = trip_id AND t.user_id = auth.uid()
    )
  );

CREATE POLICY "trip_hotel_options_delete_own"
  ON public.trip_hotel_options FOR DELETE
  USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trg_trip_hotel_options_updated_at ON public.trip_hotel_options;
CREATE TRIGGER trg_trip_hotel_options_updated_at
  BEFORE UPDATE ON public.trip_hotel_options
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Atomic hotel option selection respecting RLS (SECURITY INVOKER)
CREATE OR REPLACE FUNCTION public.select_trip_hotel_option(
  p_trip_id uuid,
  p_option_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.trip_hotel_options
    WHERE id = p_option_id
      AND trip_id = p_trip_id
      AND user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Hotel option not found for current user';
  END IF;

  UPDATE public.trip_hotel_options
  SET is_selected = false
  WHERE trip_id = p_trip_id
    AND user_id = auth.uid()
    AND is_selected = true
    AND id <> p_option_id;

  UPDATE public.trip_hotel_options
  SET is_selected = true
  WHERE id = p_option_id
    AND trip_id = p_trip_id
    AND user_id = auth.uid();
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. trip_flights (Flights & baggage allowance for Travel Wallet)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trip_flights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  direction text NOT NULL DEFAULT 'outbound' CHECK (direction IN ('outbound', 'return', 'connection')),
  airline text NOT NULL,
  flight_number text NOT NULL,
  departure_airport text NOT NULL,
  arrival_airport text NOT NULL,
  departure_at text NOT NULL DEFAULT '',
  arrival_at text NOT NULL DEFAULT '',
  baggage_allowance text NOT NULL DEFAULT '',
  booking_reference text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_trip_flights_trip ON public.trip_flights (trip_id, departure_at);

ALTER TABLE public.trip_flights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "trip_flights_select_own"
  ON public.trip_flights FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "trip_flights_insert_own"
  ON public.trip_flights FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = trip_id AND t.user_id = auth.uid()
    )
  );

CREATE POLICY "trip_flights_update_own"
  ON public.trip_flights FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = trip_id AND t.user_id = auth.uid()
    )
  );

CREATE POLICY "trip_flights_delete_own"
  ON public.trip_flights FOR DELETE
  USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trg_trip_flights_updated_at ON public.trip_flights;
CREATE TRIGGER trg_trip_flights_updated_at
  BEFORE UPDATE ON public.trip_flights
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
