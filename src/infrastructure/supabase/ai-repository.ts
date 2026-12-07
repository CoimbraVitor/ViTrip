import type { SupabaseClient } from "@supabase/supabase-js";
import {
  EDITORIAL_SUMMARY_MARKER,
  type AiRepositoryPort,
  type AlertCategory,
  type AlertSeverity,
  type AlertSource,
  type AuditAlertDraft,
  type DocumentType,
  type ExtractionMode,
  type MatchedChunk,
  type TripAlert,
  type TripDocument,
  type TripEditorialSummary,
} from "@/domain/ai";

interface AlertRow {
  id: string;
  trip_id: string;
  category: string;
  severity: string;
  title: string;
  description: string;
  recommendation: string;
  sources: AlertSource[] | null;
  created_at: string;
}

interface DocumentRow {
  id: string;
  trip_id: string;
  file_name: string;
  storage_path: string;
  doc_type: string;
  extraction_mode: string;
  char_count: number;
  extracted_preview: string;
  indexed_at: string;
}

interface MatchChunkRow {
  id: string;
  document_id: string;
  file_name: string;
  doc_type: string;
  chunk_index: number;
  content: string;
  similarity: number;
}

function mapAlert(row: AlertRow): TripAlert {
  return {
    id: row.id,
    tripId: row.trip_id,
    category: row.category as AlertCategory,
    severity: row.severity as AlertSeverity,
    title: row.title,
    description: row.description,
    recommendation: row.recommendation,
    sources: Array.isArray(row.sources) ? row.sources : [],
    createdAt: row.created_at,
  };
}

function mapDocument(row: DocumentRow): TripDocument {
  return {
    id: row.id,
    tripId: row.trip_id,
    fileName: row.file_name,
    storagePath: row.storage_path,
    docType: row.doc_type as DocumentType,
    extractionMode: row.extraction_mode as ExtractionMode,
    charCount: row.char_count,
    extractedPreview: row.extracted_preview,
    indexedAt: row.indexed_at,
  };
}

export class SupabaseAiRepository implements AiRepositoryPort {
  constructor(private readonly supabase: SupabaseClient) {}

  async listAlerts(userId: string, tripId: string): Promise<TripAlert[]> {
    const { data, error } = await this.supabase
      .from("trip_alerts")
      .select("*")
      .eq("trip_id", tripId)
      .eq("user_id", userId)
      .neq("title", EDITORIAL_SUMMARY_MARKER)
      .order("created_at", { ascending: false });

    if (error) throw new Error(`Erro ao carregar alertas: ${error.message}`);
    return (data ?? []).map((row) => mapAlert(row as AlertRow));
  }

  async replaceAlerts(
    userId: string,
    tripId: string,
    alerts: AuditAlertDraft[]
  ): Promise<TripAlert[]> {
    const { error: delError } = await this.supabase
      .from("trip_alerts")
      .delete()
      .eq("trip_id", tripId)
      .eq("user_id", userId)
      .neq("title", EDITORIAL_SUMMARY_MARKER);

    if (delError) {
      throw new Error(`Erro ao atualizar alertas antigos: ${delError.message}`);
    }

    const { data, error } = await this.supabase
      .from("trip_alerts")
      .insert(
        alerts.map((a) => ({
          trip_id: tripId,
          user_id: userId,
          category: a.category,
          severity: a.severity,
          title: a.title,
          description: a.description,
          recommendation: a.recommendation,
          sources: a.sources,
        }))
      )
      .select("*");

    if (error) throw new Error(`Erro ao salvar alertas da IA: ${error.message}`);
    return (data ?? []).map((row) => mapAlert(row as AlertRow));
  }

  async getEditorialSummary(
    userId: string,
    tripId: string
  ): Promise<TripEditorialSummary | null> {
    const { data, error } = await this.supabase
      .from("trip_alerts")
      .select("description, recommendation, sources")
      .eq("trip_id", tripId)
      .eq("user_id", userId)
      .eq("title", EDITORIAL_SUMMARY_MARKER)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;

    const sources = Array.isArray(data.sources)
      ? (data.sources as AlertSource[])
      : [];
    const encoded = sources[0]?.url;
    if (encoded) {
      try {
        const parsed = JSON.parse(encoded) as Partial<TripEditorialSummary>;
        if (
          parsed.aboutDestination ||
          parsed.whatYouWillDo ||
          parsed.whyDoIt
        ) {
          return {
            aboutDestination: parsed.aboutDestination ?? "",
            whatYouWillDo: parsed.whatYouWillDo ?? "",
            whyDoIt: parsed.whyDoIt ?? "",
          };
        }
      } catch {
        // Fallback to description/recommendation columns below
      }
    }

    return {
      aboutDestination: data.description ?? "",
      whatYouWillDo: "",
      whyDoIt: data.recommendation ?? "",
    };
  }

