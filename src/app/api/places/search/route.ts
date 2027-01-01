import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildPhotonSearchUrl,
  filterAndFormatPhotonFeatures,
  resolveEffectiveCountryCode,
  searchMockPlaces,
  type PhotonFeature,
  type PlaceSearchMode,
  type PlaceSuggestion,
} from "@/domain/place-search";
import { isMockAiEnabled } from "@/infrastructure/ai/resolve-ai-config";

export type { PlaceSuggestion };

const placesSearchQuerySchema = z.object({
  q: z.string().trim(),
  mode: z
    .string()
    .optional()
    .transform((val): PlaceSearchMode => (val === "city" ? "city" : "address")),
  country: z.string().trim().max(100).optional().default(""),
  countryCode: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val ? val.toUpperCase() : undefined))
    .refine((val) => !val || /^[A-Z]{2}$/.test(val), {
      message: "Código de país ISO-2 inválido.",
    }),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = placesSearchQuerySchema.safeParse({
    q: searchParams.get("q") ?? "",
    mode: searchParams.get("mode") ?? undefined,
    country: searchParams.get("country") ?? undefined,
    countryCode: searchParams.get("countryCode") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { results: [], unavailable: false },
      { status: 400 }
    );
  }

  const { q: query, mode, country: countryHint, countryCode } = parsed.data;

  if (query.length < 2 || query.length > 160) {
    return NextResponse.json({ results: [], unavailable: false });
  }

  const effectiveCountryCode = resolveEffectiveCountryCode({
    mode,
    countryCode,
    countryHint,
  });

  if (isMockAiEnabled()) {
    return NextResponse.json({
      results: searchMockPlaces(query, mode, effectiveCountryCode).slice(0, 6),
      unavailable: false,
      mock: true,
    });
  }

  const photonUrl = buildPhotonSearchUrl({
    query,
    mode,
    countryHint,
    countryCode: effectiveCountryCode,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(photonUrl.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "ViTrip/1.0 (https://vitrip.app)",
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json({ results: [], unavailable: true });
    }

    const data = (await res.json()) as { features?: PhotonFeature[] };
    const results = filterAndFormatPhotonFeatures(data.features ?? [], {
      mode,
      countryCode: effectiveCountryCode,
    });

    return NextResponse.json({ results, unavailable: false });
  } catch {
    return NextResponse.json({ results: [], unavailable: true });
  } finally {
    clearTimeout(timer);
  }
}
