"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  FileText,
  FileUp,
  History,
  Loader2,
  Plane,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  DOCUMENT_TYPE_LABELS,
  type DocumentType,
  type ExtractedTripFlightDraft,
  type ExtractedTripHotelDraft,
  type ExtractedTripPdfData,
} from "@/domain/ai";
import { validatePdfUpload } from "@/domain/pdf-validation";
import { resolvePortugueseCountryName } from "@/domain/countries";
import { resolveCountryFromNameOrCode } from "@/domain/passport";
import {
  buildDefaultExtractedHotelSelection,
  DEFAULT_TRIP_PROFILE,
  deriveTripSummaryFromLegs,
  formatTripDateRange,
  formatTripProfileSummary,
  pickSelectedExtractedHotels,
  type TripLegDraft,
  type TripProfile,
} from "@/domain/trip";
import { createTripWithIdAction } from "@/app/trips/actions";
import {
  AiErrorCallout,
  type UiAiError,
} from "@/components/ai/AiErrorCallout";
import { useAiStatus } from "@/components/ai/AiStatusProvider";
import {
  hasInvalidTripLegs,
  TripLegsEditor,
} from "@/components/trips/TripLegsEditor";
import { OPEN_NEW_TRIP_EVENT } from "@/components/trips/holiday-ideas";
import { TripProfileEditor } from "@/components/trips/TripProfileEditor";
import { PdfHotelPicker } from "@/components/wallet/PdfHotelPicker";

export interface InitialTripDraft {
  title?: string;
  destination?: string;
  country?: string;
  notes?: string;
}

function getDraftSignature(draft?: InitialTripDraft | null): string | null {
  if (!draft) return null;
  const title = draft.title?.trim() ?? "";
  const destination = draft.destination?.trim() ?? "";
  const country = draft.country?.trim() ?? "";
  const notes = draft.notes?.trim() ?? "";
  if (!title && !destination && !country && !notes) return null;
  return JSON.stringify([title, destination, country, notes]);
}

function buildPrefilledLeg(draft?: InitialTripDraft | null): TripLegDraft {
  const rawCountry = draft?.country?.trim() ?? "";
  const resolvedCountry =
    resolveCountryFromNameOrCode(rawCountry) ??
    (rawCountry
      ? resolveCountryFromNameOrCode(resolvePortugueseCountryName(rawCountry))
      : null);

  return {
    city: draft?.destination?.trim() ?? "",
    country:
      resolvedCountry?.name ??
      (rawCountry ? resolvePortugueseCountryName(rawCountry) : ""),
    countryCode: resolvedCountry?.code ?? "",
    startDate: "",
    endDate: "",
    latitude: null,
    longitude: null,
    manualStartDate: false,
  };
}

