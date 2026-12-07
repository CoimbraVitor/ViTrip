-- ============================================================================
-- ViTrip — Phase 5 Additive Migration: Multi-Stay Hotels & Attraction UX
-- Strictly additive & non-destructive (ADD COLUMN IF NOT EXISTS + safe defaults)
-- ============================================================================

-- 1. Multi-city / multi-stay support for trip_hotel_options
ALTER TABLE public.trip_hotel_options
  ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT '';

ALTER TABLE public.trip_hotel_options
  ADD COLUMN IF NOT EXISTS stay_group text NOT NULL DEFAULT '';

-- Allow 1 selected hotel per (trip_id, stay_group) instead of 1 per entire trip
DROP INDEX IF EXISTS public.idx_trip_hotel_options_one_selected;

CREATE UNIQUE INDEX IF NOT EXISTS idx_trip_hotel_options_one_selected_per_group
  ON public.trip_hotel_options (trip_id, stay_group)
  WHERE is_selected = true;

-- Update atomic hotel selection RPC to unselect only within the same stay_group
CREATE OR REPLACE FUNCTION public.select_trip_hotel_option(
  p_trip_id uuid,
  p_option_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_stay_group text;
BEGIN
  SELECT COALESCE(stay_group, '')
  INTO v_stay_group
  FROM public.trip_hotel_options
  WHERE id = p_option_id
    AND trip_id = p_trip_id
    AND user_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Hotel option not found for current user';
  END IF;

  UPDATE public.trip_hotel_options
  SET is_selected = false
  WHERE trip_id = p_trip_id
    AND user_id = auth.uid()
    AND COALESCE(stay_group, '') = v_stay_group
    AND is_selected = true
    AND id <> p_option_id;

  UPDATE public.trip_hotel_options
  SET is_selected = true
  WHERE id = p_option_id
    AND trip_id = p_trip_id
    AND user_id = auth.uid();
END;
$$;

-- 2. Attraction visited state & transport tip ("Como chegar")
ALTER TABLE public.attractions
  ADD COLUMN IF NOT EXISTS visited boolean NOT NULL DEFAULT false;

ALTER TABLE public.attractions
  ADD COLUMN IF NOT EXISTS transport_tip text NOT NULL DEFAULT '';
