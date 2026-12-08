-- ============================================================================
-- ViTrip — Phase 6: Daily Pulse (Exchange Rates + Trip Weather Cache)
-- Keeps Supabase active via daily Vercel Cron while delivering live travel
-- currency rates (vs BRL) and cached 16-day Open-Meteo forecasts per trip.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. exchange_rates (Shared market reference rates vs BRL — non-PII)
--    Written server-side by Vercel Cron (service_role); read by authenticated users.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exchange_rates (
  code text PRIMARY KEY CHECK (code ~ '^[A-Z]{3}$'),
  base_currency text NOT NULL DEFAULT 'BRL' CHECK (base_currency ~ '^[A-Z]{3}$'),
  rate_to_brl numeric(14, 6) NOT NULL CHECK (rate_to_brl > 0),
  source text NOT NULL DEFAULT 'awesomeapi' CHECK (source IN ('awesomeapi', 'open_er_api', 'mock')),
  fetched_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.exchange_rates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exchange_rates_select_authenticated" ON public.exchange_rates;
CREATE POLICY "exchange_rates_select_authenticated"
  ON public.exchange_rates FOR SELECT
  USING (auth.role() = 'authenticated');

DROP TRIGGER IF EXISTS trg_exchange_rates_updated_at ON public.exchange_rates;
CREATE TRIGGER trg_exchange_rates_updated_at
  BEFORE UPDATE ON public.exchange_rates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. trip_weather_cache (User-scoped Open-Meteo forecast snapshots per trip)
--    Strict RLS by auth.uid() = user_id; refreshed daily by cron (service_role).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trip_weather_cache (
  trip_id uuid PRIMARY KEY REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  destination text NOT NULL,
  latitude double precision,
  longitude double precision,
  source text NOT NULL DEFAULT 'open_meteo' CHECK (source IN ('open_meteo', 'seasonal_estimate', 'mock')),
  summary_text text NOT NULL DEFAULT '',
  has_severe_weather boolean NOT NULL DEFAULT false,
  daily_forecast jsonb NOT NULL DEFAULT '[]'::jsonb,
  fetched_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_trip_weather_cache_user
  ON public.trip_weather_cache (user_id, fetched_at DESC);

ALTER TABLE public.trip_weather_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "trip_weather_cache_select_own" ON public.trip_weather_cache;
CREATE POLICY "trip_weather_cache_select_own"
  ON public.trip_weather_cache FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "trip_weather_cache_insert_own" ON public.trip_weather_cache;
CREATE POLICY "trip_weather_cache_insert_own"
  ON public.trip_weather_cache FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "trip_weather_cache_update_own" ON public.trip_weather_cache;
CREATE POLICY "trip_weather_cache_update_own"
  ON public.trip_weather_cache FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "trip_weather_cache_delete_own" ON public.trip_weather_cache;
CREATE POLICY "trip_weather_cache_delete_own"
  ON public.trip_weather_cache FOR DELETE
  USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trg_trip_weather_cache_updated_at ON public.trip_weather_cache;
CREATE TRIGGER trg_trip_weather_cache_updated_at
  BEFORE UPDATE ON public.trip_weather_cache
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
