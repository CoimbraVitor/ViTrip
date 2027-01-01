import { z } from "zod";

export const alertCategorySchema = z
  .enum([
    "seasonal",
    "event",
    "mobility",
    "persona",
    "logistics",
    "clima",
    "seguranca",
    "logistica",
  ])
  .transform((val) => {
    if (val === "clima") return "seasonal" as const;
    if (val === "seguranca") return "event" as const;
    if (val === "logistica") return "logistics" as const;
    return val;
  });

export const alertSeveritySchema = z.enum(["info", "warning", "critical"]);

export const documentTypeSchema = z.enum([
  "itinerary_pdf",
  "quote_pdf",
  "voucher",
  "insurance",
  "other",
]);

export const alertSourceSchema = z.object({
  title: z.string().trim().min(1).max(200),
  url: z.string().trim().max(500).default(""),
});

export const auditAlertDraftSchema = z.object({
  category: alertCategorySchema,
  severity: alertSeveritySchema,
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(5).max(1000),
  recommendation: z.string().trim().max(800).default(""),
  sources: z.array(alertSourceSchema).max(6).default([]),
});

export const auditAlertsResponseSchema = z.object({
  alerts: z.array(auditAlertDraftSchema).min(1).max(12),
});

export const ragQuestionSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, "Digite uma pergunta mais específica (mínimo 3 caracteres)")
    .max(600, "Pergunta muito longa (máximo 600 caracteres)"),
});

export const byokKeySchema = z.object({
  apiKey: z
    .string()
    .trim()
    .min(20, "Chave do Google AI Studio parece curta demais")
    .max(200, "Chave inválida"),
});

export const verificationStatusSchema = z
  .enum(["verified", "unverified_ai"])
  .optional();

export const generatedDiningDraftSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z
    .enum(["fast_food", "cost_benefit", "must_try", "fine_dining"])
    .default("cost_benefit"),
  specialty: z.string().trim().max(240).default(""),
  whyRecommended: z
    .unknown()
    .transform((v) => (typeof v === "string" ? v.trim().slice(0, 260) : "")),
  closedDay: z
    .unknown()
    .transform((v) =>
      typeof v === "string" && v.trim() ? v.trim().slice(0, 100) : null
    ),
  reservationTip: z
    .unknown()
    .transform((v) =>
      typeof v === "string" && v.trim() ? v.trim().slice(0, 180) : null
    ),
  verificationStatus: verificationStatusSchema,
  priceRange: z.string().trim().max(24).default("€€"),
  walkingMinutes: z.coerce.number().int().min(0).max(60).default(5),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  address: z.string().trim().max(240).default(""),
});

export const generatedAttractionDraftSchema = z.object({
  orderIndex: z.coerce.number().int().min(1).max(20),
  name: z.string().trim().min(2).max(140),
  description: z.string().trim().max(1200).default(""),
  bestTimeToVisit: z.string().trim().max(180).default(""),
  curiosities: z.string().trim().max(600).default(""),
  physicalEffortWarning: z.string().trim().max(300).nullable().default(null),
  transportTip: z
    .unknown()
    .transform((v) => (typeof v === "string" ? v.trim().slice(0, 240) : "")),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  address: z.string().trim().max(240).default(""),
  wikipediaTitle: z
    .unknown()
    .transform((v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 140) : null)),
  personaMatch: z
    .unknown()
    .transform((v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 180) : null)),
  imageUrl: z
    .unknown()
    .transform((v) =>
      typeof v === "string" && /^https?:\/\//i.test(v.trim())
        ? v.trim().slice(0, 600)
        : null
    ),
  imageAttribution: z
    .unknown()
    .transform((v) =>
      typeof v === "string" && v.trim() ? v.trim().slice(0, 240) : null
    ),
  verificationStatus: verificationStatusSchema,
  diningOptions: z.array(generatedDiningDraftSchema).max(10).default([]),
});

export const generatedItineraryDayDraftSchema = z.object({
  dayNumber: z.coerce.number().int().min(1).max(30),
  date: z.string().trim().nullable().default(null),
  title: z.string().trim().min(2).max(140),
  summary: z.string().trim().max(400).default(""),
  sources: z.array(alertSourceSchema).max(10).optional().default([]),
  attractions: z.array(generatedAttractionDraftSchema).min(1).max(12),
});

