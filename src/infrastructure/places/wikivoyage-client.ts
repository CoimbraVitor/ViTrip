import type { AlertSource } from "@/domain/ai";
import { splitCompositeDestinations } from "@/domain/travel-pulse";

const USER_AGENT = "ViTrip/1.0 (https://github.com/vitrip; travel-curation)";
const FETCH_TIMEOUT_MS = 3500;
const MAX_TOTAL_EXCERPT_CHARS = 4000;

const TARGET_SECTION_HEADINGS =
  /^==\s*(Ver|O que ver|See|Fazer|O que fazer|Do|Comer|Onde comer|Eat|Beber|Drink)\s*==$/i;

function extractTravelSections(plainExtract: string, maxChars: number): string {
  const lines = plainExtract.split("\n");
  const chunks: string[] = [];
  let capturing = false;
  let currentHeading = "";

  // Always include brief intro paragraph (up to 400 chars)
  const firstBreak = plainExtract.indexOf("\n==");
  const intro = (firstBreak > 0 ? plainExtract.slice(0, firstBreak) : plainExtract)
    .trim()
    .slice(0, 380);
  if (intro) chunks.push(intro);

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^==[^=]/.test(trimmed)) {
      if (TARGET_SECTION_HEADINGS.test(trimmed)) {
        capturing = true;
        currentHeading = trimmed.replace(/=/g, "").trim();
        chunks.push(`\n[${currentHeading}]`);
      } else {
        capturing = false;
      }
      continue;
    }

    if (capturing && trimmed) {
      chunks.push(trimmed);
      if (chunks.join("\n").length >= maxChars) break;
    }
  }

  return chunks.join("\n").slice(0, maxChars).trim();
}

async function fetchSingleCityGuide(
  city: string,
  lang: "pt" | "en",
  maxChars: number
): Promise<{ excerpt: string; source: AlertSource } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const url = new URL(`https://${lang}.wikivoyage.org/w/api.php`);
    url.searchParams.set("action", "query");
    url.searchParams.set("titles", city);
    url.searchParams.set("redirects", "1");
    url.searchParams.set("prop", "extracts|info");
    url.searchParams.set("explaintext", "1");
    url.searchParams.set("inprop", "url");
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
            extract?: string;
            fullurl?: string;
          }
        >;
      };
    };

    const page = Object.values(json.query?.pages ?? {})[0];
    if (!page || page.missing !== undefined || !page.extract?.trim()) {
      return null;
    }

    const excerpt = extractTravelSections(page.extract, maxChars);
    if (excerpt.length < 180) return null;

    const pageTitle = page.title?.trim() || city;
    const fullUrl =
      page.fullurl ||
      `https://${lang}.wikivoyage.org/wiki/${encodeURIComponent(pageTitle.replace(/ /g, "_"))}`;

    return {
      excerpt: `### Guia Wikivoyage (${pageTitle}):\n${excerpt}`,
      source: {
        title: `Wikivoyage · ${pageTitle}`,
        url: fullUrl,
      },
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface WikivoyageGuideBundle {
  excerpt: string | null;
  sources: AlertSource[];
}

/**
 * Fetches concise human-curated travel guide excerpts (See/Do/Eat) from Wikivoyage
 * for one or multiple cities in a destination string. Keyless, free, and fail-safe.
 */
export async function fetchWikivoyageCityGuides(
  destination: string,
  options: { isMock?: boolean } = {}
): Promise<WikivoyageGuideBundle> {
  if (options.isMock) {
    return { excerpt: null, sources: [] };
  }

  const cities = splitCompositeDestinations(destination).slice(0, 3);
  if (cities.length === 0) return { excerpt: null, sources: [] };

  const perCityBudget = Math.floor(MAX_TOTAL_EXCERPT_CHARS / cities.length);
  const results = await Promise.all(
    cities.map(async (city) => {
      const pt = await fetchSingleCityGuide(city, "pt", perCityBudget);
      if (pt) return pt;
      return fetchSingleCityGuide(city, "en", perCityBudget);
    })
  );

  const valid = results.filter(
    (r): r is { excerpt: string; source: AlertSource } => r !== null
  );
  if (valid.length === 0) {
    return { excerpt: null, sources: [] };
  }

  return {
    excerpt: valid.map((v) => v.excerpt).join("\n\n").slice(0, MAX_TOTAL_EXCERPT_CHARS),
    sources: valid.map((v) => v.source),
  };
}