export function NewTripForm({
  initialDraft,
  lastTripProfile = null,
  variant = "button",
}: {
  initialDraft?: InitialTripDraft | null;
  lastTripProfile?: TripProfile | null;
  variant?: "button" | "pill";
} = {}) {
  const router = useRouter();
  const { recordAiOutcome } = useAiStatus();
  const initialDraftSignature = getDraftSignature(initialDraft);
  const hasPrefill = Boolean(initialDraftSignature);
  const [open, setOpen] = useState(hasPrefill);
  const [prefillActive, setPrefillActive] = useState(hasPrefill);
  const [step, setStep] = useState<1 | 2>(1);
  const [tripProfile, setTripProfile] = useState<TripProfile>(() => ({
    ...DEFAULT_TRIP_PROFILE,
    interests: [...DEFAULT_TRIP_PROFILE.interests],
  }));
  const [appliedLastStyle, setAppliedLastStyle] = useState(false);

  // Core trip fields (controlled so PDF extraction, autocomplete & Next Trip / Holiday Ideas CTA can pre-fill cleanly)
  const [title, setTitle] = useState(initialDraft?.title ?? "");
  const [legs, setLegs] = useState<TripLegDraft[]>(() => [
    buildPrefilledLeg(initialDraft),
  ]);
  const [status, setStatus] = useState<"planning" | "confirmed" | "completed">(
    "planning"
  );
  const [notes, setNotes] = useState(initialDraft?.notes ?? "");

  // Optional insurance & agency fields (populated by PDF or manually)
  const [insuranceProvider, setInsuranceProvider] = useState("");
  const [insurancePolicyNumber, setInsurancePolicyNumber] = useState("");
  const [insurancePhone, setInsurancePhone] = useState("");
  const [agencyName, setAgencyName] = useState("");
  const [agencyContact, setAgencyContact] = useState("");
  const [agencyPhone, setAgencyPhone] = useState("");
  const [showExtraWalletFields, setShowExtraWalletFields] = useState(false);

  // Extracted hotels & flights ready to be saved with the trip in 1 click
  const [extractedHotels, setExtractedHotels] = useState<
    ExtractedTripHotelDraft[]
  >([]);
  const [selectedHotelsByGroup, setSelectedHotelsByGroup] = useState<
    Record<string, number | null>
  >({});
  const [extractedFlights, setExtractedFlights] = useState<
    ExtractedTripFlightDraft[]
  >([]);

  // PDF upload + extraction state
  const [docType, setDocType] = useState<DocumentType>("itinerary_pdf");
  const [files, setFiles] = useState<File[]>([]);
  const [fileWarning, setFileWarning] = useState<string | null>(null);
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [extractSuccess, setExtractSuccess] = useState<string | null>(null);
  const [extractError, setExtractError] = useState<UiAiError | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [progressLabel, setProgressLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const submitLockRef = useRef(false);
  const extractLockRef = useRef(false);
  const formSectionRef = useRef<HTMLElement | null>(null);
  const lastAppliedDraftSigRef = useRef<string | null>(initialDraftSignature);
  const [, startTransition] = useTransition();

  const applyDraftAndOpen = useCallback((draft: InitialTripDraft) => {
    const signature = getDraftSignature(draft);
    if (!signature) return;

    lastAppliedDraftSigRef.current = signature;
    setTitle(draft.title?.trim() ?? "");
    setLegs([buildPrefilledLeg(draft)]);
    setNotes(draft.notes?.trim() ?? "");
    setStatus("planning");
    setStep(1);
    setError(null);
    setPrefillActive(true);
    setOpen(true);

    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        const prefersReducedMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;
        formSectionRef.current?.scrollIntoView({
          behavior: prefersReducedMotion ? "auto" : "smooth",
          block: "start",
        });
      });
    }
  }, []);

  useEffect(() => {
    if (!initialDraftSignature || !initialDraft) return;
    if (lastAppliedDraftSigRef.current === initialDraftSignature) return;
    applyDraftAndOpen(initialDraft);
  }, [initialDraft, initialDraftSignature, applyDraftAndOpen]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    function handleOpenNewTrip(event: Event) {
      const custom = event as CustomEvent<InitialTripDraft | undefined>;
      if (custom.detail) {
        applyDraftAndOpen(custom.detail);
      } else {
        setStep(1);
        setError(null);
        setOpen(true);
      }
    }

    window.addEventListener(OPEN_NEW_TRIP_EVENT, handleOpenNewTrip);
    return () => {
      window.removeEventListener(OPEN_NEW_TRIP_EVENT, handleOpenNewTrip);
    };
  }, [applyDraftAndOpen]);

  const dateInvalid = hasInvalidTripLegs(legs);

  async function addCandidateFiles(list: FileList | File[]) {
    setFileWarning(null);
    const arr = Array.from(list);
    const valid: File[] = [];
    const rejected: string[] = [];
    let firstErrorMessage: string | null = null;
    for (const f of arr) {
      const headerBytes = new Uint8Array(await f.slice(0, 5).arrayBuffer());
      const validation = validatePdfUpload(
        { size: f.size, name: f.name, mimeType: f.type },
        headerBytes
      );
      if (!validation.ok) {
        if (!firstErrorMessage) {
          firstErrorMessage = validation.message;
        }
        const reason =
          validation.code === "file_too_large"
            ? "máx. 5 MB"
            : validation.code === "empty_file"
              ? "arquivo vazio"
              : "não é um PDF válido";
        rejected.push(`${f.name} (${reason})`);
      } else {
        valid.push(f);
      }
    }
    if (valid.length > 0) {
      setFiles((prev) => {
        const existingKeys = new Set(prev.map((x) => `${x.name}:${x.size}`));
        const deduped = valid.filter(
          (x) => !existingKeys.has(`${x.name}:${x.size}`)
        );
        return [...prev, ...deduped];
      });
    }
    if (rejected.length > 0) {
      setFileWarning(`Arquivo(s) ignorado(s): ${rejected.join(", ")}.`);
    }
    return { valid, firstErrorMessage };
  }

  async function extractFromPdfFile(file: File) {
    if (extractLockRef.current) return;
    extractLockRef.current = true;
    setExtractingPdf(true);
    setExtractError(null);
    setExtractSuccess(null);

    try {
      const body = new FormData();
      body.append("file", file);

      const res = await fetch("/api/trips/extract-pdf", {
        method: "POST",
        body,
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        extracted?: ExtractedTripPdfData;
        usedMockAi?: boolean;
        error?: string;
        actionHint?: string;
        code?: string;
        needsSettings?: boolean;
      };

      if (!res.ok || !json.extracted) {
        recordAiOutcome({ ok: false, code: json.code });
        setExtractError({
          message:
            json.error ??
            "Não foi possível extrair os dados deste PDF automaticamente.",
          actionHint:
            json.actionHint ??
            "Complete os campos manualmente. O PDF continua anexado para salvar na viagem.",
          needsSettings: Boolean(json.needsSettings),
        });
        return;
      }

      recordAiOutcome({ ok: true, usedMockAi: Boolean(json.usedMockAi) });
      const data = json.extracted;

      if (data.title) setTitle(data.title);
      if (data.destination || data.country || data.startDate || data.endDate) {
        const resolvedCountry = resolveCountryFromNameOrCode(
          data.country ? resolvePortugueseCountryName(data.country) : ""
        );
        const extractedStart = data.startDate ?? "";
        const extractedEnd =
          data.endDate && extractedStart && data.endDate < extractedStart
            ? extractedStart
            : (data.endDate ?? "");
        setLegs((prev) => {
          const first = prev[0] ?? {
            city: "",
            country: "",
            countryCode: "",
            startDate: "",
            endDate: "",
            latitude: null,
            longitude: null,
            manualStartDate: false,
          };
          const updatedFirst: TripLegDraft = {
            ...first,
            city: data.destination || first.city,
            country:
              resolvedCountry?.name ??
              (data.country
                ? resolvePortugueseCountryName(data.country)
                : first.country),
            countryCode: resolvedCountry?.code ?? first.countryCode ?? "",
            startDate: extractedStart || first.startDate,
            endDate: extractedEnd || first.endDate,
          };
          return [updatedFirst, ...prev.slice(1)];
        });
      }
      if (data.notes) setNotes(data.notes);
      if (data.detectedDocType) setDocType(data.detectedDocType);

      const hasWalletExtras = Boolean(
        data.insuranceProvider ||
          data.insurancePolicyNumber ||
          data.insurancePhone ||
          data.agencyName ||
          data.agencyContact ||
          data.agencyPhone
      );
      if (data.insuranceProvider) setInsuranceProvider(data.insuranceProvider);
      if (data.insurancePolicyNumber) {
        setInsurancePolicyNumber(data.insurancePolicyNumber);
      }
      if (data.insurancePhone) setInsurancePhone(data.insurancePhone);
      if (data.agencyName) setAgencyName(data.agencyName);
      if (data.agencyContact) setAgencyContact(data.agencyContact);
      if (data.agencyPhone) setAgencyPhone(data.agencyPhone);
      if (hasWalletExtras) setShowExtraWalletFields(true);

      if (data.hotels.length > 0) {
        setExtractedHotels(data.hotels);
        setSelectedHotelsByGroup(
          buildDefaultExtractedHotelSelection(data.hotels)
        );
      }
      if (data.flights.length > 0) setExtractedFlights(data.flights);

      const parts: string[] = [];
      if (data.destination) parts.push(data.destination);
      if (data.hotels.length > 0) parts.push(`${data.hotels.length} hotel(is)`);
      if (data.flights.length > 0) parts.push(`${data.flights.length} voo(s)`);

      setExtractSuccess(
        parts.length > 0
          ? `Formulário pré-preenchido com "${file.name}" (${parts.join(" · ")}). Revise e confirme em 1 clique.`
          : `Leitura de "${file.name}" concluída. Complete os campos que faltaram e confirme.`
      );
    } catch {
      recordAiOutcome({ ok: false, code: "network" });
      setExtractError({
        message: "Falha de rede ao ler o PDF.",
        actionHint:
          "Você pode preencher os campos manualmente e o PDF ainda será enviado.",
      });
    } finally {
      setExtractingPdf(false);
      extractLockRef.current = false;
    }
  }

  async function handlePrefillPdfSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (selected.length > 0) {
      const { valid, firstErrorMessage } = await addCandidateFiles(selected);
      if (valid[0]) {
        void extractFromPdfFile(valid[0]);
      } else if (firstErrorMessage) {
        setExtractError({ message: firstErrorMessage });
      }
    }
  }

  async function handleAdditionalFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (selected.length > 0) {
      await addCandidateFiles(selected);
    }
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  }

  function closeForm() {
    setOpen(false);
    setPrefillActive(false);
    setStep(1);
    setError(null);
    lastAppliedDraftSigRef.current = null;
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("plan")) {
        url.searchParams.delete("plan");
        url.searchParams.delete("title");
        url.searchParams.delete("destination");
        url.searchParams.delete("country");
        url.searchParams.delete("notes");
        window.history.replaceState(null, "", url.pathname + url.search);
      }
    }
  }

  function validateStepOne(): string | null {
    if (title.trim().length < 2) {
      return "Informe o nome da viagem antes de avançar.";
    }
    for (let i = 0; i < legs.length; i += 1) {
      const leg = legs[i];
      if (leg.city.trim().length < 2) {
        return legs.length > 1
          ? `Informe a cidade da parada ${i + 1} antes de avançar.`
          : "Informe a cidade de destino antes de avançar.";
      }
      if (!leg.startDate || !leg.endDate) {
        return legs.length > 1
          ? `Informe as datas de chegada e saída da parada ${i + 1}.`
          : "Informe as datas de chegada e saída antes de avançar.";
      }
    }
    if (dateInvalid) {
      return "A data de término precisa ser igual ou posterior à data de início.";
    }
    return null;
  }

  function handleContinueToStepTwo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const validationError = validateStepOne();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setStep(2);
  }

  function applyLastTripStyle() {
    if (!lastTripProfile) return;
    setTripProfile({
      companions: lastTripProfile.companions,
      groupSize: lastTripProfile.groupSize,
      ageRange: lastTripProfile.ageRange ?? "",
      interests: [...(lastTripProfile.interests ?? [])],
      pace: lastTripProfile.pace,
      mobility: lastTripProfile.mobility ?? "moderate",
      dietary: lastTripProfile.dietary ?? "",
      notes: lastTripProfile.notes ?? "",
    });
    setAppliedLastStyle(true);
  }

  async function submitTrip(profileToSave: TripProfile | null) {
    if (submitLockRef.current) return;
    const validationError = validateStepOne();
    if (validationError) {
      setError(validationError);
      setStep(1);
      return;
    }
    submitLockRef.current = true;
    setError(null);
    setSubmitting(true);
    setProgressLabel("Criando viagem…");

    const cleanedLegs = legs.map((leg) => ({
      city: leg.city.trim(),
      country: leg.country.trim(),
      countryCode: (leg.countryCode ?? "").trim().toUpperCase(),
      startDate: leg.startDate.trim(),
      endDate: leg.endDate.trim(),
      latitude: leg.latitude ?? null,
      longitude: leg.longitude ?? null,
    }));
    const derived = deriveTripSummaryFromLegs(cleanedLegs);

    const formData = new FormData();
    formData.set("title", title.trim());
    formData.set("status", status);
    formData.set("tripLegs", JSON.stringify(cleanedLegs));
    formData.set("destination", derived.destination);
    formData.set("country", derived.country);
    formData.set("startDate", derived.startDate);
    formData.set("endDate", derived.endDate);
    formData.set("insuranceProvider", insuranceProvider);
    formData.set("insurancePolicyNumber", insurancePolicyNumber);
    formData.set("insurancePhone", insurancePhone);
    formData.set("agencyName", agencyName);
    formData.set("agencyContact", agencyContact);
    formData.set("agencyPhone", agencyPhone);
    formData.set("notes", notes);
    formData.set(
      "tripProfile",
      profileToSave ? JSON.stringify(profileToSave) : ""
    );

    const chosenHotels = pickSelectedExtractedHotels(
      extractedHotels,
      selectedHotelsByGroup
    );
    if (chosenHotels.length > 0 || extractedFlights.length > 0) {
      formData.set(
        "extractedExtras",
        JSON.stringify({
          hotels: chosenHotels,
          flights: extractedFlights,
        })
      );
    }

    try {
      const created = await createTripWithIdAction(formData);
      if (!created.ok || !created.tripId) {
        setError(created.error ?? "Não foi possível criar a viagem.");
        setSubmitting(false);
        setProgressLabel(null);
        submitLockRef.current = false;
        return;
      }

      let failedUploads = 0;
      if (files.length > 0) {
        for (let i = 0; i < files.length; i++) {
          setProgressLabel(`Salvando PDF ${i + 1} de ${files.length}…`);
          const body = new FormData();
          body.append("file", files[i]);
          body.append("docType", docType);
          try {
            const res = await fetch(`/api/trips/${created.tripId}/documents`, {
              method: "POST",
              body,
            });
            if (!res.ok) failedUploads += 1;
          } catch {
            failedUploads += 1;
          }
        }
      }

      const hasStructuredExtras =
        extractedHotels.length > 0 || extractedFlights.length > 0;
      const targetTab =
        files.length > 0 && !hasStructuredExtras ? "?tab=ai" : "";
      const warningParam =
        failedUploads > 0
          ? `${targetTab ? "&" : "?"}uploadWarning=${failedUploads}`
          : "";

      setProgressLabel("Abrindo viagem…");
      startTransition(() => {
        router.push(`/trips/${created.tripId}${targetTab}${warningParam}`);
        router.refresh();
      });
    } catch {
      setError(
        "Falha de rede ao criar viagem. Verifique sua conexão e tente novamente."
      );
      setSubmitting(false);
      setProgressLabel(null);
      submitLockRef.current = false;
    }
  }

  if (!open) {
    if (variant === "pill") {
      return (
        <button
          type="button"
          data-testid="open-new-trip-btn"
          onClick={() => setOpen(true)}
          className="vitrip-press flex min-h-[52px] w-full items-center gap-3 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-4 py-2.5 text-left shadow-[var(--vitrip-shadow-float)] transition-colors hover:border-[var(--vitrip-accent-ink)]"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--vitrip-accent)] text-white shadow-sm"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-[var(--vitrip-text)]">
              Nova viagem ou importar PDF
            </span>
            <span className="block truncate text-xs font-medium text-[var(--vitrip-muted)]">
              Criar manualmente ou extrair roteiro, voos e hotel
            </span>
          </span>
          <span
            aria-hidden="true"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]"
          >
            <FileUp className="h-4 w-4" />
          </span>
        </button>
      );
    }

    return (
      <button
        type="button"
        data-testid="open-new-trip-btn"
        onClick={() => setOpen(true)}
        className="vitrip-press inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--vitrip-accent)] px-4 text-sm font-bold text-white shadow-sm hover:bg-[var(--vitrip-accent-hover)]"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Nova Viagem
      </button>
    );
  }

  const stepOneSummary = deriveTripSummaryFromLegs(legs);

  return (
    <section
      ref={formSectionRef}
      aria-labelledby="new-trip-heading"
      data-testid="new-trip-form-section"
      className="vitrip-card w-full rounded-2xl p-5 sm:p-6"
    >
      {/* Step indicator */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <span
          data-testid="new-trip-step-badge"
          className="font-mono-spec rounded-full bg-[var(--vitrip-surface-low)] px-2.5 py-1 text-[11px] font-bold text-[var(--vitrip-accent-ink)]"
        >
          Passo {step} de 2
        </span>
        <div
          aria-hidden="true"
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--vitrip-surface-subtle)]"
        >
          <div
            className="h-full rounded-full bg-[var(--vitrip-accent)] transition-all duration-200"
            style={{ width: step === 1 ? "50%" : "100%" }}
          />
        </div>
        <button
          type="button"
          onClick={closeForm}
          className="vitrip-press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--vitrip-border)] text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)]"
          aria-label="Fechar formulário"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {step === 1 ? (
        <>
          <div>
            <h2
              id="new-trip-heading"
              className="font-display text-xl font-bold tracking-tight text-[var(--vitrip-text)]"
            >
              Para onde você vai?
            </h2>
            <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
              Cadastre uma cidade ou monte um roteiro com várias paradas.
            </p>
          </div>

          {prefillActive ? (
            <div
              role="status"
              data-testid="new-trip-prefill-banner"
              className="mt-3 rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-4 py-2.5 text-xs font-medium text-[var(--vitrip-success)]"
            >
              Destino preenchido automaticamente. Escolha as datas desejadas e avance.
            </div>
          ) : null}

          {/* Discrete optional PDF import shortcut */}
          <div className="mt-4 rounded-2xl border border-dashed border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--vitrip-surface-low)] text-[var(--vitrip-accent-ink)]"
                >
                  {extractingPdf ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileUp className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[var(--vitrip-text)]">
                    Tem um PDF da agência ou voucher?
                  </p>
                  <p className="truncate text-[11px] text-[var(--vitrip-muted)]">
                    Opcional: importar para preencher datas e hotéis
                  </p>
                </div>
              </div>

              <label
                data-testid="new-trip-pdf-prefill-label"
                className={`vitrip-press inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl px-3 text-xs font-bold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-low)] ${
                  extractingPdf ? "pointer-events-none opacity-70" : ""
                }`}
              >
                <span>{extractingPdf ? "Lendo…" : "Importar"}</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  disabled={extractingPdf}
                  data-testid="new-trip-pdf-prefill-input"
                  onChange={handlePrefillPdfSelect}
                  className="sr-only"
                />
              </label>
            </div>

            {extractSuccess ? (
              <div
                role="status"
                aria-live="polite"
                data-testid="pdf-prefill-success"
                className="mt-2.5 flex items-start gap-2 rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--vitrip-success)]"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{extractSuccess}</span>
              </div>
            ) : null}

            {extractError ? (
              <div className="mt-2.5">
                <AiErrorCallout error={extractError} />
              </div>
            ) : null}
          </div>

          <form onSubmit={handleContinueToStepTwo} className="mt-5 space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="title"
              className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              Nome da viagem *
            </label>
            <input
              id="title"
              name="title"
              required
              autoComplete="off"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Eurotrip 2027, Férias em Lisboa"
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="status"
              className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              Status
            </label>
            <select
              id="status"
              name="status"
              value={status}
              onChange={(e) =>
                setStatus(
                  e.target.value as "planning" | "confirmed" | "completed"
                )
              }
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
            >
              <option value="planning">Planejando</option>
              <option value="confirmed">Confirmada</option>
              <option value="completed">Concluída</option>
            </select>
          </div>
        </div>

        <TripLegsEditor
          legs={legs}
          onChange={setLegs}
          idPrefix="new-trip"
          disabled={submitting || extractingPdf}
          isNewTrip
        />

        {/* Review extracted hotels & flights before 1-click confirmation */}
        {extractedHotels.length > 0 || extractedFlights.length > 0 ? (
          <div
            data-testid="pdf-extracted-extras"
            className="space-y-3 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] p-4"
          >
            <p className="text-xs font-semibold text-[var(--vitrip-text)]">
              Itens detectados no PDF (serão adicionados automaticamente)
            </p>

            <PdfHotelPicker
              hotels={extractedHotels}
              selectedByGroup={selectedHotelsByGroup}
              onChangeSelection={setSelectedHotelsByGroup}
            />

            {extractedFlights.length > 0 ? (
              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                  <Plane className="h-3.5 w-3.5" aria-hidden="true" />
                  {extractedFlights.length} voo(s) detectado(s)
                </p>
                <ul className="divide-y divide-[var(--vitrip-divider)] rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)]">
                  {extractedFlights.map((f, idx) => (
                    <li
                      key={`${f.flightNumber}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 tabular-nums">
                        <p className="truncate font-semibold text-[var(--vitrip-text)]">
                          {f.airline} · {f.flightNumber} ({f.departureAirport} →{" "}
                          {f.arrivalAirport})
                        </p>
                        {f.departureAt || f.bookingReference ? (
                          <p className="truncate text-[var(--vitrip-muted)]">
                            {[f.departureAt, f.bookingReference]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        aria-label={`Remover voo ${f.flightNumber}`}
                        onClick={() =>
                          setExtractedFlights((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="vitrip-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-danger-bg)] hover:text-[var(--vitrip-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Optional insurance & agency disclosure (auto-opened when extracted from PDF) */}
        <details
          open={showExtraWalletFields}
          onToggle={(e) => setShowExtraWalletFields(e.currentTarget.open)}
          className="vitrip-disclosure group rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] px-4 py-2.5"
        >
          <summary className="flex min-h-9 cursor-pointer items-center justify-between text-xs font-semibold text-[var(--vitrip-text)]">
            <span>Seguro viagem e agência (opcional)</span>
            <ChevronDown
              className="h-4 w-4 text-[var(--vitrip-muted)] transition-transform duration-150 group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>

          <div className="mt-3 grid grid-cols-1 gap-3 pb-2 sm:grid-cols-3">
            <div>
              <label
                htmlFor="new-ins-provider"
                className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]"
              >
                Seguradora
              </label>
              <input
                id="new-ins-provider"
                name="insuranceProvider"
                value={insuranceProvider}
                onChange={(e) => setInsuranceProvider(e.target.value)}
                autoComplete="off"
                placeholder="Ex.: Assist Card…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="new-ins-policy"
                className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]"
              >
                Nº da apólice
              </label>
              <input
                id="new-ins-policy"
                name="insurancePolicyNumber"
                value={insurancePolicyNumber}
                onChange={(e) => setInsurancePolicyNumber(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder="Ex.: AC-998812…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="new-ins-phone"
                className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]"
              >
                Telefone seguro
              </label>
              <input
                id="new-ins-phone"
                name="insurancePhone"
                type="tel"
                value={insurancePhone}
                onChange={(e) => setInsurancePhone(e.target.value)}
                autoComplete="off"
                placeholder="Ex.: +55 11 4003-0000…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="new-agency-name"
                className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]"
              >
                Agência
              </label>
              <input
                id="new-agency-name"
                name="agencyName"
                value={agencyName}
                onChange={(e) => setAgencyName(e.target.value)}
                autoComplete="off"
                placeholder="Ex.: Horizonte Turismo…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="new-agency-contact"
                className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]"
              >
                Consultor(a)
              </label>
              <input
                id="new-agency-contact"
                name="agencyContact"
                value={agencyContact}
                onChange={(e) => setAgencyContact(e.target.value)}
                autoComplete="off"
                placeholder="Ex.: Marina…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="new-agency-phone"
                className="mb-1 block text-xs font-medium text-[var(--vitrip-muted)]"
              >
                WhatsApp/Tel agência
              </label>
              <input
                id="new-agency-phone"
                name="agencyPhone"
                type="tel"
                value={agencyPhone}
                onChange={(e) => setAgencyPhone(e.target.value)}
                autoComplete="off"
                placeholder="Ex.: +55 11 98888-0000…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
              />
            </div>
          </div>
        </details>

        {/* Attached PDFs to be persisted in Storage + RAG */}
        <div className="rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[var(--vitrip-text)]">
                PDFs que serão salvos na viagem ({files.length})
              </p>
              <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                Ficam guardados no cofre da viagem e disponíveis no chat inteligente.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocumentType)}
                aria-label="Tipo dos PDFs anexados"
                className="vitrip-input min-h-11 rounded-xl px-3 text-xs"
              >
                {(Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {DOCUMENT_TYPE_LABELS[key]}
                    </option>
                  )
                )}
              </select>
              <label className="vitrip-press inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Anexar outro PDF</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  multiple
                  onChange={handleAdditionalFiles}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {fileWarning ? (
            <p
              role="alert"
              className="mt-2.5 text-xs font-medium text-[var(--vitrip-warning)]"
            >
              {fileWarning}
            </p>
          ) : null}

          {files.length > 0 ? (
            <ul className="mt-3 space-y-1.5">
              {files.map((file, idx) => (
                <li
                  key={`${file.name}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] py-1 pr-1 pl-3 text-xs"
                >
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-[var(--vitrip-text)]">
                    <FileText
                      className="h-3.5 w-3.5 shrink-0 text-[var(--vitrip-accent-ink)]"
                      aria-hidden="true"
                    />
                    <span className="truncate">{file.name}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    aria-label={`Remover ${file.name}`}
                    className="vitrip-press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-danger-bg)] hover:text-[var(--vitrip-danger)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="notes"
            className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
          >
            Observações (opcional)
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Lembretes rápidos desta viagem…"
            className="vitrip-input w-full rounded-xl p-3 text-sm"
          />
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--vitrip-danger)]"
          >
            {error}
          </div>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={closeForm}
            className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] px-4 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting || extractingPdf || dateInvalid}
            data-testid="new-trip-next-step-btn"
            className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
          >
            <span>Continuar para o estilo</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
        </>
      ) : (
        <div className="space-y-5" data-testid="new-trip-step-2">
          <div>
            <h2
              id="new-trip-heading"
              className="font-display text-xl font-bold tracking-tight text-[var(--vitrip-text)]"
            >
              Qual é o estilo desta viagem?
            </h2>
            <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
              Essas escolhas ajustam o roteiro, os restaurantes e o ritmo dos passeios para este destino.
            </p>
          </div>

          {/* Trip summary pill from Step 1 */}
          <div className="rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] px-3.5 py-2.5 text-xs">
            <p className="font-bold text-[var(--vitrip-text)]">{title.trim()}</p>
            <p className="font-mono-spec mt-0.5 text-[var(--vitrip-muted)]">
              {stepOneSummary.destination}
              {stepOneSummary.startDate && stepOneSummary.endDate
                ? ` · ${formatTripDateRange(stepOneSummary.startDate, stepOneSummary.endDate)}`
                : ""}
            </p>
          </div>

          {/* 1-click reuse from last trip */}
          {lastTripProfile ? (
            <div className="rounded-2xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface-low)] p-3.5">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--vitrip-text)]">
                    <History
                      className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                      aria-hidden="true"
                    />
                    <span>Reaproveitar perfil anterior</span>
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[var(--vitrip-muted)]">
                    {formatTripProfileSummary(lastTripProfile)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={applyLastTripStyle}
                  data-testid="use-last-trip-profile-btn"
                  className="vitrip-press inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-[var(--vitrip-surface)] px-3.5 text-xs font-bold text-[var(--vitrip-accent-ink)] ring-1 ring-inset ring-[var(--vitrip-accent-ink)]/25 hover:bg-[var(--vitrip-accent-soft)] disabled:opacity-60"
                >
                  Usar estilo da última viagem
                </button>
              </div>
              {appliedLastStyle ? (
                <p
                  role="status"
                  className="mt-2 text-xs font-semibold text-[var(--vitrip-success)]"
                >
                  Estilo da última viagem aplicado. Você pode ajustar abaixo ou criar agora.
                </p>
              ) : null}
            </div>
          ) : null}

          <TripProfileEditor
            value={tripProfile}
            onChange={(next) => {
              setTripProfile(next);
              if (appliedLastStyle) setAppliedLastStyle(false);
            }}
            disabled={submitting}
            idPrefix="new-trip-profile"
          />

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--vitrip-danger)]"
            >
              {error}
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2 border-t border-[var(--vitrip-divider)] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setError(null);
                setStep(1);
              }}
              data-testid="new-trip-back-step-btn"
              className="vitrip-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] px-4 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] disabled:opacity-60"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Voltar</span>
            </button>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitTrip(null)}
                data-testid="skip-trip-profile-btn"
                className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-4 text-xs font-bold text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-low)] hover:text-[var(--vitrip-text)] disabled:opacity-60"
              >
                Pular por agora e preencher depois
              </button>
              <button
                type="button"
                disabled={submitting}
                aria-busy={submitting}
                onClick={() => void submitTrip(tripProfile)}
                data-testid="create-trip-submit-btn"
                className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
              >
                {progressLabel ??
                  (files.length > 0
                    ? "Confirmar e criar viagem"
                    : "Criar viagem")}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
