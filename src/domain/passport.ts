import { COUNTRIES_PT, resolvePortugueseCountryName } from "./countries";
import { inferHotelCity, type HotelOption, type TripStatus } from "./trip";

export const TOTAL_WORLD_COUNTRIES = 195;
export const TOTAL_WORLD_CONTINENTS = 7;

export type ContinentId = "SA" | "NA" | "EU" | "AS" | "AF" | "OC" | "AN";

export const CONTINENT_LABELS_PT: Record<ContinentId, string> = {
  SA: "América do Sul",
  NA: "América do Norte e Central",
  EU: "Europa",
  AS: "Ásia",
  AF: "África",
  OC: "Oceania",
  AN: "Antártida",
};

export interface VisitedPlace {
  id: string;
  userId: string;
  countryCode: string;
  countryName: string;
  city: string;
  visitedMonth: number | null;
  visitedYear: number | null;
  tripId: string | null;
  createdAt: string;
}

export interface CreateVisitedPlaceInput {
  countryCode: string;
  countryName: string;
  city: string;
  visitedMonth: number | null;
  visitedYear: number | null;
  tripId?: string | null;
}

export interface UpdateVisitedPlaceInput {
  city: string;
  visitedMonth: number | null;
  visitedYear: number | null;
}

export interface PassportRepository {
  listByUser(userId: string): Promise<VisitedPlace[]>;
  create(userId: string, input: CreateVisitedPlaceInput): Promise<VisitedPlace>;
  createMany(
    userId: string,
    inputs: CreateVisitedPlaceInput[]
  ): Promise<VisitedPlace[]>;
  update(
    userId: string,
    placeId: string,
    input: UpdateVisitedPlaceInput
  ): Promise<VisitedPlace>;
  remove(userId: string, placeId: string): Promise<void>;
}

export interface TripForPassport {
  id: string;
  title: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
  hotelOptions?: Pick<HotelOption, "city" | "address">[];
}

export interface PassportEntry {
  key: string;
  countryCode: string;
  countryName: string;
  city: string;
  visitedMonth: number | null;
  visitedYear: number | null;
  tripId: string | null;
  visitedPlaceId: string | null;
}

export interface PassportCountryGroup {
  countryCode: string;
  countryName: string;
  entries: PassportEntry[];
  cities: string[];
  latestVisitedYear: number | null;
  latestVisitedMonth: number | null;
  latestDateLabel: string;
}

export interface PassportLatestTrip {
  countryCode: string;
  countryName: string;
  cities: string[];
  citiesCount: number;
  visitedMonth: number | null;
  visitedYear: number | null;
  tripId: string | null;
}

export interface PassportMetrics {
  countriesCount: number;
  citiesCount: number;
  worldPercent: number;
  worldPercentLabel: string;
  continentsCount: number;
  totalCountriesReference: number;
  totalContinentsReference: number;
}

export interface PassportSummary {
  entries: PassportEntry[];
  visitedCountryCodes: string[];
  visitedNumericIds: string[];
  metrics: PassportMetrics;
  latestTrip: PassportLatestTrip | null;
}

const MONTH_ABBR_PT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
] as const;

export const MONTHS_PT = [
  { value: 1, label: "Janeiro" },
  { value: 2, label: "Fevereiro" },
  { value: 3, label: "Março" },
  { value: 4, label: "Abril" },
  { value: 5, label: "Maio" },
  { value: 6, label: "Junho" },
  { value: 7, label: "Julho" },
  { value: 8, label: "Agosto" },
  { value: 9, label: "Setembro" },
  { value: 10, label: "Outubro" },
  { value: 11, label: "Novembro" },
  { value: 12, label: "Dezembro" },
] as const;

/**
 * ISO 3166-1 alpha-2 to 7-continent classification.
 */
