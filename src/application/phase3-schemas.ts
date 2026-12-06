import { z } from "zod";

export const alertCategorySchema = z.enum([
  "seasonal",
  "event",
  "mobility",
  "persona",
  "logistics",
]);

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
