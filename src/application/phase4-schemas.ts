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
});

export const nextTripOptionSchema = z.object({
  destination: z.string().trim().min(2).max(120),
  country: z.string().trim().min(2).max(80),
  bestDates: z.string().trim().min(3).max(160),
  estimatedBudget: z.string().trim().min(2).max(120),
  justification: z.string().trim().min(10).max(800),
  personaHighlights: z.string().trim().min(5).max(500),
  mobilityFit: z.string().trim().min(5).max(400),
});

export const nextTripAiResponseSchema = z.object({
  suggestions: z.array(nextTripOptionSchema).length(3),
});
