import type {
  AlertSource,
  GeneratedAttractionDraft,
  GeneratedDiningDraft,
  GeneratedItineraryDayDraft,
} from "./ai";

function normalizeNameKey(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const TRANSIT_OR_LODGING_FILLER_RE =
  /\b(check[\s-]?in|check[\s-]?out|rodoviaria|terminal\s+(?:de\s+onibus|rodoviario|tres\s+cruces|retiro|tiete|novo\s+rio)|aeroporto|airport|transfer|translado|estacao\s+rodoviaria)\b/i;

const GENERIC_LODGING_NAME_RE =
  /^(hotel|pousada|hostel|resort|flat|apart[\s-]?hotel|airbnb)\b|\b(smart\s+hotel|ibis|novotel|mercure|hilton|marriott|radisson|sheraton|holiday\s+inn|wyndham)\b/i;

const HISTORIC_LANDMARK_EXEMPTION_RE =
  /\b(palacio|palace|museu|museum|teatro|theater|castelo|castle|catedral|basilica|igreja|parque|mirante|mirador|farol|faro|estadio|mercado|praca|plaza|monumento|casapueblo|hotel\s+de\s+ville|hotel\s+des\s+invalides|copacabana\s+palace)\b/i;

const DINING_ONLY_ATTRACTION_RE =
  /^(bar|restaurante|restaurant|parrilla|churrascaria|pizzaria|hamburgueria|lanchonete|bistro|bistr[oô]|trattoria|cantina|padaria|confeitaria|sorveteria|gelateria|pub|cervejaria|boteco|tasca|taberna)\b/i;

const CULTURAL_MARKET_EXEMPTION_RE =
  /\b(mercado|market|feirinha|feira|bodega|vinicola|vin[ií]cola|adega|livraria|cafe\s+tortoni|cafe\s+a\s+brasileira|confeitaria\s+colombo|pasteis\s+de\s+belem)\b/i;

export function isLodgingOrTransitFiller(
  name: string,
  tripHotelNames: readonly string[] = []
): boolean {
  const key = normalizeNameKey(name);
  if (!key) return true;

  for (const hotelName of tripHotelNames) {
    const hKey = normalizeNameKey(hotelName);
    if (hKey.length >= 4 && (key === hKey || key.includes(hKey) || hKey.includes(key))) {
      return true;
    }
  }

  if (TRANSIT_OR_LODGING_FILLER_RE.test(key)) {
    return true;
  }

  if (
    GENERIC_LODGING_NAME_RE.test(key) &&
    !HISTORIC_LANDMARK_EXEMPTION_RE.test(key)
  ) {
    return true;
  }

  return false;
}

export function isDiningVenueDisguisedAsAttraction(name: string): boolean {
  const key = normalizeNameKey(name);
  if (!key) return false;
  if (CULTURAL_MARKET_EXEMPTION_RE.test(key)) return false;
  return DINING_ONLY_ATTRACTION_RE.test(key);
}

function demoteAttractionToDining(
  attr: GeneratedAttractionDraft
): GeneratedDiningDraft {
  return {
    name: attr.name,
    category: "must_try",
    specialty: attr.description.slice(0, 180) || "Local tradicional recomendado",
    whyRecommended:
      attr.curiosities.slice(0, 220) ||
      "Ambiente tradicional incluído a partir da pesquisa do dia.",
    priceRange: "$$",
    walkingMinutes: 5,
    latitude: attr.latitude,
    longitude: attr.longitude,
    address: attr.address,
  };
}

/**
 * Deterministic post-AI guardrail:
 * 1. Strips hotels, check-in/out, bus terminals, and airports from attractions.
 * 2. Moves pure bars/restaurants out of attractions into nearby diningOptions.
 * 3. Deduplicates attraction names across days and against blocked names.
 * 4. Re-sequences orderIndex cleanly (1..N).
 */
export function sanitizeGeneratedDays(
  days: GeneratedItineraryDayDraft[],
  options: {
    hotelNames?: readonly string[];
    blockedNames?: readonly string[];
  } = {}
): GeneratedItineraryDayDraft[] {
  const hotelNames = options.hotelNames ?? [];
  const seenAttractionKeys = new Set(
    (options.blockedNames ?? []).map(normalizeNameKey).filter(Boolean)
  );

  return days.map((day) => {
    const keptAttractions: GeneratedAttractionDraft[] = [];
    const demotedDining: GeneratedDiningDraft[] = [];

    for (const attr of day.attractions) {
      if (isLodgingOrTransitFiller(attr.name, hotelNames)) {
        // Rescue any valid dining suggestions attached to the dropped filler
        if (attr.diningOptions.length > 0) {
          demotedDining.push(...attr.diningOptions);
        }
        continue;
      }

      if (isDiningVenueDisguisedAsAttraction(attr.name)) {
        demotedDining.push(demoteAttractionToDining(attr));
        if (attr.diningOptions.length > 0) {
          demotedDining.push(...attr.diningOptions);
        }
        continue;
      }

      const key = normalizeNameKey(attr.name);
      if (!key || seenAttractionKeys.has(key)) {
        continue;
      }
      seenAttractionKeys.add(key);

      keptAttractions.push({
        ...attr,
        diningOptions: [...attr.diningOptions],
      });
    }

    // Attach any demoted bar/restaurant or rescued dining to the last kept attraction
    if (keptAttractions.length > 0 && demotedDining.length > 0) {
      const target = keptAttractions[keptAttractions.length - 1];
      const existingDiningKeys = new Set(
        keptAttractions.flatMap((a) =>
          a.diningOptions.map((d) => normalizeNameKey(d.name))
        )
      );
      for (const food of demotedDining) {
        const fKey = normalizeNameKey(food.name);
        if (!fKey || existingDiningKeys.has(fKey)) continue;
        existingDiningKeys.add(fKey);
        if (target.diningOptions.length < 4) {
          target.diningOptions.push(food);
        }
      }
    }

    const reindexed = keptAttractions.map((attr, idx) => ({
      ...attr,
      orderIndex: idx + 1,
    }));

    return {
      ...day,
      attractions: reindexed,
    };
  });
}

function cleanSourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return "";
  }
}

