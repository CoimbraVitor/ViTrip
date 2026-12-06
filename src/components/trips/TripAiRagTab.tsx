"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ExternalLink,
  FileText,
  Info,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  DOCUMENT_TYPE_LABELS,
  type DocumentType,
  type RagAnswerResult,
  type TripAlert,
  type TripDocument,
} from "@/domain/ai";

interface TripAiRagTabProps {
  tripId: string;
  initialAlerts: TripAlert[];
  initialDocuments: TripDocument[];
}

interface ChatTurn {
  id: string;
  question: string;
  result: RagAnswerResult;
}

const QUICK_QUESTIONS = [
  "Qual é a franquia de bagagem incluída?",
  "Qual é a cobertura do seguro viagem?",
  "Qual o horário de check-in do hotel?",
];

export function TripAiRagTab({
  tripId,
  initialAlerts,
  initialDocuments,
}: TripAiRagTabProps) {
  const [alerts, setAlerts] = useState<TripAlert[]>(initialAlerts);
  const [documents, setDocuments] = useState<TripDocument[]>(initialDocuments);
  const [docType, setDocType] = useState<DocumentType>("itinerary_pdf");
  const [uploading, setUploading] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [question, setQuestion] = useState("");
  const [chatHistory, setChatHistory] = useState<ChatTurn[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const hasAgencyItineraryPdf = documents.some(
    (d) => d.docType === "itinerary_pdf"
  );

  async function handlePdfUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setStatusNote(null);

    const form = e.currentTarget;
    const fileInput = form.elements.namedItem("file") as HTMLInputElement | null;
    const file = fileInput?.files?.[0];
    if (!file) {
      setError("Selecione um arquivo PDF antes de enviar.");
      return;
    }

    const body = new FormData();
    body.append("file", file);
    body.append("docType", docType);

    setUploading(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/documents`, {
        method: "POST",
        body,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Erro ao processar o PDF.");
        return;
      }
      const created = json.document as TripDocument;
      setDocuments((prev) => [created, ...prev]);
      setStatusNote(
        `PDF "${created.fileName}" indexado via ${
          created.extractionMode === "local_text"
            ? "extração local de texto (economia máxima de tokens)"
            : "OCR fallback"
        } (${created.charCount} caracteres).`
      );
      form.reset();
    } catch {
      setError("Falha de rede ao enviar PDF.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteDocument(documentId: string) {
    setError(null);
    try {
      const res = await fetch(
        `/api/trips/${tripId}/documents?documentId=${encodeURIComponent(documentId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setError(json.error ?? "Erro ao remover documento.");
        return;
      }
      setDocuments((prev) => prev.filter((d) => d.id !== documentId));
    } catch {
      setError("Falha de rede ao remover documento.");
    }
  }

  async function handleRunAudit() {
    setError(null);
    setStatusNote(null);
    setAuditing(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/audit`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Erro ao auditar roteiro.");
        return;
      }
      setAlerts(json.alerts as TripAlert[]);
      setStatusNote(
        json.usedMockAi
          ? "Auditoria concluída em modo MOCK_AI=true (0 tokens) e salva no banco."
          : "Auditoria concluída com Google Search Grounding e salva no banco."
      );
    } catch {
      setError("Falha de rede ao executar auditoria.");
    } finally {
      setAuditing(false);
    }
  }

  async function submitQuestion(text: string) {
    const clean = text.trim();
    if (!clean) return;
    setError(null);
    setAsking(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: clean }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Erro ao consultar documentos.");
        return;
      }
      setChatHistory((prev) => [
        { id: `${Date.now()}`, question: clean, result: json as RagAnswerResult },
        ...prev,
      ]);
      setQuestion("");
    } catch {
      setError("Falha de rede ao consultar documentos.");
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="space-y-6">
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
        >
          {error}
        </div>
      ) : null}

      {statusNote ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          {statusNote}
        </div>
      ) : null}

      {/* 1. PDF Upload & Local Extraction */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-[#0F4C5C]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F172A]">
              PDFs da Agência (Texto Local + RAG pgvector)
            </h2>
          </div>
          <span className="rounded-full bg-[#0F4C5C]/10 px-3 py-1 text-xs font-bold text-[#0F4C5C]">
            {documents.length} documento(s)
          </span>
        </div>

        <p className="mt-1.5 text-xs text-[#475569]">
          O texto é extraído localmente antes da IA (OCR só entra em ação se o PDF for imagem pura). Se houver PDF de passeios/roteiro, ele tem peso primário na auditoria.
        </p>

        <form onSubmit={handlePdfUpload} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select
            name="docType"
            value={docType}
            onChange={(e) => setDocType(e.target.value as DocumentType)}
            aria-label="Tipo do documento PDF"
            className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-sm"
          >
            {(Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[]).map((key) => (
              <option key={key} value={key}>
                {DOCUMENT_TYPE_LABELS[key]}
              </option>
            ))}
          </select>

          <input
            name="file"
            type="file"
            accept="application/pdf,.pdf"
            required
            className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#F8F9FA] px-3 py-2 text-xs text-[#0F172A]"
          />

          <button
            type="submit"
            disabled={uploading}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0F4C5C] px-4 text-sm font-bold text-white transition hover:bg-[#0A3642] disabled:opacity-60"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {uploading ? "Indexando..." : "Enviar & Indexar PDF"}
          </button>
        </form>

        {documents.length > 0 ? (
          <ul className="mt-4 space-y-2.5">
            {documents.map((doc) => (
              <li
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8F9FA] p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#0F172A]">
                    {doc.fileName}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-[#475569]">
                    <span className="rounded bg-[#FFFFFF] px-2 py-0.5 border border-[#E2E8F0]">
                      {DOCUMENT_TYPE_LABELS[doc.docType]}
                    </span>
                    <span>
                      {doc.extractionMode === "local_text"
                        ? "Extração local"
                        : "OCR fallback"}
                    </span>
                    <span>• {doc.charCount} chars</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteDocument(doc.id)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-red-200 bg-[#FFFFFF] text-red-700 hover:bg-red-50"
                  aria-label={`Remover ${doc.fileName}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {/* 2. On-Demand AI Auditor with Grounding */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#B84B0A]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#0F172A]">
                IA Auditora de Roteiros (Sob Demanda)
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#475569]">
              {hasAgencyItineraryPdf
                ? "PDF de roteiro da agência detectado: será usado com peso primário + Google Search Grounding + Personas."
                : "Sem PDF de roteiro: auditoria livre com Google Search Grounding + Personas vinculadas."}
            </p>
          </div>

          <button
            type="button"
            disabled={auditing}
            onClick={handleRunAudit}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#C2510E] px-4 text-sm font-bold text-white transition hover:bg-[#A3420A] disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {auditing ? "Auditando..." : "Auditar roteiro com IA"}
          </button>
        </div>

        {alerts.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8F9FA] p-4 text-sm text-[#475569]">
            Nenhuma auditoria executada ainda. A IA só consome tokens quando você clicar em <strong>Auditar roteiro com IA</strong> — os resultados ficam salvos no banco.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {alerts.map((alert) => {
              const isWarn = alert.severity !== "info";
              return (
                <article
                  key={alert.id}
                  className={`rounded-xl border p-4 ${
                    isWarn
                      ? "border-[#E36414]/40 bg-[#FFF4EC]"
                      : "border-[#0F4C5C]/25 bg-[#F8F9FA]"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {isWarn ? (
                      <AlertTriangle
                        className="mt-0.5 h-5 w-5 shrink-0 text-[#B84B0A]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Info
                        className="mt-0.5 h-5 w-5 shrink-0 text-[#0F4C5C]"
                        aria-hidden="true"
                      />
                    )}
                    <div className="space-y-1.5">
                      <h3 className="text-sm font-bold text-[#0F172A]">
                        {alert.title}
                      </h3>
                      <p className="text-sm text-[#0F172A]">
                        {alert.description}
                      </p>
                      {alert.recommendation ? (
                        <p className="text-xs font-semibold text-[#0F4C5C]">
                          Recomendação: {alert.recommendation}
                        </p>
                      ) : null}
                      {alert.sources.length > 0 ? (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {alert.sources.map((src, idx) =>
                            src.url ? (
                              <a
                                key={`${alert.id}-src-${idx}`}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C5C] underline"
                              >
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                {src.title}
                              </a>
                            ) : (
                              <span
                                key={`${alert.id}-src-${idx}`}
                                className="text-xs font-medium text-[#475569]"
                              >
                                Fonte: {src.title}
                              </span>
                            )
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. RAG Chat over Trip PDFs */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-[#0F4C5C]" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#0F172A]">
            Chat RAG com Documentos da Viagem
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#475569]">
          Recupera apenas os trechos relevantes via <code>pgvector</code> para responder dúvidas pontuais gastando o mínimo de tokens.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={asking}
              onClick={() => submitQuestion(q)}
              className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#F8F9FA] px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#FFFFFF] disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion(question);
          }}
          className="mt-3 flex flex-col gap-2 sm:flex-row"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Pergunte sobre bagagem, cobertura do seguro, check-in..."
            className="min-h-11 flex-1 rounded-xl border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A]"
          />
          <button
            type="submit"
            disabled={asking || question.trim().length < 3}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#0F4C5C] px-4 text-sm font-bold text-white transition hover:bg-[#0A3642] disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {asking ? "Buscando..." : "Perguntar"}
          </button>
        </form>

        {chatHistory.length > 0 ? (
          <div className="mt-4 space-y-3">
            {chatHistory.map((turn) => (
              <div
                key={turn.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8F9FA] p-4"
              >
                <p className="text-xs font-bold text-[#0F4C5C]">
                  Você: {turn.question}
                </p>
                <p className="mt-2 text-sm text-[#0F172A]">
                  {turn.result.answer}
                </p>
                {turn.result.citations.length > 0 ? (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {turn.result.citations.map((c, idx) => (
                      <span
                        key={`${turn.id}-cit-${idx}`}
                        className="rounded-md bg-[#FFFFFF] px-2 py-0.5 text-xs font-semibold text-[#475569] border border-[#E2E8F0]"
                      >
                        {c.fileName} ({Math.round(c.similarity * 100)}%)
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
