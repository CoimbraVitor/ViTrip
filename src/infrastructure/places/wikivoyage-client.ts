import type { AlertSource } from "@/domain/ai";
import { splitCompositeDestinations } from "@/domain/travel-pulse";

const USER_AGENT = "ViTrip/1.0 (https://github.com/vitrip; travel-curation)";
const FETCH_TIMEOUT_MS = 3500;
const MAX_SEE_GUIDE_CHARS = 2800;
const MAX_EAT_GUIDE_CHARS = 2400;

const SEE_DO_HEADINGS =
  /^==\s*(Ver|O que ver|See|Fazer|O que fazer|Do|Atrações|Atracoes|Sights)\s*==$/i;
const EAT_DRINK_HEADINGS =
  /^==\s*(Comer|Onde comer|Eat|Beber|Drink|Gastronomia|Restaurantes)\s*==$/i;

export interface ExtractedWikivoyageSections {
  seeGuide: string;
  eatGuide: string;
  combined: string;
}

/**
 * Extracts `See / Ver` and `Eat / Comer` sections with SEPARATE character budgets
 * so long `See` lists never truncate or starve the dedicated `Eat` restaurant guide.
 */
export function extractSplitTravelSections(
  plainExtract: string,
  options: {
    seeMaxChars?: number;
    eatMaxChars?: number;
  } = {}
): ExtractedWikivoyageSections {
  const seeBudget = options.seeMaxChars ?? MAX_SEE_GUIDE_CHARS;
  const eatBudget = options.eatMaxChars ?? MAX_EAT_GUIDE_CHARS;

  const lines = plainExtract.split("\n");
  const seeChunks: string[] = [];
  const eatChunks: string[] = [];

  const firstBreak = plainExtract.indexOf("\n==");
  const intro = (
    firstBreak > 0 ? plainExtract.slice(0, firstBreak) : plainExtract
  )
    .trim()
    .slice(0, 320);
  if (intro) {
    seeChunks.push(intro);
  }

  let bucket: "see" | "eat" | null = null;
  let seeLen = intro.length;
  let eatLen = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^==[^=]/.test(trimmed)) {
      if (SEE_DO_HEADINGS.test(trimmed)) {
        bucket = "see";
        const heading = trimmed.replace(/=/g, "").trim();
        if (seeLen < seeBudget) {
          seeChunks.push(`\n[${heading}]`);
          seeLen += heading.length + 4;
        }
      } else if (EAT_DRINK_HEADINGS.test(trimmed)) {
        bucket = "eat";
        const heading = trimmed.replace(/=/g, "").trim();
        if (eatLen < eatBudget) {
          eatChunks.push(`\n[${heading}]`);
          eatLen += heading.length + 4;
        }
      } else {
        bucket = null;
      }
      continue;
    }

    if (!trimmed) continue;

    if (bucket === "see" && seeLen < seeBudget) {
      seeChunks.push(trimmed);
      seeLen += trimmed.length + 1;
    } else if (bucket === "eat" && eatLen < eatBudget) {
      eatChunks.push(trimmed);
      eatLen += trimmed.length + 1;
    }
  }

  const seeGuide = seeChunks.join("\n").slice(0, seeBudget).trim();
  const eatGuide = eatChunks.join("\n").slice(0, eatBudget).trim();
  const combined = [seeGuide, eatGuide].filter(Boolean).join("\n\n").trim();

  return { seeGuide, eatGuide, combined };
}

async function fetchSingleCityGuide(
  city: string,
  lang: "pt" | "en",
  seeBudget: number,
  eatBudget: number,
  fetchImpl: typeof fetch = fetch
): Promise<{
  seeGuide: string;
  eatGuide: string;
  excerpt: string;
  source: AlertSource;
} | null> {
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

    const res = await fetchImpl(url.toString(), {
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

    const sections = extractSplitTravelSections(page.extract, {
      seeMaxChars: seeBudget,
      eatMaxChars: eatBudget,
    });
    if (sections.combined.length < 180) return null;

    const pageTitle = page.title?.trim() || city;
    const fullUrl =
      page.fullurl ||
      `https://${lang}.wikivoyage.org/wiki/${encodeURIComponent(pageTitle.replace(/ /g, "_"))}`;

    const seeGuide = sections.seeGuide
      ? `### Guia Wikivoyage · Ver e Fazer (${pageTitle}):\n${sections.seeGuide}`
      : "";
    const eatGuide = sections.eatGuide
      ? `### Guia Wikivoyage · Comer e Beber (${pageTitle}):\n${sections.eatGuide}`
      : "";

    return {
      seeGuide,
      eatGuide,
      excerpt: [seeGuide, eatGuide].filter(Boolean).join("\n\n"),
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
  seeGuide: string | null;
  eatGuide: string | null;
  sources: AlertSource[];
}

/**
 * Fetches concise human-curated travel guide excerpts (See/Do and dedicated Eat/Drink)
 * from Wikivoyage for one or multiple cities. Keyless, free, and fail-safe.
 */
export async function fetchWikivoyageCityGuides(
  destination: string,
  options: { isMock?: boolean; fetchImpl?: typeof fetch } = {}
): Promise<WikivoyageGuideBundle> {
  if (options.isMock) {
    return { excerpt: null, seeGuide: null, eatGuide: null, sources: [] };
  }

  const cities = splitCompositeDestinations(destination).slice(0, 3);
  if (cities.length === 0) {
    return { excerpt: null, seeGuide: null, eatGuide: null, sources: [] };
  }

  const perCitySeeBudget = Math.floor(MAX_SEE_GUIDE_CHARS / cities.length);
  const perCityEatBudget = Math.floor(MAX_EAT_GUIDE_CHARS / cities.length);
  const fetchImpl = options.fetchImpl ?? fetch;

  const results = await Promise.all(
    cities.map(async (city) => {
      const pt = await fetchSingleCityGuide(
        city,
        "pt",
        perCitySeeBudget,
        perCityEatBudget,
        fetchImpl
      );
      // If Portuguese guide exists but has no Eat section, supplement Eat from English Wikivoyage
      if (pt && pt.eatGuide.length >= 120) return pt;
      const en = await fetchSingleCityGuide(
        city,
        "en",
        perCitySeeBudget,
        perCityEatBudget,
        fetchImpl
      );
      if (pt && en) {
        return {
          seeGuide: pt.seeGuide || en.seeGuide,
          eatGuide: pt.eatGuide || en.eatGuide,
          excerpt: [pt.seeGuide || en.seeGuide, pt.eatGuide || en.eatGuide]
            .filter(Boolean)
            .join("\n\n"),
          source: pt.source,
        };
      }
      return pt ?? en;
    })
  );

  const valid = results.filter(
    (
      r
    ): r is {
      seeGuide: string;
      eatGuide: string;
      excerpt: string;
      source: AlertSource;
    } => r !== null
  );
  if (valid.length === 0) {
    return { excerpt: null, seeGuide: null, eatGuide: null, sources: [] };
  }

  const seeJoined = valid
    .map((v) => v.seeGuide)
    .filter(Boolean)
    .join("\n\n")
    .slice(0, MAX_SEE_GUIDE_CHARS + 200);
  const eatJoined = valid
    .map((v) => v.eatGuide)
    .filter(Boolean)
    .join("\n\n")
    .slice(0, MAX_EAT_GUIDE_CHARS + 200);

  return {
    seeGuide: seeJoined || null,
    eatGuide: eatJoined || null,
    excerpt: [seeJoined, eatJoined].filter(Boolean).join("\n\n") || null,
    sources: valid.map((v) => v.source),
  };
}
