export const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

/** Assinatura binária padrão de arquivos PDF: "%PDF-" */
export const PDF_MAGIC_BYTES = [0x25, 0x50, 0x44, 0x46, 0x2d] as const;

export type PdfValidationErrorCode =
  | "empty_file"
  | "file_too_large"
  | "invalid_pdf_signature";

export type PdfValidationResult =
  | { ok: true }
  | {
      ok: false;
      code: PdfValidationErrorCode;
      httpStatus: 400 | 413;
      message: string;
    };

export interface PdfUploadMeta {
  size: number;
  name?: string;
  mimeType?: string;
}

export function hasPdfMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < PDF_MAGIC_BYTES.length) {
    return false;
  }
  for (let i = 0; i < PDF_MAGIC_BYTES.length; i += 1) {
    if (bytes[i] !== PDF_MAGIC_BYTES[i]) {
      return false;
    }
  }
  return true;
}

export function validatePdfUpload(
  meta: PdfUploadMeta,
  bytes?: Uint8Array
): PdfValidationResult {
  if (!Number.isFinite(meta.size) || meta.size <= 0) {
    return {
      ok: false,
      code: "empty_file",
      httpStatus: 400,
      message: "O arquivo está vazio. Escolha um PDF com conteúdo.",
    };
  }

  if (meta.size > MAX_PDF_BYTES) {
    return {
      ok: false,
      code: "file_too_large",
      httpStatus: 413,
      message: "O PDF ultrapassa o limite de 5 MB. Envie um arquivo menor.",
    };
  }

  if (bytes !== undefined) {
    if (bytes.byteLength === 0) {
      return {
        ok: false,
        code: "empty_file",
        httpStatus: 400,
        message: "O arquivo está vazio. Escolha um PDF com conteúdo.",
      };
    }

    if (bytes.byteLength > MAX_PDF_BYTES) {
      return {
        ok: false,
        code: "file_too_large",
        httpStatus: 413,
        message: "O PDF ultrapassa o limite de 5 MB. Envie um arquivo menor.",
      };
    }

    if (!hasPdfMagicBytes(bytes)) {
      return {
        ok: false,
        code: "invalid_pdf_signature",
        httpStatus: 400,
        message:
          "Este arquivo não é um PDF válido. Envie um documento PDF verdadeiro.",
      };
    }

    return { ok: true };
  }

  if (meta.mimeType || meta.name) {
    const hasPdfMime = meta.mimeType?.toLowerCase() === "application/pdf";
    const hasPdfExt = meta.name?.toLowerCase().endsWith(".pdf") ?? false;
    if (!hasPdfMime && !hasPdfExt) {
      return {
        ok: false,
        code: "invalid_pdf_signature",
        httpStatus: 400,
        message:
          "Este arquivo não é um PDF válido. Envie um documento PDF verdadeiro.",
      };
    }
  }

  return { ok: true };
}

/**
 * Sanitiza o nome do arquivo para uso seguro no header Content-Disposition.
 * Remove quebras de linha, caracteres de controle, aspas e separadores de caminho.
 */
export function sanitizePdfDownloadFilename(rawName: string): string {
  const baseSegment = rawName.split(/[\\/]/).pop() ?? "";
  const ascii = baseSegment
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\x00-\x1f\x7f"';<>:|?*]/g, "")
    .replace(/[^a-zA-Z0-9._ -]/g, "_")
    .replace(/\s+/g, " ")
    .replace(/^\.+/, "")
    .trim();

  const withoutExt = ascii.replace(/\.pdf$/i, "").trim().slice(0, 100).trim();
  const safeBase = withoutExt.replace(/^[._ -]+|[._ -]+$/g, "");
  return `${safeBase || "documento"}.pdf`;
}