export const tripEditorialSummarySchema = z.object({
  aboutDestination: z
    .unknown()
    .transform((v) =>
      typeof v === "string" ? v.trim().slice(0, 1200) : ""
    ),
  whatYouWillDo: z
    .unknown()
    .transform((v) =>
      typeof v === "string" ? v.trim().slice(0, 1400) : ""
    ),
  whyDoIt: z
    .unknown()
    .transform((v) =>
      typeof v === "string" ? v.trim().slice(0, 1200) : ""
    ),
});

export const commitReplaceModeSchema = z.enum([
  "replace_all",
  "fill_missing",
  "replace_day",
]);

export const generateItineraryRequestSchema = z
  .object({
    mode: z
      .enum([
        "fill_missing",
        "replace_all",
        "replace_day",
        "replace_batch",
        "commit_staged",
      ])
      .optional()
      .default("fill_missing"),
    targetDayNumber: z.coerce.number().int().min(1).max(30).optional(),
    targetDayNumbers: z
      .array(z.coerce.number().int().min(1).max(30))
      .min(1)
      .max(10)
      .optional(),
    replaceExisting: z
      .union([z.boolean(), commitReplaceModeSchema])
      .optional(),
    persist: z.boolean().optional(),
    stageOnly: z.boolean().optional(),
    skipGrounding: z.boolean().optional(),
    isFirstBatch: z.boolean().optional(),
    otherDaysAttractionNames: z
      .array(z.string().trim().max(160))
      .max(80)
      .optional(),
    stagedDays: z
      .array(generatedItineraryDayDraftSchema)
      .min(1)
      .max(15)
      .optional(),
    summary: tripEditorialSummarySchema.nullable().optional(),
  })
  .refine(
    (data) => data.mode !== "replace_day" || data.targetDayNumber !== undefined,
    {
      message: "Informe o número do dia para refazer.",
      path: ["targetDayNumber"],
    }
  )
  .refine(
    (data) =>
      data.mode !== "replace_batch" ||
      (data.targetDayNumbers !== undefined && data.targetDayNumbers.length > 0),
    {
      message: "Informe os dias do lote para gerar.",
      path: ["targetDayNumbers"],
    }
  )
  .refine(
    (data) =>
      data.mode !== "commit_staged" ||
      (data.stagedDays !== undefined && data.stagedDays.length > 0),
    {
      message: "Informe os dias gerados para salvar o roteiro.",
      path: ["stagedDays"],
    }
  );

