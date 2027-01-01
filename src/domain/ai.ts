import type { DiningCategory } from "./itinerary";
import type { DayScheduleContext } from "./itinerary-calendar";
import type { NextTripOption, NextTripPromptInput } from "./next-trip";
import type { TripLeg } from "./trip";

export type AiProviderId =
  | "gemini"
  | "openai"
  | "anthropic"
  | "groq"
  | "openrouter";

export const AI_PROVIDER_IDS: readonly AiProviderId[] = [
  "gemini",
  "openai",
  "anthropic",
  "groq",
  "openrouter",
] as const;

export type AiProviderPriority = 1 | 2 | null;

export interface AiProviderModelOption {
  id: string;
  label: string;
}

export interface AiProviderCatalogEntry {
  id: AiProviderId;
  name: string;
  shortName: string;
  badge?: string;
  defaultModel: string;
  models: readonly AiProviderModelOption[];
  keyPlaceholder: string;
  consoleUrl: string;
  consoleLabel: string;
  guideTitle: string;
  guideSteps: readonly string[];
}

export const AI_PROVIDER_CATALOG: Record<AiProviderId, AiProviderCatalogEntry> =
  {
    gemini: {
      id: "gemini",
      name: "Google Gemini",
      shortName: "Gemini",
      badge: "Grátis",
      defaultModel: "gemini-3.5-flash-lite",
      models: [
        { id: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite (Padrão)" },
        { id: "gemini-3.5-flash", label: "gemini-3.5-flash (Mais completo)" },
        { id: "gemini-3-flash-preview", label: "gemini-3-flash-preview" },
      ],
      keyPlaceholder: "AIzaSy...",
      consoleUrl: "https://aistudio.google.com/apikey",
      consoleLabel: "Abrir Google AI Studio",
      guideTitle: "Como pegar sua chave do Gemini",
      guideSteps: [
        "Abra o Google AI Studio com sua conta Google.",
        "Clique em Create API key (plano gratuito, sem cartão).",
        "Cole a chave acima e toque em Testar.",
      ],
    },
    openai: {
      id: "openai",
      name: "OpenAI",
      shortName: "OpenAI",
      defaultModel: "gpt-4.1-mini",
      models: [
        { id: "gpt-4.1-mini", label: "gpt-4.1-mini (Rápido e econômico)" },
        { id: "gpt-4.1", label: "gpt-4.1 (Mais completo)" },
        { id: "gpt-4o-mini", label: "gpt-4o-mini (Econômico)" },
      ],
      keyPlaceholder: "sk-proj-...",
      consoleUrl: "https://platform.openai.com/api-keys",
      consoleLabel: "Abrir OpenAI Platform",
      guideTitle: "Como pegar sua chave da OpenAI",
      guideSteps: [
        "Acesse a OpenAI Platform e entre na sua conta.",
        "Abra API keys e clique em Create new secret key.",
        "Copie a chave gerada, cole acima e toque em Testar.",
      ],
    },
    anthropic: {
      id: "anthropic",
      name: "Anthropic (Claude)",
      shortName: "Claude",
      defaultModel: "claude-sonnet-4-20250514",
      models: [
        {
          id: "claude-sonnet-4-20250514",
          label: "claude-sonnet-4 (Equilibrado)",
        },
        {
          id: "claude-3-5-haiku-latest",
          label: "claude-3.5-haiku (Rápido e econômico)",
        },
        {
          id: "claude-3-7-sonnet-latest",
          label: "claude-3.7-sonnet (Detalhado)",
        },
      ],
      keyPlaceholder: "sk-ant-...",
      consoleUrl: "https://console.anthropic.com/settings/keys",
      consoleLabel: "Abrir Console Anthropic",
      guideTitle: "Como pegar sua chave do Claude",
      guideSteps: [
        "Entre no Console da Anthropic na seção API Keys.",
        "Clique em Create Key e dê um nome como ViTrip.",
        "Copie a chave (sk-ant-...), cole acima e teste a conexão.",
      ],
    },
    groq: {
      id: "groq",
      name: "Groq",
      shortName: "Groq",
      badge: "Grátis",
      defaultModel: "llama-3.3-70b-versatile",
      models: [
        {
          id: "llama-3.3-70b-versatile",
          label: "llama-3.3-70b-versatile (Recomendado)",
        },
        {
          id: "llama-3.1-8b-instant",
          label: "llama-3.1-8b-instant (Ultra rápido)",
        },
        {
          id: "meta-llama/llama-4-scout-17b-16e-instruct",
          label: "llama-4-scout-17b (Nova geração)",
        },
      ],
      keyPlaceholder: "gsk_...",
      consoleUrl: "https://console.groq.com/keys",
      consoleLabel: "Abrir Groq Console",
      guideTitle: "Como pegar sua chave do Groq",
      guideSteps: [
        "Acesse o Groq Console e faça login.",
        "Clique em Create API Key (camada gratuita disponível).",
        "Copie a chave (gsk_...), cole acima e toque em Testar.",
      ],
    },
    openrouter: {
      id: "openrouter",
      name: "OpenRouter",
      shortName: "OpenRouter",
      badge: "Multi-IA",
      defaultModel: "openai/gpt-4.1-mini",
      models: [
        { id: "openai/gpt-4.1-mini", label: "openai/gpt-4.1-mini" },
        { id: "google/gemini-2.5-flash", label: "google/gemini-2.5-flash" },
        {
          id: "anthropic/claude-3.5-haiku",
          label: "anthropic/claude-3.5-haiku",
        },
        {
          id: "meta-llama/llama-3.3-70b-instruct:free",
          label: "llama-3.3-70b-instruct:free (Grátis)",
        },
      ],
      keyPlaceholder: "sk-or-v1-...",
      consoleUrl: "https://openrouter.ai/keys",
      consoleLabel: "Abrir OpenRouter",
      guideTitle: "Como pegar sua chave do OpenRouter",
      guideSteps: [
        "Entre em openrouter.ai e abra a aba Keys.",
        "Clique em Create Key e copie o código gerado.",
        "Cole a chave acima, escolha o modelo e toque em Testar.",
      ],
    },
  };

export function isAiProviderId(value: string): value is AiProviderId {
  return (AI_PROVIDER_IDS as readonly string[]).includes(value);
}

export interface AiProviderExecutionMeta {
  usedProvider: AiProviderId | "mock";
  usedModel?: string;
  fallbackFrom: AiProviderId | null;
  fallbackReason?: string | null;
}

export interface AiProviderConfig {
  provider: AiProviderId;
  model: string;
  keyLast4: string;
  priority: AiProviderPriority;
  enabled: boolean;
  isLegacyGemini?: boolean;
}

export interface StoredAiProviderConfig extends AiProviderConfig {
  id?: string;
  encryptedApiKey: string;
  updatedAt?: string;
}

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

export interface ClassicLandmarkRef {
  name: string;
  aliases?: string[];
  city?: string;
  wikidataId?: string;
  sitelinks: number;
  description: string;
  latitude: number | null;
  longitude: number | null;
  wikipediaTitle?: string | null;
  url?: string;
}

export interface InterestPlaceRef {
  name: string;
  interest: string;
  city?: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
  wikipediaTitle?: string | null;
  url?: string;
}

export interface DestinationGuideCacheRecord {
  destinationKey: string;
  city: string;
  country: string;
  classics: ClassicLandmarkRef[];
  eatGuide: string | null;
  seeGuide: string | null;
  sources: AlertSource[];
  fetchedAt: string;
  expiresAt: string;
}

export interface DestinationGuidesCachePort {
  get(destinationKey: string): Promise<DestinationGuideCacheRecord | null>;
  upsert(record: DestinationGuideCacheRecord): Promise<void>;
}

export interface GeneratedDiningDraft {
  name: string;
  category: DiningCategory;
  specialty: string;
  whyRecommended?: string;
  closedDay?: string | null;
  reservationTip?: string | null;
  verificationStatus?: "verified" | "unverified_ai";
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
  verificationStatus?: "verified" | "unverified_ai";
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
  usedProvider?: AiProviderId | "mock";
  fallbackFrom?: AiProviderId | null;
}

export const EDITORIAL_SUMMARY_MARKER = "__VITRIP_EDITORIAL_SUMMARY__";

export type ItineraryGenerationMode =
  | "fill_missing"
  | "replace_all"
  | "replace_day"
  | "replace_batch"
  | "commit_staged";

export type CommitItineraryReplaceMode =
  | "replace_all"
  | "fill_missing"
  | "replace_day";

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
  tripLegs?: TripLeg[] | null;
  daySchedules?: DayScheduleContext[];
  classics?: ClassicLandmarkRef[];
  interestPlaces?: InterestPlaceRef[];
  wikivoyageExcerpt?: string | null;
  wikivoyageSeeExcerpt?: string | null;
  wikivoyageEatExcerpt?: string | null;
  wikivoyageSources?: AlertSource[];
  /** Preserved stops (visited or manual) in target day during replace_day */
  lockedDayAttractions?: Array<{
    dayNumber: number;
    name: string;
    bestTimeToVisit: string;
  }>;
  /** Attraction names already present in OTHER days to avoid repetition */
  otherDaysAttractionNames?: string[];
  /** Skip redundant Google Search grounding for subsequent days in the same city or warm cache */
  skipGrounding?: boolean;
  /** Optional stage progress callback for the 3-stage pipeline */
  onStageProgress?: (stage: 1 | 2 | 3, label: string) => void;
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
  usedProvider?: AiProviderId | "mock";
  fallbackFrom?: AiProviderId | null;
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
  providers?: AiProviderConfig[];
  primaryProvider?: AiProviderId | null;
  reserveProvider?: AiProviderId | null;
  fallbackEnabled?: boolean;
  multiProviderTableAvailable?: boolean;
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
  readonly providerId?: AiProviderId | "mock";
  readonly model?: string;
  getLastExecutionMeta?(): AiProviderExecutionMeta | null;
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
  listAiProviders?(userId: string): Promise<{
    providers: StoredAiProviderConfig[];
    tableAvailable: boolean;
  }>;
  upsertAiProvider?(
    userId: string,
    input: {
      provider: AiProviderId;
      model: string;
      encryptedApiKey?: string;
      keyLast4?: string;
      priority: AiProviderPriority;
      enabled: boolean;
    }
  ): Promise<void>;
  deleteAiProvider?(userId: string, provider: AiProviderId): Promise<void>;
  swapAiProviderPriorities?(userId: string): Promise<void>;
  setFallbackEnabled?(userId: string, enabled: boolean): Promise<void>;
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
