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

export const generatedDiningDraftSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.enum(["fast_food", "cost_benefit", "must_try"]).default("cost_benefit"),
  specialty: z.string().trim().max(240).default(""),
  priceRange: z.string().trim().max(24).default("€€"),
  walkingMinutes: z.coerce.number().int().min(0).max(60).default(5),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  address: z.string().trim().max(240).default(""),
});

export const generatedAttractionDraftSchema = z.object({
  orderIndex: z.coerce.number().int().min(1).max(20),
  name: z.string().trim().min(2).max(140),
  description: z.string().trim().max(600).default(""),
  bestTimeToVisit: z.string().trim().max(180).default(""),
  curiosities: z.string().trim().max(600).default(""),
  physicalEffortWarning: z.string().trim().max(300).nullable().default(null),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  address: z.string().trim().max(240).default(""),
  diningOptions: z.array(generatedDiningDraftSchema).max(4).default([]),
});

export const generatedItineraryDayDraftSchema = z.object({
  dayNumber: z.coerce.number().int().min(1).max(30),
  date: z.string().trim().nullable().default(null),
  title: z.string().trim().min(2).max(140),
  summary: z.string().trim().max(400).default(""),
  attractions: z.array(generatedAttractionDraftSchema).min(1).max(8),
});

export const generatedItineraryResponseSchema = z.object({
  days: z.array(generatedItineraryDayDraftSchema).min(1).max(10),
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const optionalIsoDateSchema = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((val) => {
    if (!val) return null;
    if (ISO_DATE_RE.test(val)) return val;
    const brMatch = val.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
    return null;
  });

const nullableShortString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null));

export const extractedTripHotelDraftSchema = z.object({
  hotelName: z.string().trim().min(1).max(140),
  address: z.string().trim().max(240).optional().default(""),
  checkIn: optionalIsoDateSchema,
  checkOut: optionalIsoDateSchema,
  priceTotal: z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v) => {
      if (v === null || v === undefined || v === "") return null;
      const n = typeof v === "number" ? v : Number(String(v).replace(/[^\d.,]/g, "").replace(",", "."));
      return Number.isFinite(n) && n >= 0 ? n : null;
    }),
  currency: z
    .string()
    .trim()
    .optional()
    .default("BRL")
    .transform((v) => {
      const upper = v.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
      return upper.length === 3 ? upper : "BRL";
    }),
  mealPlan: z.string().trim().max(120).optional().default(""),
  notes: z.string().trim().max(600).optional().default(""),
});

export const extractedTripFlightDraftSchema = z.object({
  direction: z.enum(["outbound", "return", "connection"]).default("outbound"),
  airline: z.string().trim().min(1).max(80),
  flightNumber: z.string().trim().min(1).max(24),
  departureAirport: z
    .string()
    .trim()
    .min(2)
    .max(12)
    .transform((v) => v.toUpperCase()),
  arrivalAirport: z
    .string()
    .trim()
    .min(2)
    .max(12)
    .transform((v) => v.toUpperCase()),
  departureAt: z.string().trim().max(40).optional().default(""),
  arrivalAt: z.string().trim().max(40).optional().default(""),
  baggageAllowance: z.string().trim().max(160).optional().default(""),
  bookingReference: z.string().trim().max(40).optional().default(""),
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
  hotels: z.array(extractedTripHotelDraftSchema).max(6).default([]),
  flights: z.array(extractedTripFlightDraftSchema).max(10).default([]),
  detectedDocType: documentTypeSchema.optional().default("itinerary_pdf"),
});