const COUNTRY_TO_CONTINENT: Record<string, ContinentId> = {
  // South America
  AR: "SA",
  BO: "SA",
  BR: "SA",
  CL: "SA",
  CO: "SA",
  EC: "SA",
  GY: "SA",
  PE: "SA",
  PY: "SA",
  SR: "SA",
  UY: "SA",
  VE: "SA",
  // North & Central America + Caribbean
  AG: "NA",
  AW: "NA",
  BB: "NA",
  BS: "NA",
  BZ: "NA",
  CA: "NA",
  CR: "NA",
  CU: "NA",
  CW: "NA",
  DM: "NA",
  DO: "NA",
  GD: "NA",
  GT: "NA",
  HN: "NA",
  HT: "NA",
  JM: "NA",
  KN: "NA",
  LC: "NA",
  MX: "NA",
  NI: "NA",
  PA: "NA",
  PR: "NA",
  SV: "NA",
  TT: "NA",
  US: "NA",
  VC: "NA",
  // Europe
  AD: "EU",
  AL: "EU",
  AT: "EU",
  BA: "EU",
  BE: "EU",
  BG: "EU",
  BY: "EU",
  CH: "EU",
  CY: "EU",
  CZ: "EU",
  DE: "EU",
  DK: "EU",
  EE: "EU",
  ES: "EU",
  FI: "EU",
  FR: "EU",
  GB: "EU",
  GR: "EU",
  HR: "EU",
  HU: "EU",
  IE: "EU",
  IS: "EU",
  IT: "EU",
  LI: "EU",
  LT: "EU",
  LU: "EU",
  LV: "EU",
  MC: "EU",
  MD: "EU",
  ME: "EU",
  MK: "EU",
  MT: "EU",
  NL: "EU",
  NO: "EU",
  PL: "EU",
  PT: "EU",
  RO: "EU",
  RS: "EU",
  RU: "EU",
  SE: "EU",
  SI: "EU",
  SK: "EU",
  SM: "EU",
  UA: "EU",
  VA: "EU",
  // Asia
  AE: "AS",
  AF: "AS",
  AM: "AS",
  AZ: "AS",
  BD: "AS",
  BH: "AS",
  BN: "AS",
  BT: "AS",
  CN: "AS",
  GE: "AS",
  HK: "AS",
  ID: "AS",
  IL: "AS",
  IN: "AS",
  IQ: "AS",
  IR: "AS",
  JO: "AS",
  JP: "AS",
  KG: "AS",
  KH: "AS",
  KP: "AS",
  KR: "AS",
  KW: "AS",
  KZ: "AS",
  LA: "AS",
  LB: "AS",
  LK: "AS",
  MM: "AS",
  MN: "AS",
  MV: "AS",
  MY: "AS",
  NP: "AS",
  OM: "AS",
  PH: "AS",
  PK: "AS",
  QA: "AS",
  SA: "AS",
  SG: "AS",
  SY: "AS",
  TH: "AS",
  TJ: "AS",
  TL: "AS",
  TM: "AS",
  TR: "AS",
  TW: "AS",
  UZ: "AS",
  VN: "AS",
  YE: "AS",
  // Africa
  AO: "AF",
  BF: "AF",
  BI: "AF",
  BJ: "AF",
  BW: "AF",
  CD: "AF",
  CF: "AF",
  CG: "AF",
  CI: "AF",
  CM: "AF",
  CV: "AF",
  DJ: "AF",
  DZ: "AF",
  EG: "AF",
  ER: "AF",
  ET: "AF",
  GA: "AF",
  GH: "AF",
  GM: "AF",
  GN: "AF",
  GQ: "AF",
  GW: "AF",
  KE: "AF",
  KM: "AF",
  LR: "AF",
  LS: "AF",
  LY: "AF",
  MA: "AF",
  MG: "AF",
  ML: "AF",
  MR: "AF",
  MU: "AF",
  MW: "AF",
  MZ: "AF",
  NA: "AF",
  NE: "AF",
  NG: "AF",
  RW: "AF",
  SC: "AF",
  SD: "AF",
  SL: "AF",
  SN: "AF",
  SO: "AF",
  SS: "AF",
  ST: "AF",
  SZ: "AF",
  TD: "AF",
  TG: "AF",
  TN: "AF",
  TZ: "AF",
  UG: "AF",
  ZA: "AF",
  ZM: "AF",
  ZW: "AF",
  // Oceania
  AU: "OC",
  FJ: "OC",
  FM: "OC",
  KI: "OC",
  NR: "OC",
  NZ: "OC",
  PG: "OC",
  PW: "OC",
  TO: "OC",
  TV: "OC",
  VU: "OC",
  WS: "OC",
  // Antarctica
  AQ: "AN",
};

