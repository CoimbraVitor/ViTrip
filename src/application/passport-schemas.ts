import { z } from "zod";
import {
  resolveCountryFromNameOrCode,
  type PassportRepository,
  type VisitedPlace,
} from "@/domain/passport";

const optionalInt = (min: number, max: number, label: string) =>
  z.preprocess(
    (val) => {
      if (val === undefined || val === null || val === "") return null;
      const num = Number(val);
      return Number.isFinite(num) ? Math.trunc(num) : val;
    },
    z
      .number({ invalid_type_error: `${label} inválido.` })
      .int(`${label} inválido.`)
      .min(min, `${label} inválido.`)
      .max(max, `${label} inválido.`)
      .nullable()
  );

export const addVisitedPlaceSchema = z
  .object({
    country: z
      .string()
      .trim()
      .min(2, "Escolha ou digite o país visitado.")
      .max(100, "Nome do país muito longo."),
    countryCode: z
      .string()
      .trim()
      .max(2)
      .optional()
      .default(""),
    city: z
      .string()
      .trim()
      .min(2, "Informe a cidade visitada.")
      .max(120, "Nome da cidade muito longo."),
    visitedMonth: optionalInt(1, 12, "Mês"),
    visitedYear: optionalInt(1900, 2100, "Ano"),
  })
  .superRefine((data, ctx) => {
    const resolved = resolveCountryFromNameOrCode(data.country, data.countryCode);
    if (!resolved) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["country"],
        message: "Selecione um país válido da lista para exibir no mapa.",
      });
    }
    if (data.visitedMonth !== null && data.visitedYear === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["visitedYear"],
        message: "Informe também o ano ao escolher um mês.",
      });
    }
  });

export const deleteVisitedPlaceSchema = z.object({
  placeId: z.string().uuid("Registro de lugar inválido."),
});

export type AddVisitedPlacePayload = z.infer<typeof addVisitedPlaceSchema>;

export async function addManualVisitedPlace(
  repo: PassportRepository,
  userId: string,
  rawInput: unknown
): Promise<VisitedPlace> {
  const parsed = addVisitedPlaceSchema.parse(rawInput);
  const resolved = resolveCountryFromNameOrCode(
    parsed.country,
    parsed.countryCode
  );
  if (!resolved) {
    throw new Error("Selecione um país válido da lista.");
  }

  return repo.create(userId, {
    countryCode: resolved.code,
    countryName: resolved.name,
    city: parsed.city,
    visitedMonth: parsed.visitedMonth,
    visitedYear: parsed.visitedYear,
    tripId: null,
  });
}

export async function removeManualVisitedPlace(
  repo: PassportRepository,
  userId: string,
  rawPlaceId: unknown
): Promise<void> {
  const { placeId } = deleteVisitedPlaceSchema.parse({ placeId: rawPlaceId });
  await repo.remove(userId, placeId);
}
