const FALLBACK_SITE_URL = "https://vitrip.vercel.app";

function normalizeCandidate(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    return parsed.origin;
  } catch {
    return null;
  }
}

export function getSiteUrl(): string {
  return (
    normalizeCandidate(process.env.NEXT_PUBLIC_SITE_URL) ??
    normalizeCandidate(process.env.VERCEL_PROJECT_PRODUCTION_URL) ??
    FALLBACK_SITE_URL
  );
}

export function getSiteUrlObject(): URL {
  return new URL(getSiteUrl());
}
