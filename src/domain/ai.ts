import type { DiningCategory } from "./itinerary";
import type { NextTripOption, NextTripPromptInput } from "./next-trip";

export type AlertCategory =
  | "seasonal"
  | "event"
  | "mobility"
  | "persona"
  | "logistics";
export type AlertPillar = "clima" | "seguranca" | "logistica";
export type AlertSeverity = "info" | "warning" | "critical";

export const ALERT_PILLAR_LABELS: Record<AlertPillar, string> = {
  clima: "Clima",
  seguranca: "Segurança",
  logistica: "Logística",
};

export function getAlertPillar(alert: {
  category: AlertCategory;
  title?: string;
}): AlertPillar {
  if (alert.category === "seasonal") return "clima";
  if (
    alert.category === "event" ||
    /seguran|golpe|bairr|cuidado|furto|evitar/i.test(alert.title ?? "")
  ) {
    return "seguranca";
  }
  return "logistica";
}

export interface WeatherForecastSummary {
  source: "open_meteo" | "seasonal_estimate" | "mock";
  summaryText: string;
  hasSevereWeather: boolean;
}

export interface GeneratedDiningDraft {
  name: string;
  category: DiningCategory;
  specialty: string;
  whyRecommended?: string;
  priceRange: string;
  walkingMinutes: number;
  latitude: number;
  longitude: number;
  address: string;
}

export interface GeneratedAttractionDraft {
  orderIndex: number;
  name: string;
  description: string;
  bestTimeToVisit: string;
  curiosities: string;
  physicalEffortWarning: string | null;
  transportTip: string;
  latitude: number;
  longitude: number;
  address: string;
  wikipediaTitle?: string | null;
  personaMatch?: string | null;
  imageUrl?: string | null;
  imageAttribution?: string | null;
  diningOptions: GeneratedDiningDraft[];
}

export interface GeneratedItineraryDayDraft {
  dayNumber: number;
  date: string | null;
  title: string;
  summary: string;
  sources?: AlertSource[];
  attractions: GeneratedAttractionDraft[];
}

export interface TripEditorialSummary {
  aboutDestination: string;
  whatYouWillDo: string;
  whyDoIt: string;
}

export interface GeneratedItineraryBundle {
  summary: TripEditorialSummary;
  days: GeneratedItineraryDayDraft[];
  sources?: AlertSource[];
  degraded?: boolean;
  degradedReason?: string;
}

export const EDITORIAL_SUMMARY_MARKER = "__VITRIP_EDITORIAL_SUMMARY__";

export type ItineraryGenerationMode =
  | "fill_missing"
  | "replace_all"
  | "replace_day"
  | "replace_batch";

export interface GenerateItineraryInput {
  tripTitle: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  targetDayNumbers: number[];
  selectedHotel: {
    name: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
  } | null;
  selectedHotels?: Array<{
    name: string;
    city: string;
    address: string;
    checkIn: string | null;
    checkOut: string | null;
    latitude: number | null;
    longitude: number | null;
  }>;
  travelers: Array<{
    name: string;
    age: number;
    professionInterests: string;
    mobilityLevel: string;
    mobilityNotes: string;
    dietaryPreferences: string;
  }>;
  agencyItineraryExcerpt: string | null;
  wikivoyageExcerpt?: string | null;
  wikivoyageSources?: AlertSource[];
  /** Optional real local restaurants & cafes fetched from OpenStreetMap Overpass (0 tokens, free) */
  osmDiningExcerpt?: string | null;
  osmDiningSources?: AlertSource[];
  /** Preserved stops (visited or manual) in target day during replace_day */
  lockedDayAttractions?: Array<{
    dayNumber: number;
    name: string;
    bestTimeToVisit: string;
  }>;
  /** Attraction names already present in OTHER days to avoid repetition */
  otherDaysAttractionNames?: string[];
}
export type DocumentType =
  | "itinerary_pdf"
  | "quote_pdf"
  | "voucher"
  | "insurance"
  | "other";
export type ExtractionMode = "local_text" | "ocr_fallback";

