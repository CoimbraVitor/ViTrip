import type { GeneratedItineraryDayDraft } from "@/domain/ai";
import { haversineDistanceKm } from "@/domain/itinerary";

const USER_AGENT = "ViTrip/1.0 (https://github.com/vitrip; travel-curation)";
const FETCH_TIMEOUT_MS = 3000;
const MAX_PHOTO_DISTANCE_KM = 25;

const BLOCKED_FILENAME_RE =
  /\.(svg|pdf|ogg|ogv|webm|tif|tiff|djvu)(?:$|\?)|(?:^|[/_-])(logo|icon|flag|bandeira|coat[_ ]?of[_ ]?arms|escudo|brasao|map|mapa|locator|blank|capa|cover|album|diagram|plan|blueprint)(?:[._/-]|$)/i;

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

const STOPWORDS = new Set([
  "das",
  "dos",
  "del",
  "las",
  "los",
  "the",
  "and",
  "com",
  "para",
  "por",
  "uma",
  "que",
  "sao",
  "san",
  "santa",
  "santo",
]);

function normalizeFull(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface WikimediaPhotoCandidateCheck {
  requestedName: string;
  matchedTitle: string;
  cityName?: string;
  isCityQuery?: boolean;
  photoUrl: string;
  articleCoords?: { lat: number; lon: number } | null;
  expectedCoords?: { lat: number; lng: number } | null;
}

/**
 * Strict veracity guard: ensures a Wikipedia/Wikimedia photo actually depicts the
 * target landmark rather than a city overview, album cover, map, or distant namesake.
 */
export function isReliableWikimediaPhoto(
  check: WikimediaPhotoCandidateCheck
): boolean {
  const {
    requestedName,
    matchedTitle,
    cityName,
    isCityQuery = false,
    photoUrl,
    articleCoords,
    expectedCoords,
  } = check;

  if (!/^https:\/\//i.test(photoUrl)) return false;
  if (BLOCKED_FILENAME_RE.test(photoUrl)) return false;

  const normMatched = normalizeFull(matchedTitle);
  const normRequested = normalizeFull(requestedName);
  const normCity = cityName ? normalizeFull(cityName) : "";

  if (!normMatched || !normRequested) return false;

  // Never show generic city article photo for a specific landmark
  if (!isCityQuery && normCity && normMatched === normCity && normRequested !== normCity) {
    return false;
  }

  // Coordinate proximity check when both coordinates exist
  let confirmedByCoords = false;
  if (
    articleCoords &&
    expectedCoords &&
    Number.isFinite(articleCoords.lat) &&
    Number.isFinite(articleCoords.lon) &&
    Number.isFinite(expectedCoords.lat) &&
    Number.isFinite(expectedCoords.lng)
  ) {
    const dist = haversineDistanceKm(
      articleCoords.lat,
      articleCoords.lon,
      expectedCoords.lat,
      expectedCoords.lng
    );
    if (dist > MAX_PHOTO_DISTANCE_KM) return false;
    if (dist <= 2) confirmedByCoords = true;
  }

  if (confirmedByCoords) return true;

  // Title token overlap guard (prevents unrelated redirect/album matches)
  const reqTokens = normalizeTokens(requestedName);
  const matchTokens = new Set(normalizeTokens(matchedTitle));
  if (reqTokens.length === 0) return normMatched.includes(normRequested);

  const overlap = reqTokens.filter((t) => matchTokens.has(t)).length;
  return overlap >= 1;
}

export interface VerifiedPlacePhoto {
  imageUrl: string;
  imageAttribution: string;
}

function cleanQueryTitle(raw: string): string {
  return raw
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/\s*[—–-]\s*.*$/, "")
    .trim();
}

async function queryWikipediaExact(
  lang: "pt" | "es" | "en",
  title: string
): Promise<{
  matchedTitle: string;
  photoUrl: string;
  coords: { lat: number; lon: number } | null;
} | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
    url.searchParams.set("action", "query");
    url.searchParams.set("titles", title);
    url.searchParams.set("redirects", "1");
    url.searchParams.set("prop", "pageimages|coordinates");
    url.searchParams.set("pithumbsize", "800");
    url.searchParams.set("format", "json");

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            missing?: unknown;
            title?: string;
            thumbnail?: { source?: string };
            coordinates?: Array<{ lat: number; lon: number }>;
          }
        >;
      };
    };

    const page = Object.values(json.query?.pages ?? {})[0];
    if (!page || page.missing !== undefined || !page.thumbnail?.source) {
      return null;
    }

    return {
      matchedTitle: page.title?.trim() || title,
      photoUrl: page.thumbnail.source,
      coords: page.coordinates?.[0] ?? null,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetches a verified landmark/destination photo from Wikipedia/Wikimedia Commons.
 * Returns null rather than an uncertain or unrelated image.
 */
export async function fetchVerifiedPlacePhoto(params: {
  name: string;
  wikipediaTitle?: string | null;
  cityName?: string;
  isCityQuery?: boolean;
  latitude?: number;
  longitude?: number;
  isMock?: boolean;
}): Promise<VerifiedPlacePhoto | null> {
  if (params.isMock) return null;

  const candidates = Array.from(
    new Set(
      [params.wikipediaTitle?.trim(), cleanQueryTitle(params.name), params.name.trim()]
        .filter((s): s is string => Boolean(s && s.length >= 2))
    )
  );

  const expectedCoords =
    typeof params.latitude === "number" &&
    typeof params.longitude === "number" &&
    !(params.latitude === 0 && params.longitude === 0)
      ? { lat: params.latitude, lng: params.longitude }
      : null;

  for (const query of candidates) {
    for (const lang of ["pt", "es", "en"] as const) {
      const hit = await queryWikipediaExact(lang, query);
      if (!hit) continue;

      const valid = isReliableWikimediaPhoto({
        requestedName: query,
        matchedTitle: hit.matchedTitle,
        cityName: params.cityName,
        isCityQuery: params.isCityQuery,
        photoUrl: hit.photoUrl,
        articleCoords: hit.coords,
        expectedCoords,
      });

      if (valid) {
        return {
          imageUrl: hit.photoUrl,
          imageAttribution: `Wikimedia Commons · ${hit.matchedTitle}`,
        };
      }
    }
  }

  return null;
}

async function queryWikipediaExactBatch(
  lang: "pt" | "es" | "en",
  titles: string[]
): Promise<
  Map<
    string,
    {
      matchedTitle: string;
      photoUrl: string;
      coords: { lat: number; lon: number } | null;
    }
  >
> {
  const results = new Map<
    string,
    {
      matchedTitle: string;
      photoUrl: string;
      coords: { lat: number; lon: number } | null;
    }
  >();
  if (titles.length === 0) return results;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS + 1500);

  try {
    const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
    url.searchParams.set("action", "query");
    url.searchParams.set("titles", titles.join("|"));
    url.searchParams.set("redirects", "1");
    url.searchParams.set("prop", "pageimages|coordinates");
    url.searchParams.set("pithumbsize", "800");
    url.searchParams.set("format", "json");

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
    if (!res.ok) return results;

    const json = (await res.json()) as {
      query?: {
        normalized?: Array<{ from: string; to: string }>;
        redirects?: Array<{ from: string; to: string }>;
        pages?: Record<
          string,
          {
            missing?: unknown;
            title?: string;
            thumbnail?: { source?: string };
            coordinates?: Array<{ lat: number; lon: number }>;
          }
        >;
      };
    };

    const normalizedMap = new Map<string, string>();
    for (const n of json.query?.normalized ?? []) {
      normalizedMap.set(n.from, n.to);
    }
    const redirectMap = new Map<string, string>();
    for (const r of json.query?.redirects ?? []) {
      redirectMap.set(r.from, r.to);
    }

    const pagesByTitle = new Map<
      string,
      {
        matchedTitle: string;
        photoUrl: string;
        coords: { lat: number; lon: number } | null;
      }
    >();
    for (const page of Object.values(json.query?.pages ?? {})) {
      if (!page || page.missing !== undefined || !page.thumbnail?.source || !page.title) {
        continue;
      }
      pagesByTitle.set(page.title, {
        matchedTitle: page.title.trim(),
        photoUrl: page.thumbnail.source,
        coords: page.coordinates?.[0] ?? null,
      });
    }

    for (const orig of titles) {
      let resolved = normalizedMap.get(orig) ?? orig;
      resolved = redirectMap.get(resolved) ?? resolved;
      const hit = pagesByTitle.get(resolved);
      if (hit) {
        results.set(orig, hit);
      }
    }
    return results;
  } catch {
    return results;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Enriches generated itinerary attractions with verified Wikimedia landmark photos.
 * Uses batched MediaWiki title queries (chunks of 12 per language) to stay fast and rate-limit-safe.
 */
export async function enrichItineraryWithVerifiedPhotos(
  days: GeneratedItineraryDayDraft[],
  options: { destination: string; isMock?: boolean }
): Promise<GeneratedItineraryDayDraft[]> {
  if (options.isMock) return days;

  const cloned: GeneratedItineraryDayDraft[] = days.map((d) => ({
    ...d,
    attractions: d.attractions.map((a) => ({ ...a })),
  }));

  const pending = cloned
    .flatMap((d) => d.attractions)
    .filter((a) => !a.imageUrl);

  if (pending.length === 0) return cloned;

  const candidatesFor = (attr: (typeof pending)[number]): string[] =>
    Array.from(
      new Set(
        [attr.wikipediaTitle?.trim(), cleanQueryTitle(attr.name), attr.name.trim()].filter(
          (s): s is string => Boolean(s && s.length >= 2)
        )
      )
    );

  const BATCH_SIZE = 12;

  for (const lang of ["pt", "es", "en"] as const) {
    const unresolved = pending.filter((a) => !a.imageUrl);
    if (unresolved.length === 0) break;

    const uniqueTitles = Array.from(
      new Set(unresolved.flatMap((a) => candidatesFor(a)))
    );

    const langHits = new Map<
      string,
      {
        matchedTitle: string;
        photoUrl: string;
        coords: { lat: number; lon: number } | null;
      }
    >();

    for (let i = 0; i < uniqueTitles.length; i += BATCH_SIZE) {
      const batch = uniqueTitles.slice(i, i + BATCH_SIZE);
      const batchHits = await queryWikipediaExactBatch(lang, batch);
      for (const [k, v] of batchHits.entries()) {
        langHits.set(k, v);
      }
    }

    for (const attr of unresolved) {
      const expectedCoords =
        typeof attr.latitude === "number" &&
        typeof attr.longitude === "number" &&
        !(attr.latitude === 0 && attr.longitude === 0)
          ? { lat: attr.latitude, lng: attr.longitude }
          : null;

      for (const candidate of candidatesFor(attr)) {
        const hit = langHits.get(candidate);
        if (!hit) continue;

        const valid = isReliableWikimediaPhoto({
          requestedName: candidate,
          matchedTitle: hit.matchedTitle,
          cityName: options.destination,
          photoUrl: hit.photoUrl,
          articleCoords: hit.coords,
          expectedCoords,
        });

        if (valid) {
          attr.imageUrl = hit.photoUrl;
          attr.imageAttribution = `Wikimedia Commons · ${hit.matchedTitle}`;
          break;
        }
      }
    }
  }

  return cloned;
}
