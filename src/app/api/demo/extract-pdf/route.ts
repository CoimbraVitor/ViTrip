import { NextResponse } from "next/server";
import { MockAiAdapter } from "@/infrastructure/ai/mock-ai-adapter";

/**
 * Zero-token demo endpoint demonstrating automatic trip pre-fill from a PDF.
 */
export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  let fileName = "roteiro-agencia-lisboa.pdf";

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData().catch(() => null);
    const file = formData?.get("file");
    if (file instanceof File && file.name) {
      fileName = file.name.slice(0, 140);
    }
  } else {
    const body = (await request.json().catch(() => ({}))) as {
      fileName?: string;
    };
    if (body.fileName) {
      fileName = String(body.fileName).slice(0, 140);
    }
  }

  const adapter = new MockAiAdapter();
  const extracted = await adapter.extractTripDetailsFromPdfText(
    fileName,
    fileName
  );

  return NextResponse.json({
    ok: true,
    extracted,
    extractionMode: "local_text",
    usedMockAi: true,
  });
}
