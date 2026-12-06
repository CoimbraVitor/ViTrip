-- ============================================================================
-- ViTrip — Phase 2 (v0.2.0) Personas, Interactive Map & Dining Migration
-- Multi-tenant schema with strict Row Level Security (RLS) by user_id
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. traveler_profiles (Reusable traveler personas per user)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.traveler_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  age integer NOT NULL CHECK (age >= 0 AND age <= 120),
  profession_interests text NOT NULL DEFAULT '',
  mobility_level text NOT NULL DEFAULT 'moderate' CHECK (mobility_level IN ('low_effort', 'moderate', 'high')),
  mobility_notes text NOT NULL DEFAULT '',
  dietary_preferences text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_traveler_profiles_user ON public.traveler_profiles (user_id, name);

ALTER TABLE public.traveler_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "traveler_profiles_select_own"
  ON public.traveler_profiles FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "traveler_profiles_insert_own"
  ON public.traveler_profiles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "traveler_profiles_update_own"
  ON public.traveler_profiles FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "traveler_profiles_delete_own"
  ON public.traveler_profiles FOR DELETE
  USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trg_traveler_profiles_updated_at ON public.traveler_profiles;
CREATE TRIGGER trg_traveler_profiles_updated_at
  BEFORE UPDATE ON public.traveler_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. trip_travelers (Many-to-many link between trips and traveler_profiles)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trip_travelers (
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  traveler_id uuid NOT NULL REFERENCES public.traveler_profiles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (trip_id, traveler_id)
);

CREATE INDEX IF NOT EXISTS idx_trip_travelers_trip ON public.trip_travelers (trip_id);
CREATE INDEX IF NOT EXISTS idx_trip_travelers_traveler ON public.trip_travelers (traveler_id);

ALTER TABLE public.trip_travelers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "trip_travelers_select_own"
  ON public.trip_travelers FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "trip_travelers_insert_own"
  ON public.trip_travelers FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = trip_id AND t.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.traveler_profiles tp
      WHERE tp.id = traveler_id AND tp.user_id = auth.uid()
    )
  );

CREATE POLICY "trip_travelers_delete_own"
  ON public.trip_travelers FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. itinerary_days (Day-by-day trip schedule)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.itinerary_days (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day_number integer NOT NULL CHECK (day_number >= 1 AND day_number <= 90),
  date date,
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT itinerary_days_unique_day UNIQUE (trip_id, day_number)
);

CREATE INDEX IF NOT EXISTS idx_itinerary_days_trip ON public.itinerary_days (trip_id, day_number);

ALTER TABLE public.itinerary_days ENABLE ROW LEVEL SECURITY;

CREATE POLICY "itinerary_days_select_own"
  ON public.itinerary_days FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "itinerary_days_insert_own"
  ON public.itinerary_days FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = trip_id AND t.user_id = auth.uid()
    )
  );

CREATE POLICY "itinerary_days_update_own"
  ON public.itinerary_days FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = trip_id AND t.user_id = auth.uid()
    )
  );

CREATE POLICY "itinerary_days_delete_own"
  ON public.itinerary_days FOR DELETE
  USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trg_itinerary_days_updated_at ON public.itinerary_days;
CREATE TRIGGER trg_itinerary_days_updated_at
  BEFORE UPDATE ON public.itinerary_days
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. attractions (Numbered stops per day with coordinates & effort warnings)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.attractions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  itinerary_day_id uuid NOT NULL REFERENCES public.itinerary_days(id) ON DELETE CASCADE,
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  order_index integer NOT NULL DEFAULT 1 CHECK (order_index >= 1),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  best_time_to_visit text NOT NULL DEFAULT '',
  curiosities text NOT NULL DEFAULT '',
  physical_effort_warning text,
  latitude double precision NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
  longitude double precision NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
  address text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'agency_pdf', 'ai')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_attractions_day ON public.attractions (itinerary_day_id, order_index);
CREATE INDEX IF NOT EXISTS idx_attractions_trip ON public.attractions (trip_id);

ALTER TABLE public.attractions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "attractions_select_own"
  ON public.attractions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "attractions_insert_own"
  ON public.attractions FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.itinerary_days d
      WHERE d.id = itinerary_day_id AND d.trip_id = trip_id AND d.user_id = auth.uid()
    )
  );

CREATE POLICY "attractions_update_own"
  ON public.attractions FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.itinerary_days d
      WHERE d.id = itinerary_day_id AND d.trip_id = trip_id AND d.user_id = auth.uid()
    )
  );

CREATE POLICY "attractions_delete_own"
  ON public.attractions FOR DELETE
  USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trg_attractions_updated_at ON public.attractions;
CREATE TRIGGER trg_attractions_updated_at
  BEFORE UPDATE ON public.attractions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. dining_recommendations (Anti-McDonald's nearby food by category)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dining_recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attraction_id uuid NOT NULL REFERENCES public.attractions(id) ON DELETE CASCADE,
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('fast_food', 'cost_benefit', 'must_try')),
  specialty text NOT NULL DEFAULT '',
  price_range text NOT NULL DEFAULT '€€',
  walking_minutes integer NOT NULL DEFAULT 5 CHECK (walking_minutes >= 0 AND walking_minutes <= 180),
  latitude double precision NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
  longitude double precision NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
  address text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_dining_attraction ON public.dining_recommendations (attraction_id, category);
CREATE INDEX IF NOT EXISTS idx_dining_trip ON public.dining_recommendations (trip_id);

ALTER TABLE public.dining_recommendations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "dining_select_own"
  ON public.dining_recommendations FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "dining_insert_own"
  ON public.dining_recommendations FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.attractions a
      WHERE a.id = attraction_id AND a.trip_id = trip_id AND a.user_id = auth.uid()
    )
  );

CREATE POLICY "dining_update_own"
  ON public.dining_recommendations FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.attractions a
      WHERE a.id = attraction_id AND a.trip_id = trip_id AND a.user_id = auth.uid()
    )
  );

CREATE POLICY "dining_delete_own"
  ON public.dining_recommendations FOR DELETE
  USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trg_dining_updated_at ON public.dining_recommendations;
CREATE TRIGGER trg_dining_updated_at
  BEFORE UPDATE ON public.dining_recommendations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
