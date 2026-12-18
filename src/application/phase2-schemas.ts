import { z } from "zod";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres`)
    .optional()
    .default("");

export const mobilityLevelSchema = z.enum(["low_effort", "moderate", "high"]);
export const diningCategorySchema = z.enum([
  "fast_food",
  "cost_benefit",
  "must_try",
  "fine_dining",
]);
export const attractionSourceSchema = z.enum(["manual", "agency_pdf", "ai"]);

export const travelerProfileSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do viajante").max(100),
  age: z.coerce
    .number()
    .int("A idade deve ser um número inteiro")
    .min(0, "Idade inválida")
    .max(120, "Idade inválida"),
  professionInterests: optionalTrimmed(300),
  mobilityLevel: mobilityLevelSchema.default("moderate"),
  mobilityNotes: optionalTrimmed(400),
  dietaryPreferences: optionalTrimmed(300),
});

export const createItineraryDaySchema = z.object({
  tripId: z.string().uuid("ID de viagem inválido"),
  dayNumber: z.coerce
    .number()
    .int()
    .min(1, "Dia deve ser >= 1")
    .max(90, "Máximo de 90 dias"),
  date: z
    .string()
    .regex(isoDateRegex, "Data inválida (AAAA-MM-DD)")
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null))
    .default(null),
  title: z.string().trim().min(2, "Informe o título do dia").max(140),
  summary: optionalTrimmed(500),
});

export const createAttractionSchema = z.object({
  itineraryDayId: z.string().uuid("ID de dia inválido"),
  tripId: z.string().uuid("ID de viagem inválido"),
  orderIndex: z.coerce.number().int().min(1).default(1),
  name: z.string().trim().min(2, "Informe o nome da atração").max(160),
  description: optionalTrimmed(1200),
  bestTimeToVisit: optionalTrimmed(120),
  curiosities: optionalTrimmed(600),
  physicalEffortWarning: z
    .string()
    .trim()
    .max(400)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .default(null),
  transportTip: optionalTrimmed(240),
  visited: z.boolean().optional().default(false),
  latitude: z.coerce
    .number()
    .min(-90, "Latitude inválida (-90 a 90)")
    .max(90, "Latitude inválida (-90 a 90)"),
  longitude: z.coerce
    .number()
    .min(-180, "Longitude inválida (-180 a 180)")
    .max(180, "Longitude inválida (-180 a 180)"),
  address: optionalTrimmed(240),
  source: attractionSourceSchema.default("manual"),
});

export const updateAttractionSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da atração").max(160),
  description: optionalTrimmed(1200),
  bestTimeToVisit: optionalTrimmed(120),
  curiosities: optionalTrimmed(600),
  physicalEffortWarning: z
    .string()
    .trim()
    .max(400)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .default(null),
  transportTip: optionalTrimmed(240),
  latitude: z.coerce
    .number()
    .min(-90, "Latitude inválida (-90 a 90)")
    .max(90, "Latitude inválida (-90 a 90)"),
  longitude: z.coerce
    .number()
    .min(-180, "Longitude inválida (-180 a 180)")
    .max(180, "Longitude inválida (-180 a 180)"),
  address: optionalTrimmed(240),
});

export const createDiningSchema = z.object({
  attractionId: z.string().uuid("ID de atração inválido"),
  tripId: z.string().uuid("ID de viagem inválido"),
  name: z.string().trim().min(2, "Informe o nome do local").max(140),
  category: diningCategorySchema,
  specialty: optionalTrimmed(240),
  whyRecommended: optionalTrimmed(400),
  priceRange: z.string().trim().min(1).max(12).default("€€"),
  walkingMinutes: z.coerce.number().int().min(0).max(180).default(5),
  latitude: z.coerce
    .number()
    .min(-90, "Latitude inválida")
    .max(90, "Latitude inválida"),
  longitude: z.coerce
    .number()
    .min(-180, "Longitude inválida")
    .max(180, "Longitude inválida"),
  address: optionalTrimmed(240),
});
