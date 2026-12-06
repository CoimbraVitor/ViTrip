import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ragQuestionSchema } from "@/application/phase3-schemas";
import {
  cosineSimilarity,
  createDeterministicEmbedding,
  type MatchedChunk,
} from "@/domain/ai";
import { MockAiAdapter } from "@/infrastructure/ai/mock-ai-adapter";

const DEMO_RAG_CHUNKS: Array<{
  id: string;
  documentId: string;
  fileName: string;
  docType: "voucher" | "insurance" | "itinerary_pdf";
  chunkIndex: number;
  content: string;
}> = [
  {
    id: "demo-c1",
    documentId: "demo-doc-voucher",
    fileName: "Voucher-TAP-Lisboa-Demo.pdf",
    docType: "voucher",
    chunkIndex: 0,
    content:
      "Franquia de bagagem TAP Air Portugal (voos TP 082 GRU-LIS e TP 083 LIS-GRU): 1 mala despachada de ate 23 kg (dimensoes maximas 158 cm) + 1 bagagem de mao de ate 10 kg + 1 item pessoal sob o assento. Localizadores DEMO82 e DEMO83.",
  },
  {
    id: "demo-c2",
    documentId: "demo-doc-insurance",
    fileName: "Apolice-Seguro-Atlantico-Demo.pdf",
    docType: "insurance",
    chunkIndex: 0,
    content:
      "Apolice DEMO-EU-904218 (Atlantico Seguro Viagem): cobertura medica e hospitalar de EUR 60.000 no Espaco Schengen, cobertura odontologica de EUR 1.000, extravio de bagagem de ate EUR 1.200 e telemedicina 24h em portugues pelo telefone +351 21 000 0000.",
  },
  {
    id: "demo-c3",
    documentId: "demo-doc-itinerary",
    fileName: "Roteiro-Agencia-Horizonte-Demo.pdf",
    docType: "itinerary_pdf",
    chunkIndex: 0,
    content:
      "Hotel Chiado Terraco & Jardim (Opcao B selecionada): check-in a partir das 15h00, check-out ate 12h00, cafe da manha servido das 07h00 as 10h30, elevador amplo e acesso plano ao metro Baixa-Chiado. Transfer de chegada incluido com placa Horizonte Viagens.",
  },
  {
    id: "demo-c4",
    documentId: "demo-doc-itinerary",
    fileName: "Roteiro-Agencia-Horizonte-Demo.pdf",
    docType: "itinerary_pdf",
    chunkIndex: 1,
    content:
      "Passeio a Sintra (Dia 3): trem direto da Estacao Rossio as 08h41, bilhete agendado do Palacio da Pena as 09h30 e onibus circular 434 na saida da estacao para evitar a ladeira a pe. Cancelamento gratuito ate 48h antes.",
  },
];

/**
 * 100% local zero-token RAG demo endpoint for /demo exploration and QA.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { question } = ragQuestionSchema.parse(body);

    const qVec = createDeterministicEmbedding(question);
    const ranked: MatchedChunk[] = DEMO_RAG_CHUNKS.map((chunk) => ({
      ...chunk,
      similarity: cosineSimilarity(qVec, createDeterministicEmbedding(chunk.content)),
    }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 2);

    const mockAi = new MockAiAdapter();
    const answer = await mockAi.answerRagQuestion(question, ranked);

    return NextResponse.json({
      answer,
      citations: ranked.map((c) => ({
        fileName: c.fileName,
        docType: c.docType,
        excerpt: c.content.slice(0, 220),
        similarity: Number(c.similarity.toFixed(2)),
      })),
      usedMockAi: true,
    });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Pergunta inválida." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Não foi possível responder no modo demonstração." },
      { status: 500 }
    );
  }
}