/**
 * Extracts verified, clickable HTTP(S) sources from Gemini's `groundingMetadata`.
 * Never fabricates URLs and deduplicates by URL/title.
 */
export function extractGroundingSources(
  groundingMetadata: unknown,
  maxSources = 12
): AlertSource[] {
  if (!groundingMetadata || typeof groundingMetadata !== "object") return [];
  const meta = groundingMetadata as {
    groundingChunks?: Array<{
      web?: { uri?: string; title?: string };
      maps?: { uri?: string; title?: string };
    }>;
  };
  const chunks = Array.isArray(meta.groundingChunks)
    ? meta.groundingChunks
    : [];

  const seen = new Set<string>();
  const results: AlertSource[] = [];

  for (const chunk of chunks) {
    const entry = chunk?.web ?? chunk?.maps;
    const rawUrl = entry?.uri?.trim() ?? "";
    if (!/^https?:\/\//i.test(rawUrl)) continue;
    if (seen.has(rawUrl)) continue;

    const rawTitle = entry?.title?.trim() ?? "";
    const host = cleanSourceHost(rawUrl);
    const title = (rawTitle || host || "Fonte web").slice(0, 140);
    if (!title) continue;

    seen.add(rawUrl);
    results.push({ title, url: rawUrl });
    if (results.length >= maxSources) break;
  }

  return results;
}

/**
 * Matches run-level grounding + Wikivoyage sources to a specific city/day or destination,
 * falling back to general run sources if no narrow text match exists.
 */
export function filterSourcesForContext(
  allSources: readonly AlertSource[],
  contextKeywords: readonly string[],
  maxCount = 6
): AlertSource[] {
  const deduped: AlertSource[] = [];
  const seen = new Set<string>();
  for (const s of allSources) {
    if (!s.url || seen.has(s.url)) continue;
    seen.add(s.url);
    deduped.push(s);
  }
  if (deduped.length <= maxCount) return deduped;

  const needles = contextKeywords
    .map(normalizeNameKey)
    .filter((k) => k.length >= 3);
  if (needles.length === 0) return deduped.slice(0, maxCount);

  const matched = deduped.filter((src) => {
    const hay = normalizeNameKey(`${src.title} ${src.url}`);
    return needles.some((n) => hay.includes(n));
  });

  if (matched.length >= 2) {
    return matched.slice(0, maxCount);
  }

  // Merge matched first, then fill with top general sources
  const combined = [...matched];
  for (const src of deduped) {
    if (combined.length >= maxCount) break;
    if (!combined.some((m) => m.url === src.url)) {
      combined.push(src);
    }
  }
  return combined;
}