export interface AlertSource {
  title: string;
  url: string;
}

export interface TripAlert {
  id: string;
  tripId: string;
  category: AlertCategory;
  severity: AlertSeverity;
  title: string;
  description: string;
  recommendation: string;
  sources: AlertSource[];
  createdAt: string;
}

export interface TripDocument {
  id: string;
  tripId: string;
  fileName: string;
  storagePath: string;
  docType: DocumentType;
  extractionMode: ExtractionMode;
  charCount: number;
  extractedPreview: string;
  indexedAt: string;
}

export interface MatchedChunk {
  id: string;
  documentId: string;
  fileName: string;
  docType: DocumentType;
  chunkIndex: number;
  content: string;
  similarity: number;
}

export interface AuditAlertDraft {
  category: AlertCategory;
  severity: AlertSeverity;
  title: string;
  description: string;
  recommendation: string;
  sources: AlertSource[];
}

export interface AuditContextInput {
  tripTitle: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  travelers: Array<{
    name: string;
    age: number;
    professionInterests: string;
    mobilityLevel: string;
    mobilityNotes: string;
    dietaryPreferences: string;
  }>;
  itinerarySummary: string;
  agencyItineraryExcerpt: string | null;
  weatherForecast?: WeatherForecastSummary | null;
  hasSelectedHotel?: boolean;
  selectedHotelName?: string | null;
}

export interface RagAnswerResult {
  answer: string;
  citations: Array<{
    fileName: string;
    docType: DocumentType;
    excerpt: string;
    similarity: number;
  }>;
  usedMockAi: boolean;
  degraded?: boolean;
  degradedReason?: string;
}

export interface UserAiKeyStatus {
  hasByokKey: boolean;
  keyLast4: string | null;
  mockAiActive: boolean;
  ownerEnvKeyAvailable: boolean;
  isOwnerAccount?: boolean;
  serverEnvKeyMissing?: boolean;
  configuredModel?: string;
}

export interface ExtractedTripHotelDraft {
  hotelName: string;
  city?: string;
  address: string;
  checkIn: string | null;
  checkOut: string | null;
  priceTotal: number | null;
  currency: string;
  mealPlan: string;
  notes: string;
}

export interface ExtractedTripFlightDraft {
  direction: "outbound" | "return" | "connection";
  airline: string;
  flightNumber: string;
  departureAirport: string;
  arrivalAirport: string;
  departureAt: string;
  arrivalAt: string;
  baggageAllowance: string;
  bookingReference: string;
}

export interface ExtractedTripPdfData {
  title: string | null;
  destination: string | null;
  country: string | null;
  startDate: string | null;
  endDate: string | null;
  insuranceProvider: string | null;
  insurancePolicyNumber: string | null;
  insurancePhone: string | null;
  agencyName: string | null;
  agencyContact: string | null;
  agencyPhone: string | null;
  notes: string | null;
  hotels: ExtractedTripHotelDraft[];
  flights: ExtractedTripFlightDraft[];
  detectedDocType: DocumentType;
}

export interface PdfExtractorPort {
  extractLocalText(buffer: Uint8Array): Promise<string>;
}

export interface AiProviderPort {
  readonly isMock: boolean;
  extractTextViaOcrFallback(pdfBuffer: Uint8Array, fileName: string): Promise<string>;
  extractTripDetailsFromPdfText(
    text: string,
    fileName: string
  ): Promise<ExtractedTripPdfData>;
  embedText(text: string): Promise<number[]>;
  auditItinerary(context: AuditContextInput): Promise<AuditAlertDraft[]>;
  answerRagQuestion(
    question: string,
    chunks: MatchedChunk[]
  ): Promise<string>;
  suggestNextTrips(input: NextTripPromptInput): Promise<NextTripOption[]>;
  generateItinerary(
    input: GenerateItineraryInput
  ): Promise<GeneratedItineraryBundle>;
}

