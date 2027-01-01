import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_PDF_BYTES,
  PDF_MAGIC_BYTES,
  hasPdfMagicBytes,
  sanitizePdfDownloadFilename,
  validatePdfUpload,
} from "./pdf-validation";

const VALID_PDF_HEADER = new Uint8Array([
  0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a,
]); // "%PDF-1.7\n"

test("MAX_PDF_BYTES is 5 MB and PDF_MAGIC_BYTES matches %PDF-", () => {
  assert.equal(MAX_PDF_BYTES, 5 * 1024 * 1024);
  assert.deepEqual([...PDF_MAGIC_BYTES], [0x25, 0x50, 0x44, 0x46, 0x2d]);
  assert.equal(
    new TextDecoder().decode(new Uint8Array(PDF_MAGIC_BYTES)),
    "%PDF-"
  );
});

test("validatePdfUpload accepts valid PDF within 5 MB limit", () => {
  const exactLimitResult = validatePdfUpload(
    { size: MAX_PDF_BYTES, name: "roteiro.pdf", mimeType: "application/pdf" },
    VALID_PDF_HEADER
  );
  assert.deepEqual(exactLimitResult, { ok: true });

  const smallPdfResult = validatePdfUpload(
    { size: VALID_PDF_HEADER.byteLength, name: "voucher.pdf" },
    VALID_PDF_HEADER
  );
  assert.deepEqual(smallPdfResult, { ok: true });
});

test("validatePdfUpload rejects files larger than 5 MB with HTTP 413", () => {
  const result = validatePdfUpload(
    {
      size: MAX_PDF_BYTES + 1,
      name: "grande.pdf",
      mimeType: "application/pdf",
    },
    VALID_PDF_HEADER
  );
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, "file_too_large");
    assert.equal(result.httpStatus, 413);
    assert.match(result.message, /5 MB/);
  }
});

test("validatePdfUpload rejects empty files with HTTP 400", () => {
  const zeroMeta = validatePdfUpload(
    { size: 0, name: "vazio.pdf", mimeType: "application/pdf" },
    new Uint8Array(0)
  );
  assert.equal(zeroMeta.ok, false);
  if (!zeroMeta.ok) {
    assert.equal(zeroMeta.code, "empty_file");
    assert.equal(zeroMeta.httpStatus, 400);
  }

  const zeroBytes = validatePdfUpload(
    { size: 120, name: "vazio.pdf", mimeType: "application/pdf" },
    new Uint8Array(0)
  );
  assert.equal(zeroBytes.ok, false);
  if (!zeroBytes.ok) {
    assert.equal(zeroBytes.code, "empty_file");
    assert.equal(zeroBytes.httpStatus, 400);
  }
});

test("validatePdfUpload rejects plain text renamed to .pdf with HTTP 400", () => {
  const textBytes = new TextEncoder().encode("Passagem aerea texto puro");
  const result = validatePdfUpload(
    {
      size: textBytes.byteLength,
      name: "passagem.pdf",
      mimeType: "application/pdf",
    },
    textBytes
  );
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, "invalid_pdf_signature");
    assert.equal(result.httpStatus, 400);
  }
});

test("validatePdfUpload rejects PNG image renamed to .pdf with HTTP 400", () => {
  const pngBytes = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  const result = validatePdfUpload(
    {
      size: pngBytes.byteLength,
      name: "voucher-falso.pdf",
      mimeType: "application/pdf",
    },
    pngBytes
  );
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, "invalid_pdf_signature");
    assert.equal(result.httpStatus, 400);
  }
});

test("validatePdfUpload rejects truncated buffers shorter than 5 bytes", () => {
  const shortBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46]); // "%PDF" without "-"
  assert.equal(hasPdfMagicBytes(shortBytes), false);

  const result = validatePdfUpload(
    { size: 4, name: "curto.pdf", mimeType: "application/pdf" },
    shortBytes
  );
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, "invalid_pdf_signature");
    assert.equal(result.httpStatus, 400);
  }
});

test("validatePdfUpload rejects non-PDF metadata when bytes are not yet read", () => {
  const result = validatePdfUpload({
    size: 1024,
    name: "foto.jpg",
    mimeType: "image/jpeg",
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, "invalid_pdf_signature");
    assert.equal(result.httpStatus, 400);
  }
});

test("sanitizePdfDownloadFilename strips dangerous header and path characters", () => {
  assert.equal(
    sanitizePdfDownloadFilename("../../etc/passwd"),
    "passwd.pdf"
  );
  assert.equal(
    sanitizePdfDownloadFilename('Roteiro "São Paulo"\r\nX-Injected: 1.pdf'),
    "Roteiro Sao PauloX-Injected 1.pdf"
  );
  assert.equal(sanitizePdfDownloadFilename("   "), "documento.pdf");
  assert.equal(
    sanitizePdfDownloadFilename("Voucher Hotel Lisboa.PDF"),
    "Voucher Hotel Lisboa.pdf"
  );
});
