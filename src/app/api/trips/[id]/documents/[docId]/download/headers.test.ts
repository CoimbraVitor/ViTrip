import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPdfDownloadHeaders,
  resolveDownloadDisposition,
} from "./headers";

test("resolveDownloadDisposition defaults to attachment when omitted or invalid", () => {
  assert.equal(
    resolveDownloadDisposition(
      "https://vitrip.app/api/trips/123/documents/456/download"
    ),
    "attachment"
  );
  assert.equal(
    resolveDownloadDisposition(
      "https://vitrip.app/api/trips/123/documents/456/download?disposition=attachment"
    ),
    "attachment"
  );
  assert.equal(
    resolveDownloadDisposition(
      "https://vitrip.app/api/trips/123/documents/456/download?disposition=inline%3B%20evil%3D1"
    ),
    "attachment"
  );
  assert.equal(
    resolveDownloadDisposition(
      "https://vitrip.app/api/trips/123/documents/456/download?disposition=unknown"
    ),
    "attachment"
  );
});

test("resolveDownloadDisposition accepts disposition=inline", () => {
  assert.equal(
    resolveDownloadDisposition(
      "https://vitrip.app/api/trips/123/documents/456/download?disposition=inline"
    ),
    "inline"
  );
});

test("buildPdfDownloadHeaders sets secure PDF headers for inline and attachment", () => {
  const inlineHeaders = buildPdfDownloadHeaders({
    fileName: "Voucher Hotel Montevidéu.pdf",
    byteLength: 4096,
    disposition: "inline",
  });

  assert.equal(inlineHeaders["Content-Type"], "application/pdf");
  assert.equal(
    inlineHeaders["Content-Disposition"],
    'inline; filename="Voucher Hotel Montevideu.pdf"'
  );
  assert.equal(inlineHeaders["Content-Length"], "4096");
  assert.equal(inlineHeaders["X-Content-Type-Options"], "nosniff");
  assert.equal(inlineHeaders["Cache-Control"], "private, no-store");

  const attachmentHeaders = buildPdfDownloadHeaders({
    fileName: "../seguro\"\r\n.pdf",
    byteLength: 1024,
    disposition: "attachment",
  });

  assert.equal(attachmentHeaders["Content-Type"], "application/pdf");
  assert.equal(
    attachmentHeaders["Content-Disposition"],
    'attachment; filename="seguro.pdf"'
  );
  assert.equal(attachmentHeaders["Content-Length"], "1024");
  assert.equal(attachmentHeaders["X-Content-Type-Options"], "nosniff");
  assert.equal(attachmentHeaders["Cache-Control"], "private, no-store");
});
