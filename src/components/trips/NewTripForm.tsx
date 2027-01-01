"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  FileText,
  FileUp,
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
import {
  buildDefaultExtractedHotelSelection,
  pickSelectedExtractedHotels,
} from "@/domain/trip";
import { createTripWithIdAction } from "@/app/trips/actions";
import {
  AiErrorCallout,
  type UiAiError,
} from "@/components/ai/AiErrorCallout";
import { useAiStatus } from "@/components/ai/AiStatusProvider";
import { CountryCombobox } from "@/components/ui/CountryCombobox";
import {
  PlaceAutocomplete,
  type PlacePick,
} from "@/components/ui/PlaceAutocomplete";
import { PdfHotelPicker } from "@/components/wallet/PdfHotelPicker";

export interface InitialTripDraft {
  title?: string;
  destination?: string;
  country?: string;
  notes?: string;
}

export function NewTripForm({
  initialDraft,
  variant = "button",
}: {
  initialDraft?: InitialTripDraft | null;
  variant?: "button" | "pill";
} = {}) {
  const router = useRouter();
  const { recordAiOutcome } = useAiStatus();
  const hasPrefill = Boolean(
    initialDraft &&
      (initialDraft.title ||
        initialDraft.destination ||
        initialDraft.country ||
        initialDraft.notes)
  );
  const [open, setOpen] = useState(hasPrefill);

  // Core trip fields (controlled so PDF extraction, autocomplete & Next Trip CTA can pre-fill cleanly)
  const [title, setTitle] = useState(initialDraft?.title ?? "");
  const [destination, setDestination] = useState(
    initialDraft?.destination ?? ""
  );
  const [country, setCountry] = useState(initialDraft?.country ?? "");
  const [status, setStatus] = useState<"planning" | "confirmed" | "completed">(
    "planning"
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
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
  const [, startTransition] = useTransition();

  const dateInvalid = Boolean(startDate && endDate && endDate < startDate);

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
            "Complete os campos manualmente — o PDF continua anexado para salvar na viagem.",
          needsSettings: Boolean(json.needsSettings),
        });
        return;
      }

      recordAiOutcome({ ok: true, usedMockAi: Boolean(json.usedMockAi) });
      const data = json.extracted;

      if (data.title) setTitle(data.title);
      if (data.destination) setDestination(data.destination);
      if (data.country) {
        setCountry(resolvePortugueseCountryName(data.country));
      }
      if (data.startDate) setStartDate(data.startDate);
      if (data.endDate) {
        setEndDate(
          data.startDate && data.endDate < data.startDate
            ? data.startDate
            : data.endDate
        );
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

  function handleDestinationPick(place: PlacePick) {
    if (place.country && !country.trim()) {
      setCountry(resolvePortugueseCountryName(place.country));
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitLockRef.current) return;
    if (dateInvalid) {
      setError(
        "A data de término precisa ser igual ou posterior à data de início."
      );
      return;
    }
    submitLockRef.current = true;
    setError(null);
    setSubmitting(true);
    setProgressLabel("Criando viagem…");

    const formData = new FormData(e.currentTarget);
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

  return (
    <section
      aria-labelledby="new-trip-heading"
      className="vitrip-card w-full rounded-2xl p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="new-trip-heading"
          className="text-lg font-semibold tracking-tight text-[var(--vitrip-text)]"
        >
          Nova viagem
        </h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--vitrip-border)] text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)]"
          aria-label="Fechar formulário"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {hasPrefill ? (
        <div
          role="status"
          className="mt-3 rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-4 py-2.5 text-xs font-medium text-[var(--vitrip-success)]"
        >
          Destino pré-preenchido a partir de Próxima Viagem — escolha as datas desejadas e salve quando quiser.
        </div>
      ) : null}

      {/* Fast-track: auto-fill entire trip form from PDF */}
      <div className="mt-4 rounded-xl border border-dashed border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface-tint)] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--vitrip-text)]">
              Preencher automaticamente com um PDF
            </p>
            <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
              Envie um roteiro de agência, passagem ou voucher de hotel — a IA preenche os campos para você revisar.
            </p>
          </div>

          <label
            data-testid="new-trip-pdf-prefill-label"
            className={`vitrip-press inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] ${
              extractingPdf ? "pointer-events-none opacity-70" : ""
            }`}
          >
            {extractingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileUp className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {extractingPdf ? "Lendo PDF…" : "Importar dados de PDF"}
            </span>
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
            className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--vitrip-success)]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{extractSuccess}</span>
          </div>
        ) : null}

        {extractError ? (
          <div className="mt-3">
            <AiErrorCallout error={extractError} />
          </div>
        ) : null}
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="title"
              className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              Título da viagem *
            </label>
            <input
              id="title"
              name="title"
              required
              autoComplete="off"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Férias Europa 2026…"
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="destination"
              className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              Cidade / Destino *
            </label>
            <PlaceAutocomplete
              id="destination"
              name="destination"
              mode="city"
              required
              value={destination}
              countryHint={country}
              onChange={setDestination}
              onSelect={handleDestinationPick}
              placeholder="Ex.: Lisboa, Paris, Tóquio…"
              testId="new-trip-destination-input"
            />
          </div>

          <div>
            <label
              htmlFor="country"
              className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              País
            </label>
            <CountryCombobox
              id="country"
              name="country"
              value={country}
              onChange={setCountry}
              placeholder="Pesquisar país (ex.: Portugal)…"
              testId="new-trip-country-input"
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

          <div>
            <label
              htmlFor="startDate"
              className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              Data de início *
            </label>
            <input
              id="startDate"
              name="startDate"
              type="date"
              required
              value={startDate}
              onChange={(e) => {
                const nextStart = e.target.value;
                setStartDate(nextStart);
                if (endDate && nextStart && endDate < nextStart) {
                  setEndDate(nextStart);
                }
              }}
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm tabular-nums"
            />
          </div>

          <div>
            <label
              htmlFor="endDate"
              className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              Data de término *
            </label>
            <input
              id="endDate"
              name="endDate"
              type="date"
              required
              min={startDate || undefined}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-invalid={dateInvalid}
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm tabular-nums"
            />
            {dateInvalid ? (
              <p
                role="alert"
                className="mt-1 text-xs font-medium text-[var(--vitrip-danger)]"
              >
                A data de término deve ser igual ou posterior à data de início.
              </p>
            ) : null}
          </div>
        </div>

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
            onClick={() => setOpen(false)}
            className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] px-4 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting || extractingPdf || dateInvalid}
            aria-busy={submitting}
            data-testid="create-trip-submit-btn"
            className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
          >
            {progressLabel ??
              (files.length > 0
                ? "Confirmar e criar viagem"
                : "Criar viagem")}
          </button>
        </div>
      </form>
    </section>
  );
}
