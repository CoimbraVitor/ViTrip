-- ViTrip Phase 8 — Add fine_dining ("Famoso / Especial") category to dining_recommendations
-- Additive-only constraint update (zero downtime, existing rows remain valid).

ALTER TABLE public.dining_recommendations
  DROP CONSTRAINT IF EXISTS dining_recommendations_category_check;

ALTER TABLE public.dining_recommendations
  ADD CONSTRAINT dining_recommendations_category_check
  CHECK (category IN ('fast_food', 'cost_benefit', 'must_try', 'fine_dining'));
