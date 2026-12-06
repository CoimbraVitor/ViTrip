"use client";

import { useRef, useState } from "react";
import { Send } from "lucide-react";
import type { RagAnswerResult } from "@/domain/ai";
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
          placeholder="Pergunte sobre bagagem, seguro ou check-in..."
          className="vitrip-input min-h-11 flex-1 rounded-xl px-3.5 text-sm"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 3}
          aria-busy={loading}
          className="vitrip-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#0066CC] px-4 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          {loading ? "Buscando..." : "Perguntar"}
        </button>
      </form>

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
