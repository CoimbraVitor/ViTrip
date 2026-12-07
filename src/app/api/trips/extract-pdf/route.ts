import { NextResponse } from "next/server";
import { extractTripMetadataFromPdf } from "@/application/phase3-use-cases";
import { classifyAiError } from "@/domain/ai-errors";
import { resolveAiProviderForUser } from "@/infrastructure/ai/resolve-ai-config";
import { LocalPdfExtractor } from "@/infrastructure/pdf/local-pdf-extractor";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";

export const maxDuration = 60;

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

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
