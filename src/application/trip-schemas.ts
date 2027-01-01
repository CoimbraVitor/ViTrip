import { z } from "zod";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres`)
    .optional()
    .default("");

export const tripStatusSchema = z.enum(["planning", "confirmed", "completed"]);
export const flightDirectionSchema = z.enum(["outbound", "return", "connection"]);
export const tripCompanionsSchema = z.enum([
  "solo",
  "couple",
  "family",
  "friends",
  "group",
]);
export const tripPaceSchema = z.enum(["light", "balanced", "intense"]);
export const tripMobilitySchema = z.enum(["low_effort", "moderate", "high"]);

export const tripProfileSchema = z.object({
  companions: tripCompanionsSchema.default("couple"),
  groupSize: z.coerce
    .number()
    .int()
    .min(1, "Informe pelo menos 1 viajante")
    .max(30, "Máximo de 30 viajantes")
    .default(2),
  ageRange: optionalTrimmed(60),
  interests: z
    .array(z.string().trim().min(1).max(60))
    .max(20, "Selecione até 20 interesses")
    .default([]),
  pace: tripPaceSchema.default("balanced"),
  mobility: tripMobilitySchema.optional().default("moderate"),
  dietary: optionalTrimmed(240),
  notes: optionalTrimmed(500),
});

export const tripLegSchema = z
  .object({
    city: z.string().trim().min(2, "Informe a cidade da parada").max(100),
    country: optionalTrimmed(80),
    countryCode: z
      .string()
      .trim()
      .max(4)
      .transform((v) => v.toUpperCase())
      .optional()
      .default(""),
    startDate: z
      .string()
      .regex(isoDateRegex, "Data de chegada inválida (AAAA-MM-DD)"),
    endDate: z
      .string()
      .regex(isoDateRegex, "Data de saída inválida (AAAA-MM-DD)"),
    latitude: z.number().min(-90).max(90).nullable().optional().default(null),
    longitude: z.number().min(-180).max(180).nullable().optional().default(null),
  })
  .refine((leg) => leg.endDate >= leg.startDate, {
    message: "A data de saída da cidade deve ser igual ou posterior à chegada",
    path: ["endDate"],
  });

export const createTripSchema = z
  .object({
    title: z.string().trim().min(2, "Informe o título da viagem").max(120),
    destination: z.string().trim().min(2, "Informe o destino").max(120),
    country: optionalTrimmed(80),
    startDate: z.string().regex(isoDateRegex, "Data de início inválida (AAAA-MM-DD)"),
    endDate: z.string().regex(isoDateRegex, "Data de término inválida (AAAA-MM-DD)"),
    tripLegs: z.array(tripLegSchema).max(20).nullable().optional().default(null),
    tripProfile: tripProfileSchema.nullable().optional(),
    status: tripStatusSchema.default("planning"),
    insuranceProvider: optionalTrimmed(120),
    insurancePolicyNumber: optionalTrimmed(80),
    insurancePhone: optionalTrimmed(40),
    agencyName: optionalTrimmed(120),
    agencyContact: optionalTrimmed(120),
    agencyPhone: optionalTrimmed(40),
    notes: optionalTrimmed(2000),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "A data de término deve ser igual ou posterior à data de início",
    path: ["endDate"],
  })
  .refine(
    (data) => {
      if (!data.tripLegs || data.tripLegs.length < 2) return true;
      for (let i = 1; i < data.tripLegs.length; i += 1) {
        if (data.tripLegs[i].startDate < data.tripLegs[i - 1].endDate) {
          return false;
        }
      }
      return true;
    },
    {
      message:
        "A chegada em cada cidade precisa ser igual ou posterior à saída da cidade anterior",
      path: ["tripLegs"],
    }
  );

export const updateTripWalletSchema = createTripSchema;

export const createHotelOptionSchema = z.object({
  tripId: z.string().uuid("ID de viagem inválido"),
  optionLabel: z
    .string()
    .trim()
    .min(1, "Informe a letra/rótulo da opção (ex.: A, B, C)")
    .max(12)
    .transform((v) => v.toUpperCase()),
  hotelName: z.string().trim().min(2, "Informe o nome do hotel").max(140),
  city: optionalTrimmed(80),
  stayGroup: optionalTrimmed(80),
  address: optionalTrimmed(240),
  latitude: z.number().min(-90).max(90).nullable().optional().default(null),
  longitude: z.number().min(-180).max(180).nullable().optional().default(null),
  checkIn: z
    .string()
    .regex(isoDateRegex)
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null))
    .default(null),
  checkOut: z
    .string()
    .regex(isoDateRegex)
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null))
    .default(null),
  priceTotal: z.number().nonnegative("Preço inválido").nullable().optional().default(null),
  currency: z
    .string()
    .trim()
    .min(3)
    .max(3)
    .transform((v) => v.toUpperCase())
    .default("BRL"),
  mealPlan: optionalTrimmed(120),
  notes: optionalTrimmed(1000),
  isSelected: z.boolean().optional().default(false),
});

export const updateHotelOptionSchema = z.object({
  hotelName: z.string().trim().min(2, "Informe o nome do hotel").max(140),
  city: optionalTrimmed(80),
  stayGroup: optionalTrimmed(80),
  address: optionalTrimmed(240),
  latitude: z.number().min(-90).max(90).nullable().optional().default(null),
  longitude: z.number().min(-180).max(180).nullable().optional().default(null),
  checkIn: z
    .string()
    .regex(isoDateRegex)
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null))
    .default(null),
  checkOut: z
    .string()
    .regex(isoDateRegex)
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null))
    .default(null),
  mealPlan: optionalTrimmed(120),
  notes: optionalTrimmed(1000),
});

export const createFlightSchema = z.object({
  tripId: z.string().uuid("ID de viagem inválido"),
  direction: flightDirectionSchema.default("outbound"),
  airline: z.string().trim().min(2, "Informe a companhia aérea").max(80),
  flightNumber: z.string().trim().min(2, "Informe o número do voo").max(24),
  departureAirport: z
    .string()
    .trim()
    .min(3, "Informe o aeroporto de origem (ex.: GRU)")
    .max(12)
    .transform((v) => v.toUpperCase()),
  arrivalAirport: z
    .string()
    .trim()
    .min(3, "Informe o aeroporto de destino (ex.: LIS)")
    .max(12)
    .transform((v) => v.toUpperCase()),
  departureAt: optionalTrimmed(40),
  arrivalAt: optionalTrimmed(40),
  baggageAllowance: optionalTrimmed(160),
  bookingReference: optionalTrimmed(40),
});

export const authCredentialsSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido"),
  password: z
    .string()
    .min(6, "A senha deve ter pelo menos 6 caracteres")
    .max(128),
});
