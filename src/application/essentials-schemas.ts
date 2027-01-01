import { z } from "zod";

const uuidSchema = z.string().uuid("Identificador inválido.");

export const packingCategorySchema = z.enum([
  "documents",
  "clothes",
  "electronics",
  "other",
]);

export const createPackingItemSchema = z.object({
  tripId: uuidSchema,
  label: z
    .string()
    .trim()
    .min(1, "Informe o nome do item para a mala.")
    .max(160, "Nome do item muito longo (máximo 160 caracteres)."),
  category: packingCategorySchema.default("other"),
  packed: z.boolean().optional().default(false),
});

export const seedPackingItemsSchema = z.object({
  tripId: uuidSchema,
  items: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(160),
        category: packingCategorySchema,
        packed: z.boolean().optional().default(false),
      })
    )
    .max(60),
});

export const togglePackingItemSchema = z.object({
  tripId: uuidSchema,
  itemId: uuidSchema,
  packed: z.boolean(),
});

export const updatePackingItemSchema = z.object({
  tripId: uuidSchema,
  itemId: uuidSchema,
  label: z
    .string()
    .trim()
    .min(1, "Informe o nome do item para a mala.")
    .max(160, "Nome do item muito longo (máximo 160 caracteres)."),
  category: packingCategorySchema,
});

export const deletePackingItemSchema = z.object({
  tripId: uuidSchema,
  itemId: uuidSchema,
});

export const listOtherPackingTripsSchema = z.object({
  tripId: uuidSchema,
});

export const copyPackingFromTripSchema = z
  .object({
    targetTripId: uuidSchema,
    sourceTripId: uuidSchema,
  })
  .refine((data) => data.targetTripId !== data.sourceTripId, {
    message: "Escolha uma viagem diferente da atual para copiar a mala.",
    path: ["sourceTripId"],
  });

export const reservationStatusSchema = z.enum(["pending", "reserved"]);

const optionalSafeUrlSchema = z
  .string()
  .trim()
  .max(500, "Link muito longo.")
  .optional()
  .nullable()
  .transform((val) => {
    const clean = (val ?? "").trim();
    return clean.length > 0 ? clean : null;
  })
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Informe um link válido começando com https:// ou http://." }
  );

export const createReservationSchema = z.object({
  tripId: uuidSchema,
  title: z
    .string()
    .trim()
    .min(1, "Informe o nome da reserva ou ingresso.")
    .max(160, "Título muito longo (máximo 160 caracteres)."),
  subtitle: z
    .string()
    .trim()
    .max(200, "Detalhe muito longo (máximo 200 caracteres).")
    .optional()
    .nullable()
    .transform((val) => {
      const clean = (val ?? "").trim();
      return clean.length > 0 ? clean : null;
    }),
  url: optionalSafeUrlSchema,
  status: reservationStatusSchema.optional().default("pending"),
});

export const seedReservationsSchema = z.object({
  tripId: uuidSchema,
  items: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(160),
        subtitle: z.string().trim().max(200).optional().nullable(),
        url: optionalSafeUrlSchema,
        status: reservationStatusSchema.optional().default("pending"),
      })
    )
    .max(30),
});

export const updateReservationSchema = z.object({
  tripId: uuidSchema,
  reservationId: uuidSchema,
  title: z
    .string()
    .trim()
    .min(1, "Informe o nome da reserva ou ingresso.")
    .max(160, "Título muito longo (máximo 160 caracteres)."),
  subtitle: z
    .string()
    .trim()
    .max(200, "Detalhe muito longo (máximo 200 caracteres).")
    .optional()
    .nullable()
    .transform((val) => {
      const clean = (val ?? "").trim();
      return clean.length > 0 ? clean : null;
    }),
  url: optionalSafeUrlSchema,
});

export const updateReservationStatusSchema = z.object({
  tripId: uuidSchema,
  reservationId: uuidSchema,
  status: reservationStatusSchema,
});

export const deleteReservationSchema = z.object({
  tripId: uuidSchema,
  reservationId: uuidSchema,
});

export const markNoticesReadSchema = z.object({
  tripId: uuidSchema,
});