  async saveEditorialSummary(
    userId: string,
    tripId: string,
    summary: TripEditorialSummary
  ): Promise<void> {
    await this.supabase
      .from("trip_alerts")
      .delete()
      .eq("trip_id", tripId)
      .eq("user_id", userId)
      .eq("title", EDITORIAL_SUMMARY_MARKER);

    const { error } = await this.supabase.from("trip_alerts").insert({
      trip_id: tripId,
      user_id: userId,
      category: "persona",
      severity: "info",
      title: EDITORIAL_SUMMARY_MARKER,
      description: summary.aboutDestination,
      recommendation: summary.whyDoIt,
      sources: [
        {
          title: EDITORIAL_SUMMARY_MARKER,
          url: JSON.stringify(summary),
        },
      ],
    });

    if (error) {
      throw new Error(`Erro ao salvar resumo editorial da viagem: ${error.message}`);
    }
  }

  async listDocuments(userId: string, tripId: string): Promise<TripDocument[]> {
    const { data, error } = await this.supabase
      .from("trip_documents")
      .select("*")
      .eq("trip_id", tripId)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(`Erro ao carregar documentos: ${error.message}`);
    return (data ?? []).map((row) => mapDocument(row as DocumentRow));
  }

  async getAgencyItineraryExcerpts(
    userId: string,
    tripId: string
  ): Promise<string | null> {
    const { data: docs, error } = await this.supabase
      .from("trip_documents")
      .select("id, file_name")
      .eq("trip_id", tripId)
      .eq("user_id", userId)
      .eq("doc_type", "itinerary_pdf")
      .limit(2);

    if (error || !docs || docs.length === 0) return null;

    const docIds = docs.map((d) => d.id);
    const { data: chunks } = await this.supabase
      .from("document_chunks")
      .select("content")
      .in("document_id", docIds)
      .eq("user_id", userId)
      .order("chunk_index", { ascending: true })
      .limit(8);

    if (!chunks || chunks.length === 0) return null;
    return chunks.map((c) => c.content).join("\n\n").slice(0, 4500);
  }

  async saveDocumentWithChunks(params: {
    userId: string;
    tripId: string;
    fileName: string;
    storagePath: string;
    docType: DocumentType;
    extractionMode: ExtractionMode;
    charCount: number;
    extractedPreview: string;
    chunks: Array<{ chunkIndex: number; content: string; embedding: number[] }>;
  }): Promise<TripDocument> {
    const { data: doc, error: docError } = await this.supabase
      .from("trip_documents")
      .insert({
        trip_id: params.tripId,
        user_id: params.userId,
        file_name: params.fileName,
        storage_path: params.storagePath,
        doc_type: params.docType,
        extraction_mode: params.extractionMode,
        char_count: params.charCount,
        extracted_preview: params.extractedPreview,
      })
      .select("*")
      .single();

    if (docError) {
      throw new Error(`Erro ao registrar documento: ${docError.message}`);
    }

    const mappedDoc = mapDocument(doc as DocumentRow);

    if (params.chunks.length > 0) {
      const { error: chunkError } = await this.supabase
        .from("document_chunks")
        .insert(
          params.chunks.map((c) => ({
            document_id: mappedDoc.id,
            trip_id: params.tripId,
            user_id: params.userId,
            chunk_index: c.chunkIndex,
            content: c.content,
            metadata: { fileName: params.fileName, docType: params.docType },
            embedding: JSON.stringify(c.embedding),
          }))
        );

      if (chunkError) {
        await this.supabase
          .from("trip_documents")
          .delete()
          .eq("id", mappedDoc.id)
          .eq("user_id", params.userId);
        throw new Error(`Erro ao vetorizar trechos no pgvector: ${chunkError.message}`);
      }
    }

    return mappedDoc;
  }

  async deleteDocument(
    userId: string,
    documentId: string
  ): Promise<string | null> {
    const { data: existing } = await this.supabase
      .from("trip_documents")
      .select("storage_path")
      .eq("id", documentId)
      .eq("user_id", userId)
      .maybeSingle();

    const { error } = await this.supabase
      .from("trip_documents")
      .delete()
      .eq("id", documentId)
      .eq("user_id", userId);

    if (error) throw new Error(`Erro ao remover documento: ${error.message}`);
    return existing?.storage_path ?? null;
  }

  async matchDocumentChunks(params: {
    tripId: string;
    queryEmbedding: number[];
    matchThreshold?: number;
    matchCount?: number;
  }): Promise<MatchedChunk[]> {
    const { data, error } = await this.supabase.rpc("match_document_chunks", {
      query_embedding: JSON.stringify(params.queryEmbedding),
      match_trip_id: params.tripId,
      match_threshold: params.matchThreshold ?? 0.25,
      match_count: params.matchCount ?? 5,
    });

    if (error) {
      throw new Error(`Erro na busca vetorial (pgvector): ${error.message}`);
    }

    return ((data ?? []) as MatchChunkRow[]).map((row) => ({
      id: row.id,
      documentId: row.document_id,
      fileName: row.file_name,
      docType: row.doc_type as DocumentType,
      chunkIndex: row.chunk_index,
      content: row.content,
      similarity: Number(row.similarity),
    }));
  }
}