export const generatedItineraryResponseSchema = z.object({
  summary: tripEditorialSummarySchema
    .optional()
    .default({ aboutDestination: "", whatYouWillDo: "", whyDoIt: "" }),
  days: z.array(generatedItineraryDayDraftSchema).min(1).max(10),
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const optionalIsoDateSchema = z
  .unknown()
  .transform((raw): string | null => {
    if (typeof raw !== "string") return null;
    const val = raw.trim();
    if (!val) return null;
    if (ISO_DATE_RE.test(val)) return val;
    const isoPrefix = val.match(/^(\d{4}-\d{2}-\d{2})[T\s]/);
    if (isoPrefix) return isoPrefix[1];
    const brMatch = val.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
    if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
    return null;
  });

const nullableShortString = (max: number) =>
  z.unknown().transform((raw): string | null => {
    if (raw === null || raw === undefined) return null;
    if (typeof raw !== "string" && typeof raw !== "number") return null;
    const trimmed = String(raw).trim();
    if (!trimmed) return null;
    return trimmed.slice(0, max);
  });

const safeShortString = (max: number) =>
  z.unknown().transform((raw): string => {
    if (raw === null || raw === undefined) return "";
    if (typeof raw !== "string" && typeof raw !== "number") return "";
    return String(raw).trim().slice(0, max);
  });

function normalizeAirportCode(raw: unknown): string {
  if (typeof raw !== "string" && typeof raw !== "number") return "";
  const trimmed = String(raw).trim();
  if (!trimmed) return "";
  // Extract 3-letter IATA code if wrapped like "São Paulo - Guarulhos (GRU)" or "GRU - Guarulhos"
  const parenIata = trimmed.match(/\(([A-Za-z]{3})\)/);
  if (parenIata) return parenIata[1].toUpperCase();
  const leadingIata = trimmed.match(/^([A-Za-z]{3})(?:\s*[-/–]\s*|\s+)/);
  if (leadingIata) return leadingIata[1].toUpperCase();
  return trimmed.toUpperCase().slice(0, 12);
}

function normalizeFlightDirection(
  raw: unknown
): "outbound" | "return" | "connection" {
  const lower = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (lower === "return" || lower === "volta" || lower === "retorno") {
    return "return";
  }
  if (
    lower === "connection" ||
    lower === "conexao" ||
    lower === "conexão" ||
    lower === "escala"
  ) {
    return "connection";
  }
  return "outbound";
}

function normalizeCurrency(raw: unknown): string {
  if (typeof raw !== "string") return "BRL";
  const upper = raw.trim().toUpperCase();
  if (upper.includes("R$") || upper.includes("REAL") || upper.includes("REAIS")) {
    return "BRL";
  }
  if (upper.includes("€") || upper.includes("EURO")) return "EUR";
  if (upper.includes("US$") || upper.includes("USD") || upper.includes("DOLAR") || upper.includes("DÓLAR")) {
    return "USD";
  }
  if (upper.includes("£") || upper.includes("GBP") || upper.includes("LIBRA")) {
    return "GBP";
  }
  const letters = upper.replace(/[^A-Z]/g, "").slice(0, 3);
  return letters.length === 3 ? letters : "BRL";
}

function normalizePrice(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw >= 0 ? raw : null;
  }
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[^\d.,]/g, "").trim();
  if (!cleaned) return null;
  // Handle Brazilian format "1.250,50" vs US format "1,250.50"
  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");
  let normalized = cleaned;
  if (lastComma > lastDot) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else {
    normalized = cleaned.replace(/,/g, "");
  }
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export const extractedTripHotelDraftSchema = z.object({
  hotelName: safeShortString(140),
  city: safeShortString(80),
  address: safeShortString(240),
  checkIn: optionalIsoDateSchema,
  checkOut: optionalIsoDateSchema,
  priceTotal: z.unknown().transform(normalizePrice),
  currency: z.unknown().transform(normalizeCurrency),
  mealPlan: safeShortString(120),
  notes: safeShortString(600),
});

export const extractedTripFlightDraftSchema = z.object({
  direction: z.unknown().transform(normalizeFlightDirection),
  airline: safeShortString(80),
  flightNumber: safeShortString(24),
  departureAirport: z.unknown().transform(normalizeAirportCode),
  arrivalAirport: z.unknown().transform(normalizeAirportCode),
  departureAt: safeShortString(40),
  arrivalAt: safeShortString(40),
  baggageAllowance: safeShortString(160),
  bookingReference: safeShortString(40),
});

const safeDocumentTypeSchema = z.unknown().transform((raw) => {
  const parsed = documentTypeSchema.safeParse(raw);
  return parsed.success ? parsed.data : ("other" as const);
});

export const extractedTripPdfSchema = z.object({
  title: nullableShortString(120),
  destination: nullableShortString(120),
  country: nullableShortString(80),
  startDate: optionalIsoDateSchema,
  endDate: optionalIsoDateSchema,
  insuranceProvider: nullableShortString(120),
  insurancePolicyNumber: nullableShortString(80),
  insurancePhone: nullableShortString(40),
  agencyName: nullableShortString(120),
  agencyContact: nullableShortString(120),
  agencyPhone: nullableShortString(40),
  notes: nullableShortString(1200),
  hotels: z.unknown().transform((raw) => {
    if (!Array.isArray(raw)) return [];
    const valid = [];
    for (const item of raw) {
      const parsed = extractedTripHotelDraftSchema.safeParse(item);
      if (parsed.success && parsed.data.hotelName.length >= 2) {
        valid.push(parsed.data);
      }
      if (valid.length >= 6) break;
    }
    return valid;
  }),
  flights: z.unknown().transform((raw) => {
    if (!Array.isArray(raw)) return [];
    const valid = [];
    for (const item of raw) {
      const parsed = extractedTripFlightDraftSchema.safeParse(item);
      if (
        parsed.success &&
        parsed.data.airline.length >= 2 &&
        parsed.data.flightNumber.length >= 2 &&
        parsed.data.departureAirport.length >= 3 &&
        parsed.data.arrivalAirport.length >= 3
      ) {
        valid.push(parsed.data);
      }
      if (valid.length >= 10) break;
    }
    return valid;
  }),
  detectedDocType: safeDocumentTypeSchema,
});
