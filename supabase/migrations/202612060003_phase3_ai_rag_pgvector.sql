-- ============================================================================
-- ViTrip — Phase 3 (v0.3.0) AI Auditor, Local PDF Ingestion & pgvector RAG
-- Multi-tenant schema with strict Row Level Security (RLS) by user_id
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS vector;

-- ----------------------------------------------------------------------------
-- 1. trip_alerts (Persisted AI Auditor alerts + Grounding sources)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trip_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('seasonal', 'event', 'mobility', 'persona', 'logistics')),
  severity text NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  title text NOT NULL,
  description text NOT NULL,
  recommendation text NOT NULL DEFAULT '',
  sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_trip_alerts_trip ON public.trip_alerts (trip_id, created_at DESC);

ALTER TABLE public.trip_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "trip_alerts_select_own"
  ON public.trip_alerts FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "trip_alerts_insert_own"
  ON public.trip_alerts FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = trip_id AND t.user_id = auth.uid()
    )
  );

CREATE POLICY "trip_alerts_delete_own"
  ON public.trip_alerts FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 2. trip_documents (Uploaded agency PDFs metadata & extraction strategy)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trip_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  storage_path text NOT NULL,
  doc_type text NOT NULL CHECK (doc_type IN ('itinerary_pdf', 'quote_pdf', 'voucher', 'insurance', 'other')),
  extraction_mode text NOT NULL CHECK (extraction_mode IN ('local_text', 'ocr_fallback')),
  char_count integer NOT NULL DEFAULT 0 CHECK (char_count >= 0),
  extracted_preview text NOT NULL DEFAULT '',
  indexed_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_trip_documents_trip ON public.trip_documents (trip_id, created_at DESC);

ALTER TABLE public.trip_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "trip_documents_select_own"
  ON public.trip_documents FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "trip_documents_insert_own"
  ON public.trip_documents FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = trip_id AND t.user_id = auth.uid()
    )
  );

CREATE POLICY "trip_documents_delete_own"
  ON public.trip_documents FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. document_chunks (Vectorized PDF chunks for token-minimal RAG)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.document_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.trip_documents(id) ON DELETE CASCADE,
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  chunk_index integer NOT NULL CHECK (chunk_index >= 0),
  content text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  embedding vector(768) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_document_chunks_trip ON public.document_chunks (trip_id, document_id, chunk_index);
CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding
  ON public.document_chunks
  USING hnsw (embedding vector_cosine_ops);

ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "document_chunks_select_own"
  ON public.document_chunks FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "document_chunks_insert_own"
  ON public.document_chunks FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.trip_documents d
      WHERE d.id = document_id AND d.trip_id = trip_id AND d.user_id = auth.uid()
    )
  );

CREATE POLICY "document_chunks_delete_own"
  ON public.document_chunks FOR DELETE
  USING (auth.uid() = user_id);

-- Cosine similarity retrieval strictly scoped to auth.uid() and trip_id
CREATE OR REPLACE FUNCTION public.match_document_chunks(
  query_embedding vector(768),
  match_trip_id uuid,
  match_threshold double precision DEFAULT 0.25,
  match_count integer DEFAULT 5
)
RETURNS TABLE (
  id uuid,
  document_id uuid,
  file_name text,
  doc_type text,
  chunk_index integer,
  content text,
  similarity double precision
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    dc.id,
    dc.document_id,
    td.file_name,
    td.doc_type,
    dc.chunk_index,
    dc.content,
    1 - (dc.embedding <=> query_embedding) AS similarity
  FROM public.document_chunks dc
  INNER JOIN public.trip_documents td ON td.id = dc.document_id
  WHERE dc.trip_id = match_trip_id
    AND dc.user_id = auth.uid()
    AND td.user_id = auth.uid()
    AND (1 - (dc.embedding <=> query_embedding)) >= match_threshold
  ORDER BY dc.embedding <=> query_embedding
  LIMIT LEAST(GREATEST(match_count, 1), 10);
$$;

-- ----------------------------------------------------------------------------
-- 4. Private Storage Bucket for Trip PDFs (RLS by user_id folder prefix)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'trip-documents',
  'trip-documents',
  false,
  10485760,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "trip_docs_storage_select_own"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'trip-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "trip_docs_storage_insert_own"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'trip-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "trip_docs_storage_delete_own"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'trip-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
