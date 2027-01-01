import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { documentTypeSchema } from "@/application/phase3-schemas";
import { ingestTripPdfDocument } from "@/application/phase3-use-cases";
import { classifyAiError } from "@/domain/ai-errors";
import { validatePdfUpload } from "@/domain/pdf-validation";
import type { AiProviderPort } from "@/domain/ai";
import {
  AiKeyRequiredError,
  resolveAiProviderForUser,
} from "@/infrastructure/ai/resolve-ai-config";
import { LocalPdfExtractor } from "@/infrastructure/pdf/local-pdf-extractor";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseAiRepository } from "@/infrastructure/supabase/ai-repository";
import { SupabaseTripRepository } from "@/infrastructure/supabase/trip-repository";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";

export const maxDuration = 60;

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

    const metaValidation = validatePdfUpload({
      size: file.size,
      name: file.name,
      mimeType: file.type,
    });
    if (!metaValidation.ok) {
      return NextResponse.json(
        { error: metaValidation.message, code: metaValidation.code },
        { status: metaValidation.httpStatus }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const byteValidation = validatePdfUpload(
      { size: file.size, name: file.name, mimeType: file.type },
      bytes
    );
    if (!byteValidation.ok) {
      return NextResponse.json(
        { error: byteValidation.message, code: byteValidation.code },
        { status: byteValidation.httpStatus }
      );
    }

    const settingsRepo = new SupabaseUserSettingsRepository(supabase);
    let aiProvider: AiProviderPort | null = null;
    try {
      aiProvider = await resolveAiProviderForUser(
        settingsRepo,
        user.id,
        user.email
      );
    } catch (err) {
      if (!(err instanceof AiKeyRequiredError)) {
        // Still allow saving the PDF safely without AI indexing
        aiProvider = null;
      }
    }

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
        {
          error: "Não foi possível salvar o PDF no armazenamento agora. Tente novamente.",
          code: "storage_error",
          needsSettings: false,
        },
        { status: 503 }
      );
    }

    const aiRepo = new SupabaseAiRepository(supabase);
    const pdfExtractor = new LocalPdfExtractor();

    const result = await ingestTripPdfDocument(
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
      `[ViTrip PDF] strategy=${result.document.extractionMode} chars=${result.document.charCount} docType=${result.document.docType} pendingAi=${result.pendingAiIndexing} mock=${aiProvider?.isMock ?? false}`
    );

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Dados inválidos.", code: "validation" },
        { status: 400 }
      );
    }
    const friendly = classifyAiError(err);
    console.warn(
      `[ViTrip AI Error] route=/api/trips/[id]/documents code=${friendly.code} status=${friendly.status}`
    );
    return NextResponse.json(
      {
        error: friendly.message,
        actionHint: friendly.actionHint,
        code: friendly.code,
        needsSettings: friendly.needsSettings,
      },
      { status: friendly.status }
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
