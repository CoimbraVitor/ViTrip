"use client";

import { useState } from "react";
import { MessageSquare, Send } from "lucide-react";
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
        setError(json.error ?? "Erro na consulta simulada.");
        return;
      }
      setAnswer({ question: clean, result: json as RagAnswerResult });
      setQuestion("");
    } catch {
      setError("Falha ao consultar documentos de demonstração.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      aria-labelledby="demo-rag-heading"
      className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-[#0F4C5C]" aria-hidden="true" />
          <h2 id="demo-rag-heading" className="text-base font-bold text-[#0F172A]">
            Chat RAG com Documentos da Agência (Simulado — 0 tokens)
          </h2>
        </div>
        <span className="rounded-full bg-[#0F4C5C]/10 px-2.5 py-1 text-xs font-bold text-[#0F4C5C]">
          3 PDFs fictícios indexados
        </span>
      </div>

      <p className="mt-1.5 text-xs text-[#475569]">
        Teste fazer perguntas sobre o voucher da TAP, a apólice do seguro ou o roteiro da agência usando busca por similaridade vetorial local.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {DEMO_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => ask(q)}
            className="min-h-11 rounded-xl border border-[#CBD5E1] bg-[#F8F9FA] px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#FFFFFF] disabled:opacity-50"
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
          className="min-h-11 flex-1 rounded-xl border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A]"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 3}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#0F4C5C] px-4 text-sm font-bold text-white transition hover:bg-[#0A3642] disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          {loading ? "Consultando..." : "Perguntar"}
        </button>
      </form>

      {error ? (
        <p role="alert" className="mt-3 text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}

      {answer ? (
        <div
          data-testid="demo-rag-answer"
          className="mt-4 rounded-xl border border-[#0F4C5C]/25 bg-[#F8F9FA] p-4"
        >
          <p className="text-xs font-bold text-[#0F4C5C]">
            Pergunta: {answer.question}
          </p>
          <p className="mt-2 text-sm text-[#0F172A]">{answer.result.answer}</p>
          {answer.result.citations.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {answer.result.citations.map((c, idx) => (
                <span
                  key={`demo-cit-${idx}`}
                  className="rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-2 py-0.5 text-xs font-semibold text-[#475569]"
                >
                  {c.fileName}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