/**
 * ISO 3166-1 alpha-2 <-> ISO 3166-1 numeric (3-digit zero-padded string)
 * Matches feature IDs in world-atlas/countries-110m.json.
 */
const ISO2_TO_NUMERIC: Record<string, string> = {
  AF: "004",
  AL: "008",
  AQ: "010",
  DZ: "012",
  AD: "020",
  AO: "024",
  AG: "028",
  AZ: "031",
  AR: "032",
  AU: "036",
  AT: "040",
  BS: "044",
  BH: "048",
  BD: "050",
  AM: "051",
  BB: "052",
  BE: "056",
  BT: "064",
  BO: "068",
  BA: "070",
  BW: "072",
  BR: "076",
  BZ: "084",
  BN: "096",
  BG: "100",
  MM: "104",
  BI: "108",
  BY: "112",
  KH: "116",
  CM: "120",
  CA: "124",
  CV: "132",
  CF: "140",
  LK: "144",
  TD: "148",
  CL: "152",
  CN: "156",
  TW: "158",
  CO: "170",
  KM: "174",
  CG: "178",
  CD: "180",
  CR: "188",
  HR: "191",
  CU: "192",
  CY: "196",
  CZ: "203",
  BJ: "204",
  DK: "208",
  DM: "212",
  DO: "214",
  EC: "218",
  SV: "222",
  GQ: "226",
  ET: "231",
  ER: "232",
  EE: "233",
  FJ: "242",
  FI: "246",
  FR: "250",
  DJ: "262",
  GA: "266",
  GE: "268",
  GM: "270",
  DE: "276",
  GH: "288",
  KI: "296",
  GR: "300",
  GD: "308",
  GT: "320",
  GN: "324",
  GY: "328",
  HT: "332",
  VA: "336",
  HN: "340",
  HK: "344",
  HU: "348",
  IS: "352",
  IN: "356",
  ID: "360",
  IR: "364",
  IQ: "368",
  IE: "372",
  IL: "376",
  IT: "380",
  CI: "384",
  JM: "388",
  JP: "392",
  KZ: "398",
  JO: "400",
  KE: "404",
  KP: "408",
  KR: "410",
  KW: "414",
  KG: "417",
  LA: "418",
  LB: "422",
  LS: "426",
  LV: "428",
  LR: "430",
  LY: "434",
  LI: "438",
  LT: "440",
  LU: "442",
  MG: "450",
  MW: "454",
  MY: "458",
  MV: "462",
  ML: "466",
  MT: "470",
  MR: "478",
  MU: "480",
  MX: "484",
  MC: "492",
  MN: "496",
  MD: "498",
  ME: "499",
  MA: "504",
  MZ: "508",
  OM: "512",
  NA: "516",
  NR: "520",
  NP: "524",
  NL: "528",
  CW: "531",
  AW: "533",
  VU: "548",
  NZ: "554",
  NI: "558",
  NE: "562",
  NG: "566",
  NO: "578",
  FM: "583",
  PW: "585",
  PK: "586",
  PA: "591",
  PG: "598",
  PY: "600",
  PE: "604",
  PH: "608",
  PL: "616",
  PT: "620",
  GW: "624",
  TL: "626",
  PR: "630",
  QA: "634",
  RO: "642",
  RU: "643",
  RW: "646",
  KN: "659",
  LC: "662",
  VC: "670",
  SM: "674",
  ST: "678",
  SA: "682",
  SN: "686",
  RS: "688",
  SC: "690",
  SL: "694",
  SG: "702",
  SK: "703",
  VN: "704",
  SI: "705",
  SO: "706",
  ZA: "710",
  ZW: "716",
  ES: "724",
  SS: "728",
  SD: "729",
  SR: "740",
  SZ: "748",
  SE: "752",
  CH: "756",
  SY: "760",
  TJ: "762",
  TH: "764",
  TG: "768",
  TO: "776",
  TT: "780",
  AE: "784",
  TN: "788",
  TR: "792",
  TM: "795",
  TV: "798",
  UG: "800",
  UA: "804",
  MK: "807",
  EG: "818",
  GB: "826",
  TZ: "834",
  US: "840",
  BF: "854",
  UY: "858",
  UZ: "860",
  VE: "862",
  WS: "882",
  YE: "887",
  ZM: "894",
};

