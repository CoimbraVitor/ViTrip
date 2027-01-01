import { NextResponse } from "next/server";
import { z } from "zod";
import { sanitizePdfDownloadFilename } from "@/domain/pdf-validation";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";

const downloadParamsSchema = z.object({
  id: z.string().uuid(),
  docId: z.string().uuid(),
});

function isMissingTableOrColumnError(error: {
  code?: string;
  message?: string;
}): boolean {
  return (
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "PGRST205" ||
    /does not exist|could not find the table/i.test(error.message ?? "")
  );
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; docId: string }> }
) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const rawParams = await context.params;
    const parsedParams = downloadParamsSchema.safeParse(rawParams);
    if (!parsedParams.success) {
      return NextResponse.json(
        { error: "Documento não encontrado." },
        { status: 404 }
      );
    }

    const { id: tripId, docId } = parsedParams.data;

    const { data: doc, error: docError } = await supabase
      .from("trip_documents")
      .select("id, file_name, storage_path")
      .eq("id", docId)
      .eq("trip_id", tripId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (docError) {
      if (isMissingTableOrColumnError(docError)) {
        return NextResponse.json(
          { error: "Documento não encontrado." },
          { status: 404 }
        );
      }
      return NextResponse.json(
        { error: "Não foi possível consultar o documento agora." },
        { status: 503 }
      );
    }

    if (!doc || !doc.storage_path) {
      return NextResponse.json(
        { error: "Documento não encontrado." },
        { status: 404 }
      );
    }

    const storagePath = String(doc.storage_path);
    if (
      storagePath.includes("..") ||
      !storagePath.startsWith(`${user.id}/`)
    ) {
      return NextResponse.json(
        { error: "Documento não encontrado." },
        { status: 404 }
      );
    }

    const { data: fileBlob, error: downloadError } = await supabase.storage
      .from("trip-documents")
      .download(storagePath);

    if (downloadError || !fileBlob) {
      const statusCode =
        downloadError &&
        "statusCode" in downloadError &&
        String(downloadError.statusCode) === "404"
          ? 404
          : /not found/i.test(downloadError?.message ?? "")
            ? 404
            : 503;

      return NextResponse.json(
        {
          error:
            statusCode === 404
              ? "Arquivo PDF não encontrado no armazenamento."
              : "Não foi possível baixar o PDF agora. Tente novamente.",
        },
        { status: statusCode }
      );
    }

    const safeFileName = sanitizePdfDownloadFilename(String(doc.file_name));
    const arrayBuffer = await fileBlob.arrayBuffer();

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFileName}"`,
        "Content-Length": String(arrayBuffer.byteLength),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Erro inesperado ao baixar o documento." },
      { status: 500 }
    );
  }
}