export interface AiRepositoryPort {
  listAlerts(userId: string, tripId: string): Promise<TripAlert[]>;
  replaceAlerts(
    userId: string,
    tripId: string,
    alerts: AuditAlertDraft[]
  ): Promise<TripAlert[]>;
  getEditorialSummary(
    userId: string,
    tripId: string
  ): Promise<TripEditorialSummary | null>;
  saveEditorialSummary(
    userId: string,
    tripId: string,
    summary: TripEditorialSummary
  ): Promise<void>;
  listDocuments(userId: string, tripId: string): Promise<TripDocument[]>;
  getAgencyItineraryExcerpts(
    userId: string,
    tripId: string
  ): Promise<string | null>;
  saveDocumentWithChunks(params: {
    userId: string;
    tripId: string;
    fileName: string;
    storagePath: string;
    docType: DocumentType;
    extractionMode: ExtractionMode;
    charCount: number;
    extractedPreview: string;
    chunks: Array<{ chunkIndex: number; content: string; embedding: number[] }>;
  }): Promise<TripDocument>;
  deleteDocument(userId: string, documentId: string): Promise<string | null>;
  matchDocumentChunks(params: {
    tripId: string;
    queryEmbedding: number[];
    matchThreshold?: number;
    matchCount?: number;
  }): Promise<MatchedChunk[]>;
}

export interface UserSettingsRepositoryPort {
  getEncryptedKey(
    userId: string
  ): Promise<{ encryptedKey: string | null; keyLast4: string | null }>;
  saveEncryptedKey(
    userId: string,
    encryptedKey: string,
    keyLast4: string
  ): Promise<void>;
  clearEncryptedKey(userId: string): Promise<void>;
}

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  itinerary_pdf: "Roteiro / Passeios da Agência",
  quote_pdf: "Cotação / Proposta",
  voucher: "Voucher / Reserva",
  insurance: "Seguro Viagem",
  other: "Outro Documento",
};

export const EMBEDDING_DIMENSIONS = 768;
export const MIN_LOCAL_ALPHANUMERIC_CHARS = 80;

export function normalizePdfText(raw: string): string {
  return raw
    .replace(/\u0000/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function countUsefulChars(text: string): number {
  const matches = text.match(/[A-Za-zÀ-ÿ0-9]/g);
  return matches ? matches.length : 0;
}

export function needsOcrFallback(normalizedText: string): boolean {
  return countUsefulChars(normalizedText) < MIN_LOCAL_ALPHANUMERIC_CHARS;
}

export function chunkDocumentText(
  text: string,
  maxChars = 750,
  overlapChars = 120
): string[] {
  const clean = normalizePdfText(text);
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const paragraphs = clean.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  const flushWithOverlap = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      const tail = current.slice(-overlapChars).trim();
      current = tail;
    }
  };

  for (const para of paragraphs) {
    if (para.length > maxChars) {
      if (current.trim()) flushWithOverlap();
      let start = 0;
      while (start < para.length) {
        const end = Math.min(start + maxChars, para.length);
        chunks.push(para.slice(start, end).trim());
        if (end >= para.length) break;
        start = Math.max(0, end - overlapChars);
      }
      current = "";
      continue;
    }

    const candidate = current ? `${current}\n\n${para}` : para;
    if (candidate.length > maxChars) {
      flushWithOverlap();
      current = current ? `${current}\n\n${para}` : para;
    } else {
      current = candidate;
    }
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks;
}

/**
 * Deterministic 768-dim trigram vector for MOCK_AI=true local tests & QA (0 tokens).
 */
export function createDeterministicEmbedding(
  text: string,
  dims = EMBEDDING_DIMENSIONS
): number[] {
  const vec = new Array<number>(dims).fill(0);
  const normalized = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return vec;

  const padded = ` ${normalized} `;
  for (let i = 0; i <= padded.length - 3; i += 1) {
    const trigram = padded.slice(i, i + 3);
    let hash = 2166136261;
    for (let j = 0; j < trigram.length; j += 1) {
      hash ^= trigram.charCodeAt(j);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % dims;
    vec[idx] += 1;
  }

  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0));
  if (norm === 0) return vec;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}