const NUMERIC_TO_ISO2: Record<string, string> = Object.fromEntries(
  Object.entries(ISO2_TO_NUMERIC).map(([iso2, num]) => [num, iso2])
);

function foldText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalizes a city name for deterministic deduplication across manual entries and ViTrip trips.
 */
export function normalizeCity(city: string): string {
  return foldText(city)
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function getContinentForCountryCode(code: string): ContinentId | null {
  return COUNTRY_TO_CONTINENT[code.trim().toUpperCase()] ?? null;
}

export function iso2ToIsoNumeric(code: string): string | null {
  return ISO2_TO_NUMERIC[code.trim().toUpperCase()] ?? null;
}

export function isoNumericToIso2(numeric: string | number): string | null {
  const normalized = String(numeric).trim().padStart(3, "0");
  return NUMERIC_TO_ISO2[normalized] ?? null;
}

/**
 * Resolves a country name or ISO-2 code into canonical `{ code, name }`.
 */
export function resolveCountryFromNameOrCode(
  rawCountry: string | null | undefined,
  rawCode?: string | null
): { code: string; name: string } | null {
  const codeCandidate = (rawCode ?? "").trim().toUpperCase();
  if (codeCandidate.length === 2) {
    if (codeCandidate === "AQ") {
      return { code: "AQ", name: "Antártida" };
    }
    const byCode = COUNTRIES_PT.find((c) => c.code === codeCandidate);
    if (byCode) {
      return { code: byCode.code, name: byCode.name };
    }
  }

  const trimmedCountry = (rawCountry ?? "").trim();
  if (!trimmedCountry) return null;

  const folded = foldText(trimmedCountry);
  if (folded === "antartida" || folded === "antarctica") {
    return { code: "AQ", name: "Antártida" };
  }

  for (const country of COUNTRIES_PT) {
    if (
      foldText(country.name) === folded ||
      country.code.toLowerCase() === folded ||
      (country.aliases ?? []).some((alias) => foldText(alias) === folded)
    ) {
      return { code: country.code, name: country.name };
    }
  }

  const translated = resolvePortugueseCountryName(trimmedCountry);
  const foldedTranslated = foldText(translated);
  for (const country of COUNTRIES_PT) {
    if (foldText(country.name) === foldedTranslated) {
      return { code: country.code, name: country.name };
    }
  }

  return null;
}

/**
 * Splits a trip destination string (e.g. "Montevidéu & Punta del Este", "Lisboa, Sintra e Cascais")
 * into clean individual city names.
 */
export function extractCitiesFromTrip(
  trip: Pick<TripForPassport, "destination" | "hotelOptions">
): string[] {
  const rawParts = trip.destination
    .split(/\s*(?:&|\/|,|\+|•|\||\s-\s|\se\s)\s*/i)
    .map((part) => part.trim())
    .filter((part) => part.length >= 2);

  const seen = new Set<string>();
  const cities: string[] = [];

  for (const part of rawParts) {
    const key = normalizeCity(part);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    cities.push(part);
  }

  // Enrich with hotel cities if destination string had no valid segments
  if (cities.length === 0 && trip.hotelOptions) {
    for (const hotel of trip.hotelOptions) {
      const inferred = inferHotelCity(hotel);
      const key = normalizeCity(inferred);
      if (inferred && key && !seen.has(key)) {
        seen.add(key);
        cities.push(inferred);
      }
    }
  }

  return cities;
}

/**
 * A ViTrip trip counts toward the Passport if it is explicitly marked completed
 * or its end date is strictly before today.
 */
export function isTripVisited(
  trip: Pick<TripForPassport, "status" | "endDate">,
  referenceDate: Date = new Date()
): boolean {
  if (trip.status === "completed") return true;
  if (!trip.endDate) return false;

  const endMs = Date.parse(`${trip.endDate}T23:59:59Z`);
  if (Number.isNaN(endMs)) return false;

  const todayStartUtc = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate()
  );
  return endMs < todayStartUtc;
}

function parseIsoYearMonth(isoDate: string): {
  year: number | null;
  month: number | null;
} {
  const match = /^(\d{4})-(\d{2})/.exec(isoDate.trim());
  if (!match) return { year: null, month: null };
  const year = Number(match[1]);
  const month = Number(match[2]);
  return {
    year: year >= 1900 && year <= 2100 ? year : null,
    month: month >= 1 && month <= 12 ? month : null,
  };
}

