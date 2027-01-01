-- ============================================================================
-- ViTrip - Phase 9 (Issue #6): Multi-Provider BYOK AI & Automatic Fallback
-- Additive local migration with strict Row Level Security (RLS) by user_id
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_ai_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('gemini', 'openai', 'anthropic', 'groq', 'openrouter')),
  model text NOT NULL,
  encrypted_api_key text NOT NULL,
  key_last4 text NOT NULL,
  priority smallint CHECK (priority IN (1, 2)),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider)
);

CREATE INDEX IF NOT EXISTS idx_user_ai_providers_user_priority
  ON public.user_ai_providers (user_id, priority);

ALTER TABLE public.user_ai_providers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_ai_providers_select_own" ON public.user_ai_providers;
CREATE POLICY "user_ai_providers_select_own"
  ON public.user_ai_providers FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_ai_providers_insert_own" ON public.user_ai_providers;
CREATE POLICY "user_ai_providers_insert_own"
  ON public.user_ai_providers FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_ai_providers_update_own" ON public.user_ai_providers;
CREATE POLICY "user_ai_providers_update_own"
  ON public.user_ai_providers FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_ai_providers_delete_own" ON public.user_ai_providers;
CREATE POLICY "user_ai_providers_delete_own"
  ON public.user_ai_providers FOR DELETE
  USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trg_user_ai_providers_updated_at ON public.user_ai_providers;
CREATE TRIGGER trg_user_ai_providers_updated_at
  BEFORE UPDATE ON public.user_ai_providers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
