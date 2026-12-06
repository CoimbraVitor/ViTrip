"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  Clock,
  ExternalLink,
  Info,
  Send,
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
import {
  AiErrorCallout,
  type UiAiError,
} from "@/components/ai/AiErrorCallout";

interface TripAiRagTabProps {
  tripId: string;
  initialAlerts: TripAlert[];
  initialDocuments: TripDocument[];
  focusUploadSignal?: number;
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
  focusUploadSignal = 0,
}: TripAiRagTabProps) {
  const uploadSectionRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [alerts, setAlerts] = useState<TripAlert[]>(initialAlerts);
  const [documents, setDocuments] = useState<TripDocument[]>(initialDocuments);
  const [docType, setDocType] = useState<DocumentType>("itinerary_pdf");
  const [uploading, setUploading] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [question, setQuestion] = useState("");
  const [lastQuestion, setLastQuestion] = useState<string>("");
  const [chatHistory, setChatHistory] = useState<ChatTurn[]>([]);

  const [uploadError, setUploadError] = useState<UiAiError | null>(null);
  const [auditError, setAuditError] = useState<UiAiError | null>(null);
  const [chatError, setChatError] = useState<UiAiError | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [warningNote, setWarningNote] = useState<string | null>(null);

  useEffect(() => {
    if (focusUploadSignal > 0) {
      uploadSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      fileInputRef.current?.focus();
    }
  }, [focusUploadSignal]);

  const hasAgencyItineraryPdf = documents.some(
    (d) => d.docType === "itinerary_pdf"
  );

  async function handlePdfUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setUploadError(null);
    setStatusNote(null);
    setWarningNote(null);

    const form = e.currentTarget;
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setUploadError({
        message: "Selecione um arquivo PDF antes de enviar.",
      });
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
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUploadError({
          message: json.error ?? "Não foi possível enviar o PDF.",
          actionHint: json.actionHint,
          needsSettings: Boolean(json.needsSettings),
        });
        return;
      }
      const created = json.document as TripDocument;
      setDocuments((prev) => [created, ...prev]);

      if (json.pendingAiIndexing) {
        setWarningNote(
          json.aiWarning ??
            `PDF "${created.fileName}" salvo, aguardando indexação de IA.`
        );
      } else {
        setStatusNote(
          `PDF "${created.fileName}" indexado (${created.charCount} caracteres).`
        );
      }
      form.reset();
    } catch {
      setUploadError({
        message: "Falha de rede ao enviar o PDF.",
        actionHint: "Verifique sua conexão e tente novamente.",
      });
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteDocument(documentId: string) {
    setUploadError(null);
    try {
      const res = await fetch(
        `/api/trips/${tripId}/documents?documentId=${encodeURIComponent(documentId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setUploadError({
          message: json.error ?? "Erro ao remover documento.",
        });
        return;
      }
      setDocuments((prev) => prev.filter((d) => d.id !== documentId));
    } catch {
      setUploadError({ message: "Falha de rede ao remover documento." });
    }
  }

  async function handleRunAudit() {
    setAuditError(null);
    setStatusNote(null);
    setAuditing(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/audit`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAuditError({
          message: json.error ?? "Não foi possível auditar o roteiro agora.",
          actionHint: json.actionHint,
          needsSettings: Boolean(json.needsSettings),
        });
        return;
      }
      setAlerts(json.alerts as TripAlert[]);
      setStatusNote(
        json.usedMockAi
          ? "Auditoria concluída em modo simulado."
          : "Auditoria atualizada e salva na viagem."
      );
    } catch {
      setAuditError({
        message: "Falha de rede ao auditar o roteiro.",
        actionHint: "Verifique sua conexão e tente novamente.",
      });
    } finally {
      setAuditing(false);
    }
  }

  async function submitQuestion(text: string) {
    const clean = text.trim();
    if (!clean) return;
    setChatError(null);
    setLastQuestion(clean);
    setAsking(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: clean }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setChatError({
          message:
            json.error ?? "Não foi possível consultar os documentos agora.",
          actionHint: json.actionHint,
          needsSettings: Boolean(json.needsSettings),
        });
        return;
      }
      setChatHistory((prev) => [
        {
          id: `${Date.now()}`,
          question: clean,
          result: json as RagAnswerResult,
        },
        ...prev,
      ]);
      setQuestion("");
    } catch {
      setChatError({
        message: "Falha de rede ao consultar documentos.",
        actionHint: "Verifique sua conexão e tente novamente.",
      });
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="space-y-8">
      {statusNote ? (
        <div
          role="status"
          className="rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-4 py-3 text-sm font-medium text-[var(--vitrip-success)]"
        >
          {statusNote}
        </div>
      ) : null}

      {warningNote ? (
        <div
          role="status"
          className="rounded-xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-4 py-3 text-sm font-medium text-[var(--vitrip-text)]"
        >
          {warningNote}
        </div>
      ) : null}

      {/* 1. PDF Upload & Resilient Local Extraction */}
      <section
        ref={uploadSectionRef}
        className="vitrip-card rounded-2xl p-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
            Documentos PDF
          </h2>
          <span className="text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
            {documents.length} anexado(s)
          </span>
        </div>

        <form
          onSubmit={handlePdfUpload}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          <select
            name="docType"
            value={docType}
            onChange={(e) => setDocType(e.target.value as DocumentType)}
            aria-label="Tipo do documento PDF"
            className="vitrip-input min-h-11 rounded-xl px-3 text-sm"
          >
            {(Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[]).map((key) => (
              <option key={key} value={key}>
                {DOCUMENT_TYPE_LABELS[key]}
              </option>
            ))}
          </select>

          <input
            ref={fileInputRef}
            name="file"
            type="file"
            accept="application/pdf,.pdf"
            required
            className="vitrip-input min-h-11 rounded-xl px-3 py-2 text-xs"
          />

          <button
            type="submit"
            disabled={uploading}
            className="vitrip-press inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0066CC] px-4 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {uploading ? "Enviando..." : "Enviar PDF"}
          </button>
        </form>

        {uploadError ? (
          <div className="mt-3">
            <AiErrorCallout error={uploadError} />
          </div>
        ) : null}

        {documents.length > 0 ? (
          <ul className="mt-4 divide-y divide-[var(--vitrip-divider)] border-t border-[var(--vitrip-divider)]">
            {documents.map((doc) => {
              const isPendingAi = doc.extractedPreview.startsWith(
                "[Pendente de IA]"
              );
              return (
                <li
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-[var(--vitrip-text)]">
                        {doc.fileName}
                      </p>
                      {isPendingAi ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--vitrip-warning-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--vitrip-warning)]">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          IA pendente
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--vitrip-muted)] tabular-nums">
                      {DOCUMENT_TYPE_LABELS[doc.docType]} ·{" "}
                      {doc.charCount > 0
                        ? `${doc.charCount} caracteres`
                        : "Arquivo salvo"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteDocument(doc.id)}
                    className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--vitrip-danger-border)] text-[var(--vitrip-danger)] hover:bg-[var(--vitrip-danger-bg)]"
                    aria-label={`Remover ${doc.fileName}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>

      {/* 2. On-Demand AI Auditor with Friendly Error Fallback */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
              Auditoria do roteiro
            </h2>
            <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
              {hasAgencyItineraryPdf
                ? "Usa o PDF da agência como base principal."
                : "Checa fechamentos, eventos e esforço físico."}
            </p>
          </div>

          <button
            type="button"
            disabled={auditing}
            onClick={handleRunAudit}
            className="vitrip-press inline-flex min-h-11 items-center justify-center rounded-full bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
          >
            {auditing ? "Auditando..." : "Auditar roteiro"}
          </button>
        </div>

        {auditError ? (
          <AiErrorCallout
            error={auditError}
            onRetry={handleRunAudit}
            retrying={auditing}
          />
        ) : null}

        {alerts.length === 0 ? (
          <div className="vitrip-card rounded-2xl border-dashed p-5 text-sm text-[var(--vitrip-muted)]">
            Nenhuma auditoria rodada ainda.
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.map((alert) => {
              const isWarn = alert.severity !== "info";
              return (
                <article
                  key={alert.id}
                  className={`rounded-2xl border p-4 ${
                    isWarn
                      ? "border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)]"
                      : "vitrip-card"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {isWarn ? (
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-warning)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Info
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-accent-ink)]"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-[var(--vitrip-text)]">
                        {alert.title}
                      </h3>
                      {alert.recommendation ? (
                        <p className="mt-1 text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                          {alert.recommendation}
                        </p>
                      ) : null}

                      <details className="vitrip-disclosure group mt-2">
                        <summary className="inline-flex min-h-9 cursor-pointer items-center gap-1 text-xs font-medium text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
                          <span>Ver explicação e fontes</span>
                          <ChevronDown
                            className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-180"
                            aria-hidden="true"
                          />
                        </summary>
                        <p className="mt-1.5 text-sm text-[var(--vitrip-text)]">
                          {alert.description}
                        </p>
                        {alert.sources.length > 0 ? (
                          <div className="mt-2 flex flex-wrap gap-3">
                            {alert.sources.map((src, idx) =>
                              src.url ? (
                                <a
                                  key={`${alert.id}-src-${idx}`}
                                  href={src.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--vitrip-accent-ink)]"
                                >
                                  <ExternalLink
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  {src.title}
                                </a>
                              ) : (
                                <span
                                  key={`${alert.id}-src-${idx}`}
                                  className="text-xs text-[var(--vitrip-muted)]"
                                >
                                  {src.title}
                                </span>
                              )
                            )}
                          </div>
                        ) : null}
                      </details>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. RAG Chat with Graceful Degradation + Retry */}
      <section className="vitrip-card rounded-2xl p-5">
        <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
          Pergunte aos documentos
        </h2>

        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={asking}
              onClick={() => submitQuestion(q)}
              className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] px-3.5 text-left text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] disabled:opacity-50"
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
            placeholder="Pergunte sobre bagagem, seguro ou check-in..."
            className="vitrip-input min-h-11 flex-1 rounded-xl px-3.5 text-sm"
          />
          <button
            type="submit"
            disabled={asking || question.trim().length < 3}
            className="vitrip-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#0066CC] px-4 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {asking ? "Buscando..." : "Perguntar"}
          </button>
        </form>

        {chatError ? (
          <div className="mt-3">
            <AiErrorCallout
              error={chatError}
              onRetry={
                lastQuestion ? () => submitQuestion(lastQuestion) : undefined
              }
              retrying={asking}
            />
          </div>
        ) : null}

        {chatHistory.length > 0 ? (
          <div className="mt-4 divide-y divide-[var(--vitrip-divider)] border-t border-[var(--vitrip-divider)]">
            {chatHistory.map((turn) => (
              <div key={turn.id} className="py-3.5 last:pb-0">
                <p className="text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                  {turn.question}
                </p>

                {turn.result.degraded ? (
                  <p className="mt-1.5 rounded-xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-3 py-2 text-xs text-[var(--vitrip-text)]">
                    <strong className="text-[var(--vitrip-warning)]">
                      Modo de contingência:
                    </strong>{" "}
                    {turn.result.degradedReason ??
                      "Exibindo trechos encontrados diretamente nos seus PDFs."}
                  </p>
                ) : null}

                <p className="mt-1.5 text-sm text-[var(--vitrip-text)]">
                  {turn.result.answer}
                </p>

                {turn.result.citations.length > 0 ? (
                  <div className="mt-2 space-y-2">
                    {turn.result.degraded ? (
                      <ul className="space-y-2">
                        {turn.result.citations.map((c, idx) => (
                          <li
                            key={`${turn.id}-cite-${idx}`}
                            className="rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] p-3 text-xs text-[var(--vitrip-text)]"
                          >
                            <p className="font-semibold text-[var(--vitrip-accent-ink)]">
                              {c.fileName} ({Math.round(c.similarity * 100)}%)
                            </p>
                            <p className="mt-1 leading-relaxed text-[var(--vitrip-muted)]">
                              {c.excerpt}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-[var(--vitrip-muted)] tabular-nums">
                        Fontes:{" "}
                        {turn.result.citations
                          .map(
                            (c) =>
                              `${c.fileName} (${Math.round(c.similarity * 100)}%)`
                          )
                          .join(", ")}
                      </p>
                    )}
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
