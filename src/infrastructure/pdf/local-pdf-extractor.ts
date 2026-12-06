import { extractText } from "unpdf";
import type { PdfExtractorPort } from "@/domain/ai";

export class LocalPdfExtractor implements PdfExtractorPort {
  async extractLocalText(buffer: Uint8Array): Promise<string> {
    const result = await extractText(buffer, { mergePages: true });
    if (Array.isArray(result.text)) {
      return result.text.join("\n\n");
    }
    return String(result.text ?? "");
  }
}
