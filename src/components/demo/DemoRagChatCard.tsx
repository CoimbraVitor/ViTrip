"use client";

import { useRef, useState } from "react";
import { CheckCircle2, FileUp, Loader2, Send } from "lucide-react";
import type { ExtractedTripPdfData, RagAnswerResult } from "@/domain/ai";
import {
  AiErrorCallout,
  type UiAiError,
} from "@/components/ai/AiErrorCallout";
import { useAiStatus } from "@/components/ai/AiStatusProvider";

const DEMO_QUESTIONS = [
  "Qual a franquia de bagagem nos voos da TAP?",
  "Qual a cobertura médica do seguro viagem?",
  "Qual o horário de check-in do hotel?",
];

export function DemoRagChatCard() {
  const { recordAiOutcome } = useAiStatus();
  const askLockRef = useRef(false);
  const [question, setQuestion] = useState("");
  const [lastQuestion, setLastQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<UiAiError | null>(null);
  const [answer, setAnswer] = useState<{
    question: string;
    result: RagAnswerResult;
  } | null>(null);
  const [extractingDemoPdf, setExtractingDemoPdf] = useState(false);
  const [demoExtracted, setDemoExtracted] =
    useState<ExtractedTripPdfData | null>(null);

  async function handleDemoExtractPdf(file?: File) {
    if (extractingDemoPdf) return;
    setExtractingDemoPdf(true);
    setError(null);
    try {
      let res: Response;
      if (file) {
        const body = new FormData();
        body.append("file", file);
        res = await fetch("/api/demo/extract-pdf", { method: "POST", body });
      } else {
        res = await fetch("/api/demo/extract-pdf", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileName: "cotacao-agencia-lisboa.pdf" }),
        });
      }
      const json = (await res.json().catch(() => ({}))) as {
        extracted?: ExtractedTripPdfData;
      };
      if (res.ok && json.extracted) {
        setDemoExtracted(json.extracted);
        recordAiOutcome({ ok: true, usedMockAi: true });
      }
    } finally {
      setExtractingDemoPdf(false);
    }
  }

  async function ask(text: string) {
    const clean = text.trim();
    if (!clean || askLockRef.current) return;
    askLockRef.current = true;
    setLoading(true);
    setError(null);
    setLastQuestion(clean);
    try {
      const res = await fetch("/api/demo/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: clean }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        recordAiOutcome({ ok: false, code: json.code });
        setError({
          message: json.error ?? "Não foi possível consultar os documentos.",
          actionHint: json.actionHint ?? "Tente novamente em instantes.",
          needsSettings: Boolean(json.needsSettings),
        });
        return;
      }
      recordAiOutcome({ ok: true, usedMockAi: true });
      setAnswer({ question: clean, result: json as RagAnswerResult });
      setQuestion("");
    } catch {
      recordAiOutcome({ ok: false, code: "network" });
      setError({
        message: "Falha de rede ao consultar os documentos.",
        actionHint: "Verifique sua conexão e tente novamente.",
      });
    } finally {
      setLoading(false);
      askLockRef.current = false;
    }
  }

  return (
    <section
      aria-labelledby="demo-rag-heading"
      className="vitrip-card rounded-2xl p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="demo-rag-heading"
          className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]"
        >
          Pergunte aos documentos
        </h2>
        <span className="text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
          3 PDFs de exemplo
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {DEMO_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => ask(q)}
            className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] px-3.5 text-left text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
        className="mt-3 flex flex-col gap-2 sm:flex-row"
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Pergunte sobre bagagem, seguro ou check-in…"
          className="vitrip-input min-h-11 flex-1 rounded-xl px-3.5 text-sm"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 3}
          aria-busy={loading}
          className="vitrip-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-4 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          {loading ? "Buscando…" : "Perguntar"}
        </button>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--vitrip-divider)] pt-4">
        <p className="text-xs text-[var(--vitrip-muted)]">
          Teste o pré-preenchimento automático via PDF (0 tokens):
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={extractingDemoPdf}
            data-testid="demo-pdf-prefill-btn"
            onClick={() => handleDemoExtractPdf()}
            className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)] disabled:opacity-60"
          >
            {extractingDemoPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {extractingDemoPdf ? "Extraindo…" : "Simular extração de PDF"}
          </button>
        </div>
      </div>

      {demoExtracted ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="demo-pdf-prefill-result"
          className="mt-3 rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] p-3.5 text-xs"
        >
          <p className="inline-flex items-center gap-1.5 font-semibold text-[var(--vitrip-success)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            PDF extraído: {demoExtracted.title}
          </p>
          <p className="mt-1 text-[var(--vitrip-text)] tabular-nums">
            {demoExtracted.destination}, {demoExtracted.country} ·{" "}
            {demoExtracted.startDate} a {demoExtracted.endDate} ·{" "}
            {demoExtracted.hotels.length} hotel(is) ·{" "}
            {demoExtracted.flights.length} voo(s)
          </p>
        </div>
      ) : null}

      {error ? (
        <div className="mt-3">
          <AiErrorCallout
            error={error}
            onRetry={lastQuestion ? () => ask(lastQuestion) : undefined}
            retrying={loading}
          />
        </div>
      ) : null}

      {answer ? (
        <div
          data-testid="demo-rag-answer"
          className="mt-4 border-t border-[var(--vitrip-divider)] pt-4"
        >
          <p className="text-xs font-semibold text-[var(--vitrip-accent-ink)]">
            {answer.question}
          </p>
          <p className="mt-1.5 text-sm text-[var(--vitrip-text)]">
            {answer.result.answer}
          </p>
          {answer.result.citations.length > 0 ? (
            <p className="mt-2 text-xs text-[var(--vitrip-muted)]">
              Fontes:{" "}
              {answer.result.citations.map((c) => c.fileName).join(", ")}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