function compareRecencyDesc(
  a: { visitedYear: number | null; visitedMonth: number | null; city: string },
  b: { visitedYear: number | null; visitedMonth: number | null; city: string }
): number {
  const yearA = a.visitedYear ?? -1;
  const yearB = b.visitedYear ?? -1;
  if (yearA !== yearB) return yearB - yearA;

  const monthA = a.visitedMonth ?? -1;
  const monthB = b.visitedMonth ?? -1;
  if (monthA !== monthB) return monthB - monthA;

  return a.city.localeCompare(b.city, "pt-BR");
}

function isNewerDate(
  candidate: { year: number | null; month: number | null },
  current: { year: number | null; month: number | null }
): boolean {
  const cYear = candidate.year ?? -1;
  const curYear = current.year ?? -1;
  if (cYear !== curYear) return cYear > curYear;
  const cMonth = candidate.month ?? -1;
  const curMonth = current.month ?? -1;
  return cMonth > curMonth;
}

export function formatWorldPercentPt(percent: number): string {
  if (percent <= 0) return "0%";
  const formatted = percent.toLocaleString("pt-BR", {
    minimumFractionDigits: Number.isInteger(percent) ? 0 : 1,
    maximumFractionDigits: 1,
  });
  return `${formatted}%`;
}

export function formatVisitedDatePt(
  month: number | null,
  year: number | null
): string {
  if (month && month >= 1 && month <= 12 && year) {
    return `${MONTH_ABBR_PT[month - 1]} ${year}`;
  }
  if (year) {
    return String(year);
  }
  return "";
}

/**
 * Unifies completed/past ViTrip trips and manually added visited places into a single
 * deduplicated Passport summary, sorted chronologically with metrics and latest-trip data.
 */
