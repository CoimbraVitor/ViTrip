import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { documentTypeSchema } from "@/application/phase3-schemas";
import { ingestTripPdfDocument } from "@/application/phase3-use-cases";
import {
  AiKeyRequiredError,
  resolveAiProviderForUser,
} from "@/infrastructure/ai/resolve-ai-config";
import { LocalPdfExtractor } from "@/infrastructure/pdf/local-pdf-extractor";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseAiRepository } from "@/infrastructure/supabase/ai-repository";
import { SupabaseTripRepository } from "@/infrastructure/supabase/trip-repository";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "documento.pdf";
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: tripId } = await context.params;
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const tripRepo = new SupabaseTripRepository(supabase);
    const trip = await tripRepo.getById(user.id, tripId);
    if (!trip) {
      return NextResponse.json(
        { error: "Viagem não encontrada." },
        { status: 404 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const docType = documentTypeSchema.parse(
      formData.get("docType") ?? "other"
    );

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Selecione um arquivo PDF válido." },
        { status: 400 }
      );
    }

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      return NextResponse.json(
        { error: "Apenas arquivos PDF são aceitos." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_PDF_BYTES) {
      return NextResponse.json(
        { error: "O PDF deve ter entre 1 byte e 10 MB." },
        { status: 400 }
      );
    }

    const settingsRepo = new SupabaseUserSettingsRepository(supabase);
    const aiProvider = await resolveAiProviderForUser(
      settingsRepo,
      user.id,
      user.email
    );

    const bytes = new Uint8Array(await file.arrayBuffer());
    const safeName = sanitizeFileName(file.name);
    const storagePath = `${user.id}/${tripId}/${Date.now()}-${safeName}`;

    // Upload raw PDF to private Supabase Storage bucket (RLS by user_id folder)
    const { error: uploadError } = await supabase.storage
      .from("trip-documents")
      .upload(storagePath, bytes, {
        contentType: "application/pdf",
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Erro ao enviar PDF ao Storage: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const aiRepo = new SupabaseAiRepository(supabase);
    const pdfExtractor = new LocalPdfExtractor();

    const saved = await ingestTripPdfDocument(
      { pdfExtractor, aiProvider, aiRepo },
      {
        userId: user.id,
        tripId,
        fileName: file.name.slice(0, 140),
        storagePath,
        docType,
        pdfBuffer: bytes,
      }
    );

    // Audit log without PII
    console.info(
      `[ViTrip PDF] strategy=${saved.extractionMode} chars=${saved.charCount} docType=${saved.docType} mock=${aiProvider.isMock}`
    );

    return NextResponse.json({ document: saved }, { status: 201 });
  } catch (err) {
    if (err instanceof AiKeyRequiredError) {
      return NextResponse.json({ error: err.message }, { status: 402 });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Erro ao processar o documento.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await context.params;
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const url = new URL(request.url);
    const documentId = url.searchParams.get("documentId");
    if (!documentId) {
      return NextResponse.json(
        { error: "documentId obrigatório." },
        { status: 400 }
      );
    }

    const aiRepo = new SupabaseAiRepository(supabase);
    const storagePath = await aiRepo.deleteDocument(user.id, documentId);

    if (storagePath) {
      await supabase.storage.from("trip-documents").remove([storagePath]);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Erro ao excluir documento.",
      },
      { status: 500 }
    );
  }
}
