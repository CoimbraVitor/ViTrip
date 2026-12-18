import { z } from "zod";

export const budgetLevelSchema = z.enum(["low", "moderate", "flexible"]);

export const nextTripConstraintsSchema = z.object({
  budget: budgetLevelSchema.default("moderate"),
  noCar: z.boolean().default(true),
  durationDays: z.coerce
    .number()
    .int()
    .min(2, "Mínimo de 2 dias")
    .max(30, "Máximo de 30 dias")
    .default(5),
  originCity: z.string().trim().max(120).optional().default(""),
  preferredSeason: z.string().trim().max(120).optional().default(""),
  extraNotes: z.string().trim().max(400).optional().default(""),
});

export const nextTripRequestSchema = z.object({
  travelerIds: z.array(z.string().uuid()).max(12).default([]),
  constraints: nextTripConstraintsSchema,
});

export const demoNextTripRequestSchema = z.object({
  travelerNames: z.array(z.string().trim().min(1).max(80)).max(6).default([]),
  constraints: nextTripConstraintsSchema,
  excludeDestinations: z.array(z.string().trim().min(1).max(120)).max(24).optional().default([]),
});

export const nextTripActivitySchema = z.object({
  name: z.string().trim().min(2).max(140),
  description: z.string().trim().min(5).max(360),
  estimatedCost: z.string().trim().min(2).max(100),
  mapsQuery: z.string().trim().max(180).optional(),
});

export const nextTripBudgetBreakdownSchema = z.object({
  transport: z.string().trim().min(2).max(160),
  lodging: z.string().trim().min(2).max(160),
  foodAndActivities: z.string().trim().min(2).max(160),
  totalPerPerson: z.string().trim().min(2).max(160),
});

export const nextTripSourceSchema = z.object({
  title: z.string().trim().min(1).max(200),
  url: z.string().trim().max(500).default(""),
});

export const nextTripOptionSchema = z.object({
  destination: z.string().trim().min(2).max(120),
  country: z.string().trim().min(2).max(80),
  bestDates: z.string().trim().min(3).max(160),
  estimatedBudget: z.string().trim().min(2).max(160),
  howToGetThere: z.string().trim().max(320).optional(),
  transportEstimate: z.string().trim().max(220).optional(),
  budgetBreakdown: nextTripBudgetBreakdownSchema.optional(),
  concreteActivities: z.array(nextTripActivitySchema).max(6).optional(),
  justification: z.string().trim().min(10).max(800),
  personaHighlights: z.string().trim().min(5).max(500),
  mobilityFit: z.string().trim().min(5).max(400),
  imageUrl: z.string().trim().max(600).nullable().optional(),
  imageAttribution: z.string().trim().max(200).nullable().optional(),
  sources: z.array(nextTripSourceSchema).max(8).optional(),
});

export const nextTripAiResponseSchema = z.object({
  suggestions: z.array(nextTripOptionSchema).length(3),
});
