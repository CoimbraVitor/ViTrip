import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AlertSource,
  ClassicLandmarkRef,
  DestinationGuideCacheRecord,
  DestinationGuidesCachePort,
} from "@/domain/ai";

function isMissingTableError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  const msg = (error.message ?? "").toLowerCase();
  return (
    msg.includes("destination_guides_cache") &&
    (msg.includes("does not exist") ||
      msg.includes("schema cache") ||
      msg.includes("could not find the table"))
  );
}

interface CacheRow {
  destination_key: string;
  city: string;
  country: string;
  classics: unknown;
  eat_guide: string | null;
  see_guide: string | null;
  sources: unknown;
  fetched_at: string;
  expires_at: string;
}

const memoryFallbackCache = new Map<string, DestinationGuideCacheRecord>();

export function clearInMemoryDestinationGuidesCache(): void {
  memoryFallbackCache.clear();
}

export function buildDestinationCacheKey(city: string, country?: string): string {
  const clean = [city, country]
    .map((s) =>
      (s ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s]/g, " ")
        .replace(/\s+/g, "-")
        .trim()
    )
    .filter(Boolean)
    .join("__");
  return clean.slice(0, 120) || "unknown";
}

function parseClassics(raw: unknown): ClassicLandmarkRef[] {
  if (!Array.isArray(raw)) return [];
  const list: ClassicLandmarkRef[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const name = typeof rec.name === "string" ? rec.name.trim() : "";
    if (!name) continue;
    list.push({
      name,
      aliases: Array.isArray(rec.aliases)
        ? rec.aliases.filter((a): a is string => typeof a === "string")
        : undefined,
      city: typeof rec.city === "string" ? rec.city : undefined,
      wikidataId:
        typeof rec.wikidataId === "string" ? rec.wikidataId : undefined,
      sitelinks:
        typeof rec.sitelinks === "number" && Number.isFinite(rec.sitelinks)
          ? rec.sitelinks
          : 0,
      description:
        typeof rec.description === "string" ? rec.description : "",
      latitude:
        typeof rec.latitude === "number" && Number.isFinite(rec.latitude)
          ? rec.latitude
          : null,
      longitude:
        typeof rec.longitude === "number" && Number.isFinite(rec.longitude)
          ? rec.longitude
          : null,
      wikipediaTitle:
        typeof rec.wikipediaTitle === "string" ? rec.wikipediaTitle : null,
      url: typeof rec.url === "string" ? rec.url : undefined,
    });
  }
  return list;
}

function parseSources(raw: unknown): AlertSource[] {
  if (!Array.isArray(raw)) return [];
  const list: AlertSource[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const title = typeof rec.title === "string" ? rec.title.trim() : "";
    const url = typeof rec.url === "string" ? rec.url.trim() : "";
    if (title && /^https?:\/\//i.test(url)) {
      list.push({ title, url });
    }
  }
  return list;
}

function isExpired(expiresAt: string): boolean {
  const ms = Date.parse(expiresAt);
  if (Number.isNaN(ms)) return true;
  return ms <= Date.now();
}

export class InMemoryDestinationGuidesCache
  implements DestinationGuidesCachePort
{
  async get(
    destinationKey: string
  ): Promise<DestinationGuideCacheRecord | null> {
    const entry = memoryFallbackCache.get(destinationKey);
    if (!entry) return null;
    if (isExpired(entry.expiresAt)) {
      memoryFallbackCache.delete(destinationKey);
      return null;
    }
    return entry;
  }

  async upsert(record: DestinationGuideCacheRecord): Promise<void> {
    memoryFallbackCache.set(record.destinationKey, record);
  }
}

export class SupabaseDestinationGuidesCacheRepository
  implements DestinationGuidesCachePort
{
  private tableMissing = false;

  constructor(private readonly supabase: SupabaseClient) {}

  async get(
    destinationKey: string
  ): Promise<DestinationGuideCacheRecord | null> {
    const mem = memoryFallbackCache.get(destinationKey);
    if (mem && !isExpired(mem.expiresAt)) {
      return mem;
    }
    if (this.tableMissing) return null;

    const { data, error } = await this.supabase
      .from("destination_guides_cache")
      .select("*")
      .eq("destination_key", destinationKey)
      .maybeSingle();

    if (error) {
      if (isMissingTableError(error)) {
        this.tableMissing = true;
        return null;
      }
      return null;
    }

    if (!data) return null;
    const row = data as CacheRow;
    if (isExpired(row.expires_at)) return null;

    const record: DestinationGuideCacheRecord = {
      destinationKey: row.destination_key,
      city: row.city,
      country: row.country,
      classics: parseClassics(row.classics),
      eatGuide: row.eat_guide,
      seeGuide: row.see_guide,
      sources: parseSources(row.sources),
      fetchedAt: row.fetched_at,
      expiresAt: row.expires_at,
    };
    memoryFallbackCache.set(destinationKey, record);
    return record;
  }

  async upsert(record: DestinationGuideCacheRecord): Promise<void> {
    memoryFallbackCache.set(record.destinationKey, record);
    if (this.tableMissing) return;

    const { error } = await this.supabase
      .from("destination_guides_cache")
      .upsert(
        {
          destination_key: record.destinationKey,
          city: record.city,
          country: record.country,
          classics: record.classics,
          eat_guide: record.eatGuide,
          see_guide: record.seeGuide,
          sources: record.sources,
          fetched_at: record.fetchedAt,
          expires_at: record.expiresAt,
        },
        { onConflict: "destination_key" }
      );

    if (error && isMissingTableError(error)) {
      this.tableMissing = true;
    }
  }
}
