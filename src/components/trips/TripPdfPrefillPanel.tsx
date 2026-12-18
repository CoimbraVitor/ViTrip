"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  FileUp,
  Loader2,
  Plane,
  X,
} from "lucide-react";
import type { ExtractedTripPdfData } from "@/domain/ai";
import { resolvePortugueseCountryName } from "@/domain/countries";
import type { TripWithDetails } from "@/domain/trip";
import { applyTripPdfExtractionAction } from "@/app/trips/actions";
import {
  AiErrorCallout,
  type UiAiError,
} from "@/components/ai/AiErrorCallout";
import { useAiStatus } from "@/components/ai/AiStatusProvider";

interface TripPdfPrefillPanelProps {
  trip: TripWithDetails;
  onClose: () => void;
  onApplied?: (message: string) => void;
}

export function TripPdfPrefillPanel({
  trip,
  onClose,
  onApplied,
}: TripPdfPrefillPanelProps) {
  const router = useRouter();
  const { recordAiOutcome } = useAiStatus();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [applying, setApplying] = useState(false);
  const [extracted, setExtracted] = useState<ExtractedTripPdfData | null>(null);
  const [error, setError] = useState<UiAiError | null>(null);

  // Editable review state
  const [applyTripMeta, setApplyTripMeta] = useState(true);
  const [applyHotels, setApplyHotels] = useState(true);
  const [applyFlights, setApplyFlights] = useState(true);
  const [title, setTitle] = useState(trip.title);
  const [destination, setDestination] = useState(trip.destination);
  const [country, setCountry] = useState(trip.country);
  const [startDate, setStartDate] = useState(trip.startDate);
  const [endDate, setEndDate] = useState(trip.endDate);
  const [notes, setNotes] = useState("");

  const lockRef = useRef(false);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || lockRef.current) return;

    const isPdf =
      file.name.toLowerCase().endsWith(".pdf") ||
      file.type === "application/pdf";
    if (!isPdf) {
      setError({ message: "Envie apenas arquivos em formato PDF." });
      return;
    }

    lockRef.current = true;
    setSelectedFile(file);
    setExtracted(null);
    setError(null);
    setExtracting(true);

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
        setError({
          message:
            json.error ?? "Não foi possível extrair os dados deste PDF.",
          actionHint:
            json.actionHint ??
            "Você ainda pode salvar o PDF na aba IA & Docs ou editar manualmente.",
          needsSettings: Boolean(json.needsSettings),
        });
        return;
      }

      recordAiOutcome({ ok: true, usedMockAi: Boolean(json.usedMockAi) });
      const data = json.extracted;
      setExtracted(data);
      if (data.title) setTitle(data.title);
      if (data.destination) setDestination(data.destination);
      if (data.country) setCountry(resolvePortugueseCountryName(data.country));
      if (data.startDate) setStartDate(data.startDate);
      if (data.endDate) setEndDate(data.endDate);
      if (data.notes) setNotes(data.notes);
      setApplyHotels(data.hotels.length > 0);
      setApplyFlights(data.flights.length > 0);
    } catch {
      recordAiOutcome({ ok: false, code: "network" });
      setError({
        message: "Falha de rede ao ler o PDF.",
        actionHint: "Verifique sua conexão e tente novamente.",
      });
    } finally {
      setExtracting(false);
      lockRef.current = false;
    }
  }

  async function handleConfirmApply() {
    if (!extracted || applying) return;
    setApplying(true);
    setError(null);

    try {
      const result = await applyTripPdfExtractionAction(trip.id, {
        updateTripFields: applyTripMeta,
        title,
        destination,
        country,
        startDate,
        endDate,
        insuranceProvider: extracted.insuranceProvider ?? undefined,
        insurancePolicyNumber: extracted.insurancePolicyNumber ?? undefined,
        insurancePhone: extracted.insurancePhone ?? undefined,
        agencyName: extracted.agencyName ?? undefined,
        agencyContact: extracted.agencyContact ?? undefined,
        agencyPhone: extracted.agencyPhone ?? undefined,
        notes,
        addHotels: applyHotels ? extracted.hotels : [],
        addFlights: applyFlights ? extracted.flights : [],
      });

      if (!result.ok) {
        setError({
          message: result.error ?? "Não foi possível aplicar os dados.",
        });
        setApplying(false);
        return;
      }

      // Also persist the PDF in Storage & RAG so it remains searchable
      if (selectedFile) {
        const docBody = new FormData();
        docBody.append("file", selectedFile);
        docBody.append("docType", extracted.detectedDocType || "itinerary_pdf");
        await fetch(`/api/trips/${trip.id}/documents`, {
          method: "POST",
          body: docBody,
        }).catch(() => {});
      }

      const summaryParts: string[] = [];
      if (applyTripMeta) summaryParts.push("dados da viagem atualizados");
      if (result.addedHotels > 0) {
        summaryParts.push(`${result.addedHotels} hotel(is) adicionado(s)`);
      }
      if (result.addedFlights > 0) {
        summaryParts.push(`${result.addedFlights} voo(s) adicionado(s)`);
      }

      onApplied?.(
        `PDF importado com sucesso (${summaryParts.join(" · ") || "arquivo salvo"}).`
      );
      router.refresh();
      onClose();
    } catch {
      setError({
        message: "Erro ao salvar os dados extraídos.",
        actionHint: "Tente novamente em alguns segundos.",
      });
      setApplying(false);
    }
  }

  return (
    <section
      aria-labelledby="pdf-prefill-panel-heading"
      data-testid="trip-pdf-prefill-panel"
      className="vitrip-card vitrip-sheet-enter mt-4 rounded-2xl p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2
            id="pdf-prefill-panel-heading"
            className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]"
          >
            Preencher viagem a partir de PDF
          </h2>
          <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
            Suba uma passagem, voucher ou roteiro da agência para atualizar a carteira e guardar o PDF nos documentos.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar importação de PDF"
          className="vitrip-press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--vitrip-border)] text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label
          className={`vitrip-press inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] ${
            extracting ? "pointer-events-none opacity-70" : ""
          }`}
        >
          {extracting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <FileUp className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {extracting
              ? "Extraindo dados do PDF…"
              : selectedFile
                ? "Escolher outro PDF"
                : "Selecionar PDF"}
          </span>
          <input
            type="file"
            accept="application/pdf,.pdf"
            disabled={extracting}
            data-testid="trip-detail-pdf-prefill-input"
            onChange={handleFileSelect}
            className="sr-only"
          />
        </label>

        {selectedFile ? (
          <span className="truncate text-xs font-medium text-[var(--vitrip-muted)]">
            {selectedFile.name}
          </span>
        ) : null}
      </div>

      {error ? (
        <div className="mt-3">
          <AiErrorCallout error={error} />
        </div>
      ) : null}

      {extracted ? (
        <div className="mt-4 space-y-4 border-t border-[var(--vitrip-divider)] pt-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--vitrip-success)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Revise o que deseja aplicar nesta viagem:</span>
          </div>

          <label className="flex min-h-10 cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--vitrip-text)]">
            <input
              type="checkbox"
              checked={applyTripMeta}
              onChange={(e) => setApplyTripMeta(e.target.checked)}
              className="h-4 w-4 accent-[var(--vitrip-accent)]"
            />
            Atualizar dados principais, seguro e agência
          </label>

          {applyTripMeta ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--vitrip-muted)]">
                  Título
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--vitrip-muted)]">
                  Destino
                </label>
                <input
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--vitrip-muted)]">
                  País
                </label>
                <input
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--vitrip-muted)]">
                  Início
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--vitrip-muted)]">
                  Término
                </label>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--vitrip-muted)]">
                  Seguro / Agência detectados
                </label>
                <p className="vitrip-input flex min-h-11 items-center truncate rounded-xl px-3 text-xs text-[var(--vitrip-muted)]">
                  {[extracted.insuranceProvider, extracted.agencyName]
                    .filter(Boolean)
                    .join(" · ") || "Nenhum novo dado"}
                </p>
              </div>
            </div>
          ) : null}

          {extracted.hotels.length > 0 ? (
            <div className="space-y-1.5">
              <label className="flex min-h-10 cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--vitrip-text)]">
                <input
                  type="checkbox"
                  checked={applyHotels}
                  onChange={(e) => setApplyHotels(e.target.checked)}
                  className="h-4 w-4 accent-[var(--vitrip-accent)]"
                />
                <Building2
                  className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                  aria-hidden="true"
                />
                Adicionar {extracted.hotels.length} hotel(is) encontrado(s)
              </label>
              <ul className="divide-y divide-[var(--vitrip-divider)] rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] text-xs">
                {extracted.hotels.map((h, idx) => (
                  <li key={`${h.hotelName}-${idx}`} className="px-3 py-2">
                    <span className="font-semibold text-[var(--vitrip-text)]">
                      {h.hotelName}
                    </span>
                    {h.city ? (
                      <span className="text-[var(--vitrip-accent-ink)]">
                        {" "}
                        · {h.city}
                      </span>
                    ) : null}
                    {h.address ? (
                      <span className="text-[var(--vitrip-muted)]">
                        {" "}
                        · {h.address}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {extracted.flights.length > 0 ? (
            <div className="space-y-1.5">
              <label className="flex min-h-10 cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--vitrip-text)]">
                <input
                  type="checkbox"
                  checked={applyFlights}
                  onChange={(e) => setApplyFlights(e.target.checked)}
                  className="h-4 w-4 accent-[var(--vitrip-accent)]"
                />
                <Plane
                  className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                  aria-hidden="true"
                />
                Adicionar {extracted.flights.length} voo(s) encontrado(s)
              </label>
              <ul className="divide-y divide-[var(--vitrip-divider)] rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] text-xs tabular-nums">
                {extracted.flights.map((f, idx) => (
                  <li key={`${f.flightNumber}-${idx}`} className="px-3 py-2">
                    <span className="font-semibold text-[var(--vitrip-text)]">
                      {f.airline} {f.flightNumber}
                    </span>{" "}
                    <span className="text-[var(--vitrip-muted)]">
                      ({f.departureAirport} → {f.arrivalAirport})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={applying}
              onClick={onClose}
              className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] px-4 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={applying}
              aria-busy={applying}
              data-testid="apply-pdf-extraction-btn"
              onClick={handleConfirmApply}
              className="vitrip-press inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
            >
              {applying ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              {applying ? "Aplicando…" : "Aplicar na viagem e salvar PDF"}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
