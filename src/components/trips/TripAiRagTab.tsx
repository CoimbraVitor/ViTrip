"use client";

import { useEffect, useRef, useState } from "react";
import {
  Clock,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Send,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";
import {
  DOCUMENT_TYPE_LABELS,
  type DocumentType,
  type RagAnswerResult,
  type TripAlert,
  type TripDocument,
} from "@/domain/ai";
import { pluralize } from "@/domain/format";
import { validatePdfUpload } from "@/domain/pdf-validation";
import {
  AiErrorCallout,
  type UiAiError,
} from "@/components/ai/AiErrorCallout";
import { AlertPillarCard } from "@/components/ai/AlertPillarCard";
import { useAiStatus } from "@/components/ai/AiStatusProvider";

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

function formatPdfFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function TripAiRagTab({
  tripId,
  initialAlerts,
  initialDocuments,
  focusUploadSignal = 0,
}: TripAiRagTabProps) {
  const { recordAiOutcome } = useAiStatus();
  const uploadSectionRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dropzoneTriggerRef = useRef<HTMLButtonElement | null>(null);
  const dragDepthRef = useRef(0);

  const uploadLockRef = useRef(false);
  const auditLockRef = useRef(false);
  const chatLockRef = useRef(false);

  const [alerts, setAlerts] = useState<TripAlert[]>(initialAlerts);
  const [documents, setDocuments] = useState<TripDocument[]>(initialDocuments);
  const [docType, setDocType] = useState<DocumentType>("itinerary_pdf");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [question, setQuestion] = useState("");
  const [lastQuestion, setLastQuestion] = useState<string>("");
  const [chatHistory, setChatHistory] = useState<ChatTurn[]>([]);

  const [uploadError, setUploadError] = useState<UiAiError | null>(null);
  const [auditError, setAuditError] = useState<UiAiError | null>(null);
  const [auditDegradedReason, setAuditDegradedReason] = useState<string | null>(
    null
  );
  const [chatError, setChatError] = useState<UiAiError | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [warningNote, setWarningNote] = useState<string | null>(null);

  useEffect(() => {
    if (focusUploadSignal > 0) {
      uploadSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      dropzoneTriggerRef.current?.focus();
    }
  }, [focusUploadSignal]);

  const hasAgencyItineraryPdf = documents.some(
    (d) => d.docType === "itinerary_pdf"
  );

  function clearSelectedFile() {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function selectAndValidatePdf(file: File | null) {
    setUploadError(null);
    setStatusNote(null);
    setWarningNote(null);

    if (!file) {
      clearSelectedFile();
      return;
    }

    const headerBytes = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    const validation = validatePdfUpload(
      { size: file.size, name: file.name, mimeType: file.type },
      headerBytes
    );
    if (!validation.ok) {
      clearSelectedFile();
      setUploadError({ message: validation.message });
      return;
    }

    setSelectedFile(file);
  }

  function handleFileInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    void selectAndValidatePdf(file);
  }

  function handleDragEnter(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    if (!uploading) {
      setIsDragging(true);
    }
  }

  function handleDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = "copy";
    }
    if (!uploading && !isDragging) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (uploading) return;
    const droppedFile = e.dataTransfer?.files?.[0] ?? null;
    void selectAndValidatePdf(droppedFile);
  }

  async function handlePdfUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (uploadLockRef.current) return;

    setUploadError(null);
    setStatusNote(null);
    setWarningNote(null);

    const form = e.currentTarget;
    const file = selectedFile ?? fileInputRef.current?.files?.[0] ?? null;
    if (!file) {
      setUploadError({
        message: "Arraste ou escolha um arquivo PDF antes de enviar.",
      });
      return;
    }

    const headerBytes = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    const validation = validatePdfUpload(
      { size: file.size, name: file.name, mimeType: file.type },
      headerBytes
    );
    if (!validation.ok) {
      clearSelectedFile();
      setUploadError({ message: validation.message });
      return;
    }

    const body = new FormData();
    body.append("file", file);
    body.append("docType", docType);

    uploadLockRef.current = true;
    setUploading(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/documents`, {
        method: "POST",
        body,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        recordAiOutcome({ ok: false, code: json.code });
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
            `PDF "${created.fileName}" salvo. A indexação de IA está pendente.`
        );
      } else {
        recordAiOutcome({ ok: true });
        setStatusNote(
          `PDF "${created.fileName}" anexado e indexado (${created.charCount} caracteres).`
        );
      }
      form.reset();
      clearSelectedFile();
    } catch {
      setUploadError({
        message: "Falha de rede ao enviar o PDF.",
        actionHint: "Verifique sua conexão e tente novamente.",
      });
    } finally {
      setUploading(false);
      uploadLockRef.current = false;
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
    if (auditLockRef.current) return;
    auditLockRef.current = true;
    setAuditError(null);
    setAuditDegradedReason(null);
    setStatusNote(null);
    setAuditing(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/audit`, {
        method: "POST",
        headers: {
          "x-idempotency-key": `reval-${tripId}-${Date.now()}`,
        },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        recordAiOutcome({ ok: false, code: json.code });
        setAuditError({
          message: json.error ?? "Não foi possível revalidar o roteiro agora.",
          actionHint: json.actionHint,
          needsSettings: Boolean(json.needsSettings),
        });
        return;
      }
      recordAiOutcome({ ok: true, usedMockAi: Boolean(json.usedMockAi) });
      setAlerts(json.alerts as TripAlert[]);
      if (json.degraded && json.degradedReason) {
        setAuditDegradedReason(String(json.degradedReason));
      }
      setStatusNote(
        json.weatherSource === "open_meteo"
          ? "Roteiro revalidado com previsão real Open-Meteo, segurança e logística."
          : json.usedMockAi
            ? "Revalidação concluída em modo simulado (clima, segurança e logística)."
            : "Roteiro revalidado e salvo na viagem."
      );
    } catch {
      recordAiOutcome({ ok: false, code: "network" });
      setAuditError({
        message: "Falha de rede ao revalidar o roteiro.",
        actionHint: "Verifique sua conexão e tente novamente.",
      });
    } finally {
      setAuditing(false);
      auditLockRef.current = false;
    }
  }

  async function submitQuestion(text: string) {
    const clean = text.trim();
    if (!clean || chatLockRef.current) return;
    chatLockRef.current = true;
    setChatError(null);
    setLastQuestion(clean);
    setAsking(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idempotency-key": `chat-${tripId}-${Date.now()}`,
        },
        body: JSON.stringify({ question: clean }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        recordAiOutcome({ ok: false, code: json.code });
        setChatError({
          message:
            json.error ?? "Não foi possível consultar os documentos agora.",
          actionHint: json.actionHint,
          needsSettings: Boolean(json.needsSettings),
        });
        return;
      }
      recordAiOutcome({ ok: true, usedMockAi: Boolean(json.usedMockAi) });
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
      recordAiOutcome({ ok: false, code: "network" });
      setChatError({
        message: "Falha de rede ao consultar documentos.",
        actionHint: "Verifique sua conexão e tente novamente.",
      });
    } finally {
      setAsking(false);
      chatLockRef.current = false;
    }
  }

  return (
    <div className="space-y-6">
      {statusNote ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-4 py-3 text-sm font-medium text-[var(--vitrip-success)]"
        >
          {statusNote}
        </div>
      ) : null}

      {warningNote ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-4 py-3 text-sm font-medium text-[var(--vitrip-text)]"
        >
          {warningNote}
        </div>
      ) : null}

      {/* 1. Documentos PDF (Hierarquia Principal + Drag-and-Drop) */}
      <section ref={uploadSectionRef} className="vitrip-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="inline-flex items-center gap-1.5 text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
            <FileText
              className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
              aria-hidden="true"
            />
            Documentos PDF
          </h2>
          <span className="text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
            {pluralize(
              documents.length,
              "documento anexado",
              "documentos anexados"
            )}
          </span>
        </div>

        <form onSubmit={handlePdfUpload} className="mt-4 space-y-3">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="trip-pdf-doc-type"
              className="text-xs font-semibold text-[var(--vitrip-muted)]"
            >
              Tipo do documento
            </label>
            <select
              id="trip-pdf-doc-type"
              name="docType"
              value={docType}
              onChange={(e) => setDocType(e.target.value as DocumentType)}
              aria-label="Tipo do documento PDF"
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
            >
              {(Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {DOCUMENT_TYPE_LABELS[key]}
                  </option>
                )
              )}
            </select>
          </div>

          <div
            data-testid="pdf-dropzone"
            data-dragging={isDragging ? "true" : "false"}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed transition-colors ${
              isDragging
                ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent-soft)]"
                : selectedFile
                  ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-surface-low)]"
                  : "border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] hover:border-[var(--vitrip-accent)] hover:bg-[var(--vitrip-surface-subtle)]"
            }`}
          >
            <input
              ref={fileInputRef}
              id="trip-pdf-file-input"
              name="file"
              type="file"
              accept="application/pdf,.pdf"
              aria-label="Selecionar arquivo PDF"
              onChange={handleFileInputChange}
              className="sr-only"
            />

            {selectedFile ? (
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--vitrip-surface)] text-[var(--vitrip-accent-ink)]">
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--vitrip-text)]">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-[var(--vitrip-muted)] tabular-nums">
                      {formatPdfFileSize(selectedFile.size)} · Pronto para enviar
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    ref={dropzoneTriggerRef}
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] disabled:opacity-50 sm:flex-none"
                  >
                    Trocar PDF
                  </button>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={clearSelectedFile}
                    aria-label="Remover arquivo selecionado"
                    className="vitrip-press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)] hover:text-[var(--vitrip-text)] disabled:opacity-50"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                ref={dropzoneTriggerRef}
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="vitrip-press flex min-h-[120px] w-full flex-col items-center justify-center gap-1.5 rounded-2xl px-4 py-5 text-center disabled:opacity-60"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--vitrip-surface)] text-[var(--vitrip-accent-ink)]">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-[var(--vitrip-accent-ink)]">
                  {isDragging
                    ? "Solte o PDF aqui para anexar"
                    : "Arraste seu PDF ou toque para escolher"}
                </span>
                <span className="text-xs text-[var(--vitrip-muted)]">
                  Passagens, vouchers, seguro ou roteiro · até 5 MB
                </span>
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={uploading}
            aria-busy={uploading}
            className="vitrip-press inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60 sm:w-auto"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-4 w-4" aria-hidden="true" />
            )}
            {uploading ? "Enviando PDF…" : "Enviar PDF"}
          </button>
        </form>

        {uploadError ? (
          <div className="mt-3">
            <AiErrorCallout error={uploadError} />
          </div>
        ) : null}

        {documents.length > 0 ? (
          <ul className="mt-4 space-y-3">
            {documents.map((doc) => {
              const isPendingAi = doc.extractedPreview.startsWith(
                "[Pendente de IA]"
              );
              return (
                <li
                  key={doc.id}
                  className="rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] p-3.5 sm:p-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`/api/trips/${tripId}/documents/${doc.id}/download?disposition=inline`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Abrir ${doc.fileName} em nova aba`}
                        data-testid={`open-doc-${doc.id}`}
                        className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-secondary)] hover:bg-[var(--vitrip-secondary-soft)] sm:flex-none"
                      >
                        <ExternalLink
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Abrir</span>
                      </a>

                      <a
                        href={`/api/trips/${tripId}/documents/${doc.id}/download`}
                        download={doc.fileName}
                        aria-label={`Baixar PDF ${doc.fileName}`}
                        data-testid={`download-doc-${doc.id}`}
                        className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] sm:flex-none"
                      >
                        <Download
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Baixar PDF</span>
                      </a>

                      <ConfirmActionButton
                        label={`Excluir ${doc.fileName}`}
                        confirmLabel="Excluir"
                        ariaLabel={`Excluir ${doc.fileName}`}
                        iconOnly
                        testId={`delete-doc-${doc.id}`}
                        onConfirm={() => handleDeleteDocument(doc.id)}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-4 rounded-xl border border-dashed border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] p-3.5 text-xs text-[var(--vitrip-muted)]">
            Nenhum PDF anexado ainda. Envie passagens, voucher do hotel, apólice de seguro ou roteiro da agência.
          </p>
        )}
      </section>

      {/* 2. Perguntar aos seus PDFs (Condicional: ativo apenas quando há PDFs) */}
      <section className="vitrip-card rounded-2xl p-4 sm:p-5">
        <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
          Perguntar aos seus PDFs
        </h2>

        {documents.length === 0 ? (
          <p
            data-testid="docs-chat-empty"
            className="mt-3 rounded-xl border border-dashed border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] p-3.5 text-xs leading-relaxed text-[var(--vitrip-muted)]"
          >
            Anexe um PDF acima para fazer perguntas sobre reservas, bagagem ou apólice.
          </p>
        ) : (
          <>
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
              <label htmlFor="rag-question-input" className="sr-only">
                Pergunta sobre os documentos da viagem
              </label>
              <input
                id="rag-question-input"
                name="question"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Pergunte sobre bagagem, seguro ou check-in…"
                className="vitrip-input min-h-11 flex-1 rounded-xl px-3.5 text-sm"
              />
              <button
                type="submit"
                disabled={asking || question.trim().length < 3}
                aria-busy={asking}
                className="vitrip-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {asking ? "Buscando…" : "Perguntar"}
              </button>
            </form>

            {chatError ? (
              <div className="mt-3">
                <AiErrorCallout
                  error={chatError}
                  onRetry={
                    lastQuestion
                      ? () => submitQuestion(lastQuestion)
                      : undefined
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
                                  {c.fileName} ({Math.round(c.similarity * 100)}
                                  %)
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
          </>
        )}
      </section>

      {/* 3. Revalidação do roteiro (Clima + Segurança + Logística) */}
      <section className="space-y-3 border-t border-[var(--vitrip-divider)] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
              Revalidação do roteiro
            </h2>
            <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
              {hasAgencyItineraryPdf
                ? "Clima, segurança e logística integrados ao PDF da agência."
                : "Previsão do tempo, áreas de atenção, feriados e fechamentos."}
            </p>
          </div>

          <button
            type="button"
            disabled={auditing}
            aria-busy={auditing}
            data-testid="revalidate-itinerary-btn"
            onClick={handleRunAudit}
            className="vitrip-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
          >
            {auditing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            )}
            {auditing ? "Revalidando…" : "Revalidar roteiro"}
          </button>
        </div>

        {auditDegradedReason ? (
          <div
            role="status"
            className="rounded-xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-4 py-3 text-xs leading-relaxed text-[var(--vitrip-text)]"
          >
            {auditDegradedReason}
          </div>
        ) : null}

        {auditError ? (
          <AiErrorCallout
            error={auditError}
            onRetry={handleRunAudit}
            retrying={auditing}
          />
        ) : null}

        {alerts.length === 0 ? (
          <div className="vitrip-card rounded-2xl border-dashed p-5 text-sm text-[var(--vitrip-muted)]">
            Nenhuma revalidação executada ainda. Toque em Revalidar roteiro para checar clima, segurança e pontos críticos.
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.map((alert) => (
              <AlertPillarCard
                key={alert.id}
                id={alert.id}
                category={alert.category}
                severity={alert.severity}
                title={alert.title}
                description={alert.description}
                recommendation={alert.recommendation}
                sources={alert.sources}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
