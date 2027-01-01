import { NextResponse } from "next/server";
import { extractTripMetadataFromPdf } from "@/application/phase3-use-cases";
import { classifyAiError } from "@/domain/ai-errors";
import { validatePdfUpload } from "@/domain/pdf-validation";
import { resolveAiProviderForUser } from "@/infrastructure/ai/resolve-ai-config";
import { LocalPdfExtractor } from "@/infrastructure/pdf/local-pdf-extractor";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "Selecione um arquivo PDF válido." },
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
        { ok: false, error: metaValidation.message, code: metaValidation.code },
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
        { ok: false, error: byteValidation.message, code: byteValidation.code },
        { status: byteValidation.httpStatus }
      );
    }

    const settingsRepo = new SupabaseUserSettingsRepository(supabase);
    const aiProvider = await resolveAiProviderForUser(
      settingsRepo,
      user.id,
      user.email
    );

    const pdfExtractor = new LocalPdfExtractor();

    const result = await extractTripMetadataFromPdf(
      { pdfExtractor, aiProvider },
      {
        fileName: file.name.slice(0, 140),
        pdfBuffer: bytes,
      }
    );

    console.info(
      `[ViTrip PDF Prefill] strategy=${result.extractionMode} chars=${result.charCount} hotels=${result.extracted.hotels.length} flights=${result.extracted.flights.length} mock=${result.usedMockAi}`
    );

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (err) {
    const friendly = classifyAiError(err);
    const zodPaths =
      err && typeof err === "object" && "issues" in err && Array.isArray((err as { issues?: unknown[] }).issues)
        ? (err as { issues: Array<{ path?: unknown[] }> }).issues
            .slice(0, 5)
            .map((i) => (i.path ?? []).join("."))
            .join(",")
        : "";
    console.warn(
      `[ViTrip AI Error] route=/api/trips/extract-pdf code=${friendly.code} status=${friendly.status}${zodPaths ? ` zodPaths=${zodPaths}` : ""}`
    );
    return NextResponse.json(
      {
        ok: false,
        error: friendly.message,
        actionHint: friendly.actionHint,
        code: friendly.code,
        needsSettings: friendly.needsSettings,
      },
      { status: friendly.status }
    );
  }
}
