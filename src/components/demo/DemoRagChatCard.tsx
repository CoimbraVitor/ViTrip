"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import type { RagAnswerResult } from "@/domain/ai";

const DEMO_QUESTIONS = [
  "Qual a franquia de bagagem nos voos da TAP?",
  "Qual a cobertura médica do seguro viagem?",
  "Qual o horário de check-in do hotel?",
];

export function DemoRagChatCard() {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<{
    question: string;
    result: RagAnswerResult;
  } | null>(null);

  async function ask(text: string) {
    const clean = text.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/demo/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: clean }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Não foi possível consultar os documentos.");
        return;
      }
      setAnswer({ question: clean, result: json as RagAnswerResult });
      setQuestion("");
    } catch {
      setError("Falha de rede ao consultar os documentos.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      aria-labelledby="demo-rag-heading"
      className="rounded-2xl border border-black/[0.08] bg-[#FFFFFF] p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="demo-rag-heading"
          className="text-base font-semibold tracking-tight text-[#1D1D1F]"
        >
          Pergunte aos documentos da agência
        </h2>
        <span className="text-xs font-medium text-[#515154] tabular-nums">
          3 PDFs de exemplo
        </span>
      </div>

      <p className="mt-1 text-sm text-[#515154]">
        Consulte detalhes do voucher da TAP, da apólice de seguro ou do roteiro sem abrir os arquivos.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {DEMO_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => ask(q)}
            className="vitrip-press min-h-11 rounded-xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 text-left text-xs font-semibold text-[#1D1D1F] hover:bg-[#ECECF0] disabled:opacity-50"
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
          className="min-h-11 flex-1 rounded-xl border border-black/[0.12] bg-[#FFFFFF] px-3.5 text-sm text-[#1D1D1F] placeholder:text-[#6E6E73]"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 3}
          className="vitrip-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#0066CC] px-4 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          {loading ? "Buscando..." : "Perguntar"}
        </button>
      </form>

      {error ? (
        <p role="alert" className="mt-3 text-sm font-medium text-[#C91D2A]">
          {error}
        </p>
      ) : null}

      {answer ? (
        <div
          data-testid="demo-rag-answer"
          className="mt-4 border-t border-black/[0.06] pt-4"
        >
          <p className="text-xs font-semibold text-[#0066CC]">
            {answer.question}
          </p>
          <p className="mt-1.5 text-sm text-[#1D1D1F]">
            {answer.result.answer}
          </p>
          {answer.result.citations.length > 0 ? (
            <p className="mt-2 text-xs text-[#515154]">
              Fontes:{" "}
              {answer.result.citations.map((c) => c.fileName).join(", ")}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