export function buildPassportSummary(
  trips: TripForPassport[],
  visitedPlaces: VisitedPlace[],
  referenceDate: Date = new Date()
): PassportSummary {
  const byKey = new Map<string, PassportEntry>();

  const upsert = (candidate: {
    countryCode: string;
    countryName: string;
    city: string;
    visitedMonth: number | null;
    visitedYear: number | null;
    tripId: string | null;
    visitedPlaceId: string | null;
  }) => {
    const code = candidate.countryCode.trim().toUpperCase();
    const normCity = normalizeCity(candidate.city);
    if (!code || !normCity) return;

    const key = `${code}:${normCity}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        key,
        countryCode: code,
        countryName: candidate.countryName,
        city: candidate.city.trim(),
        visitedMonth: candidate.visitedMonth,
        visitedYear: candidate.visitedYear,
        tripId: candidate.tripId,
        visitedPlaceId: candidate.visitedPlaceId,
      });
      return;
    }

    const useCandidateDate = isNewerDate(
      { year: candidate.visitedYear, month: candidate.visitedMonth },
      { year: existing.visitedYear, month: existing.visitedMonth }
    );

    byKey.set(key, {
      ...existing,
      visitedYear: useCandidateDate
        ? candidate.visitedYear
        : existing.visitedYear,
      visitedMonth: useCandidateDate
        ? candidate.visitedMonth
        : existing.visitedMonth,
      tripId: existing.tripId ?? candidate.tripId,
      visitedPlaceId: existing.visitedPlaceId ?? candidate.visitedPlaceId,
    });
  };

  // 1. Completed or past trips from ViTrip
  for (const trip of trips) {
    if (!isTripVisited(trip, referenceDate)) continue;
    const resolved = resolveCountryFromNameOrCode(trip.country);
    if (!resolved) continue;

    const { year, month } = parseIsoYearMonth(trip.endDate || trip.startDate);
    const cities = extractCitiesFromTrip(trip);
    for (const city of cities) {
      upsert({
        countryCode: resolved.code,
        countryName: resolved.name,
        city,
        visitedMonth: month,
        visitedYear: year,
        tripId: trip.id,
        visitedPlaceId: null,
      });
    }
  }

  // 2. Manually registered visited_places
  for (const place of visitedPlaces) {
    const resolved = resolveCountryFromNameOrCode(
      place.countryName,
      place.countryCode
    );
    const code = resolved?.code ?? place.countryCode.trim().toUpperCase();
    const name = resolved?.name ?? place.countryName.trim();
    upsert({
      countryCode: code,
      countryName: name,
      city: place.city,
      visitedMonth: place.visitedMonth,
      visitedYear: place.visitedYear,
      tripId: place.tripId,
      visitedPlaceId: place.id,
    });
  }

  const entries = Array.from(byKey.values()).sort(compareRecencyDesc);

  const visitedCountrySet = new Set<string>();
  const continentSet = new Set<ContinentId>();
  const numericSet = new Set<string>();

  for (const entry of entries) {
    visitedCountrySet.add(entry.countryCode);
    const continent = getContinentForCountryCode(entry.countryCode);
    if (continent) continentSet.add(continent);
    const numeric = iso2ToIsoNumeric(entry.countryCode);
    if (numeric) numericSet.add(numeric);
  }

  const countriesCount = visitedCountrySet.size;
  const citiesCount = entries.length;
  const worldPercent = Math.min(
    100,
    Math.round((countriesCount / TOTAL_WORLD_COUNTRIES) * 1000) / 10
  );

  // Build latestTrip summary from the most recent entry's country (and same trip/period)
  let latestTrip: PassportLatestTrip | null = null;
  if (entries.length > 0) {
    const top = entries[0];
    const relatedEntries = entries.filter((item) => {
      if (top.tripId && item.tripId === top.tripId) return true;
      return (
        item.countryCode === top.countryCode &&
        item.visitedYear === top.visitedYear &&
        item.visitedMonth === top.visitedMonth
      );
    });
    const cities = relatedEntries.map((item) => item.city);
    latestTrip = {
      countryCode: top.countryCode,
      countryName: top.countryName,
      cities,
      citiesCount: cities.length,
      visitedMonth: top.visitedMonth,
      visitedYear: top.visitedYear,
      tripId: top.tripId,
    };
  }

  return {
    entries,
    visitedCountryCodes: Array.from(visitedCountrySet),
    visitedNumericIds: Array.from(numericSet),
    metrics: {
      countriesCount,
      citiesCount,
      worldPercent,
      worldPercentLabel: formatWorldPercentPt(worldPercent),
      continentsCount: continentSet.size,
      totalCountriesReference: TOTAL_WORLD_COUNTRIES,
      totalContinentsReference: TOTAL_WORLD_CONTINENTS,
    },
    latestTrip,
  };
}

/**
 * Groups Passport entries by ISO-2 country code, ordered by the most recently
 * visited country first (and cities within each country by recency descending).
 */
export function groupPassportEntriesByCountry(
  entries: PassportEntry[]
): PassportCountryGroup[] {
  const byCountry = new Map<
    string,
    { countryCode: string; countryName: string; entries: PassportEntry[] }
  >();

  for (const entry of entries) {
    const code = entry.countryCode.trim().toUpperCase();
    if (!code) continue;

    const existing = byCountry.get(code);
    if (existing) {
      existing.entries.push(entry);
    } else {
      byCountry.set(code, {
        countryCode: code,
        countryName: entry.countryName,
        entries: [entry],
      });
    }
  }

  const groups: PassportCountryGroup[] = [];
  for (const group of byCountry.values()) {
    const sortedEntries = [...group.entries].sort(compareRecencyDesc);
    const top = sortedEntries[0];
    const latestVisitedYear = top?.visitedYear ?? null;
    const latestVisitedMonth = top?.visitedMonth ?? null;

    groups.push({
      countryCode: group.countryCode,
      countryName: group.countryName,
      entries: sortedEntries,
      cities: sortedEntries.map((item) => item.city),
      latestVisitedYear,
      latestVisitedMonth,
      latestDateLabel: formatVisitedDatePt(
        latestVisitedMonth,
        latestVisitedYear
      ),
    });
  }

  return groups.sort((a, b) => {
    const yearA = a.latestVisitedYear ?? -1;
    const yearB = b.latestVisitedYear ?? -1;
    if (yearA !== yearB) return yearB - yearA;

    const monthA = a.latestVisitedMonth ?? -1;
    const monthB = b.latestVisitedMonth ?? -1;
    if (monthA !== monthB) return monthB - monthA;

    return a.countryName.localeCompare(b.countryName, "pt-BR");
  });
}
