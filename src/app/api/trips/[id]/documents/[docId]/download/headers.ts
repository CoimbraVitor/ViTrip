import { z } from "zod";
import { sanitizePdfDownloadFilename } from "@/domain/pdf-validation";

const downloadDispositionSchema = z.enum(["inline", "attachment"]);

export type PdfDownloadDisposition = z.infer<typeof downloadDispositionSchema>;

export function resolveDownloadDisposition(
  requestUrl: string
): PdfDownloadDisposition {
  try {
    const parsedUrl = new URL(requestUrl, "http://localhost");
    const rawDisposition = parsedUrl.searchParams.get("disposition");
    const parsed = downloadDispositionSchema.safeParse(rawDisposition);
    return parsed.success ? parsed.data : "attachment";
  } catch {
    return "attachment";
  }
}

export function buildPdfDownloadHeaders(params: {
  fileName: string;
  byteLength: number;
  disposition: PdfDownloadDisposition;
}): Record<string, string> {
  const safeFileName = sanitizePdfDownloadFilename(params.fileName);

  return {
    "Content-Type": "application/pdf",
    "Content-Disposition": `${params.disposition}; filename="${safeFileName}"`,
    "Content-Length": String(params.byteLength),
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  };
}
