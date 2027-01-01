"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Car,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CloudSun,
  Compass,
  ExternalLink,
  Loader2,
  Luggage,
  MapPin,
  Plane,
  Plus,
  RotateCcw,
  Route,
  Ticket,
  X,
} from "lucide-react";
import type { TripEditorialSummary } from "@/domain/ai";
import {
  aggregateCountryEssentials,
  extractTripCountries,
} from "@/domain/country-essentials";
import {
  PACKING_CATEGORY_LABELS,
  buildInitialPackingSuggestions,
  buildInitialReservationSuggestions,
  buildWeatherNoticeSummary,
  formatRouteDistanceKm,
  formatRouteDuration,
  type EssentialsDayLike,
  type LoadedTripEssentials,
  type PackingCategory,
  type PackingItem,
  type ReservationStatus,
  type TripReservation,
  type TripRouteSegment,
} from "@/domain/essentials";
import { pluralize } from "@/domain/format";
import type { TripWeatherSnapshot } from "@/domain/travel-pulse";
import { formatTripDateRange, type TripLeg } from "@/domain/trip";
import {
  createPackingItemAction,
  createReservationAction,
  deletePackingItemAction,
  deleteReservationAction,
  markEssentialsNoticesReadAction,
  seedPackingItemsAction,
  seedReservationsAction,
  togglePackingItemAction,
  updateReservationStatusAction,
} from "@/app/trips/essentials-actions";
import {
  AiErrorCallout,
  type UiAiError,
} from "@/components/ai/AiErrorCallout";
import { TripWeatherCard } from "@/components/pulse/TripWeatherCard";
import { CountryFlag } from "@/components/ui/CountryFlag";

type PackingFilter = "all" | PackingCategory;

interface LocalEssentialsSnapshot {
  packingItems?: PackingItem[];
  packingSeeded?: boolean;
  reservations?: TripReservation[];
  reservationsSeeded?: boolean;
  noticesReadAt?: string | null;
}

function getLocalStorageKey(tripId: string): string {
  return `vitrip:essentials:v1:${tripId}`;
}

function readLocalSnapshot(tripId: string): LocalEssentialsSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getLocalStorageKey(tripId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalEssentialsSnapshot;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeLocalSnapshot(tripId: string, snapshot: LocalEssentialsSnapshot) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      getLocalStorageKey(tripId),
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore storage quota / private mode failures
  }
}

const PACKING_FILTER_OPTIONS: ReadonlyArray<{
  id: PackingFilter;
  label: string;
}> = [
  { id: "all", label: "Tudo" },
  { id: "documents", label: "Documentos" },
  { id: "clothes", label: "Roupas" },
  { id: "electronics", label: "Eletrônicos" },
  { id: "other", label: "Outros" },
];

export interface TripEssentialsTabProps {
  mode: "auth" | "demo";
  tripId: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  tripLegs?: readonly TripLeg[] | null;
  hasHotel: boolean;
  hasInsurance?: boolean;
  days: readonly EssentialsDayLike[];
  summary: TripEditorialSummary | null;
  weather?: TripWeatherSnapshot | null;
  routeSegments: readonly TripRouteSegment[];
  initialEssentials?: LoadedTripEssentials;
  noticesRead: boolean;
  onNoticesReadChange?: (read: boolean) => void;
  generating?: boolean;
  generateError?: UiAiError | null;
  generateNote?: string | null;
  onGenerate?: () => void;
  onOpenMapDay?: (dayNumber: number) => void;
  onAddHotel?: () => void;
}

export function TripEssentialsTab({
  mode,
  tripId,
  destination,
  country,
  startDate,
  endDate,
  tripLegs = null,
  hasHotel,
  hasInsurance = false,
  days,
  summary,
  weather = null,
  routeSegments,
  initialEssentials,
  noticesRead,
  onNoticesReadChange,
  generating = false,
  generateError = null,
  generateNote = null,
  onGenerate,
  onOpenMapDay,
  onAddHotel,
}: TripEssentialsTabProps) {
  const countries = useMemo(
    () => extractTripCountries({ country, tripLegs }),
    [country, tripLegs]
  );
  const aggregatedCountries = useMemo(
    () => aggregateCountryEssentials(countries),
    [countries]
  );
  const weatherNotice = useMemo(
    () => buildWeatherNoticeSummary(weather),
    [weather]
  );

  const hasAnyNoticeContent =
    aggregatedCountries.countries.length > 0 || Boolean(weatherNotice);

  const defaultPackingItems = useMemo<PackingItem[]>(() => {
    const suggestions = buildInitialPackingSuggestions({
      countries,
      weather,
      startDate,
      endDate,
      hasInsurance,
    });
    const now = "1970-01-01T00:00:00.000Z";
    return suggestions.map((s, idx) => ({
      id: `draft-pack-${idx}`,
      tripId,
      label: s.label,
      category: s.category,
      packed: false,
      createdAt: now,
    }));
  }, [countries, weather, startDate, endDate, hasInsurance, tripId]);

  const defaultReservations = useMemo<TripReservation[]>(() => {
    const suggestions = buildInitialReservationSuggestions({
      days,
      destination,
      country,
    });
    const now = "1970-01-01T00:00:00.000Z";
    return suggestions.map((s, idx) => ({
      id: `draft-res-${idx}`,
      tripId,
      title: s.title,
      subtitle: s.subtitle,
      url: s.url,
      status: "pending",
      createdAt: now,
    }));
  }, [days, destination, country, tripId]);

  const hasServerPacking = (initialEssentials?.packingItems.length ?? 0) > 0;
  const hasServerReservations =
    (initialEssentials?.reservations.length ?? 0) > 0;

  const [packingItems, setPackingItems] = useState<PackingItem[]>(() =>
    hasServerPacking ? initialEssentials!.packingItems : defaultPackingItems
  );
  const [packingSeeded, setPackingSeeded] = useState<boolean>(hasServerPacking);
  const [packingFilter, setPackingFilter] = useState<PackingFilter>("all");
  const [showAddPacking, setShowAddPacking] = useState(false);
  const [newPackingLabel, setNewPackingLabel] = useState("");
  const [newPackingCategory, setNewPackingCategory] =
    useState<PackingCategory>("clothes");

  const [reservations, setReservations] = useState<TripReservation[]>(() =>
    hasServerReservations
      ? initialEssentials!.reservations
      : defaultReservations
  );
  const [reservationsSeeded, setReservationsSeeded] = useState<boolean>(
    hasServerReservations
  );
  const [showAddReservation, setShowAddReservation] = useState(false);
  const [newResTitle, setNewResTitle] = useState("");
  const [newResSubtitle, setNewResSubtitle] = useState("");
  const [newResUrl, setNewResUrl] = useState("");

  const [reviewingNotices, setReviewingNotices] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const hydratedRef = useRef(false);

  // Hydrate from localStorage fallback when remote migration is pending or notices were read locally
  useEffect(() => {
    if (mode !== "auth" || hydratedRef.current) return;
    hydratedRef.current = true;

    const local = readLocalSnapshot(tripId);
    if (!local) return;

    const persistenceMissing = initialEssentials?.persistenceAvailable === false;

    if (persistenceMissing && local.packingSeeded && Array.isArray(local.packingItems)) {
      setPackingItems(local.packingItems);
      setPackingSeeded(true);
    }
    if (
      persistenceMissing &&
      local.reservationsSeeded &&
      Array.isArray(local.reservations)
    ) {
      setReservations(local.reservations);
      setReservationsSeeded(true);
    }
    if (local.noticesReadAt && !noticesRead) {
      onNoticesReadChange?.(true);
    }
  }, [mode, tripId, initialEssentials, noticesRead, onNoticesReadChange]);

  function saveLocal(partial: Partial<LocalEssentialsSnapshot>) {
    if (mode !== "auth") return;
    const prev = readLocalSnapshot(tripId) ?? {};
    writeLocalSnapshot(tripId, { ...prev, ...partial });
  }

  // --- Notices: Mark as read ---
  async function handleMarkNoticesRead() {
    setErrorMessage(null);
    setReviewingNotices(false);
    onNoticesReadChange?.(true);

    if (mode === "demo") return;

    const nowIso = new Date().toISOString();
    saveLocal({ noticesReadAt: nowIso });
    const res = await markEssentialsNoticesReadAction({ tripId });
    if (!res.ok && res.error) {
      setErrorMessage(res.error);
    }
  }

  // --- Packing List CRUD ---
  async function persistPackingSeed(nextItems: PackingItem[]) {
    setPackingItems(nextItems);
    setPackingSeeded(true);
    if (mode === "demo") return;

    setBusyAction(true);
    try {
      const res = await seedPackingItemsAction({
        tripId,
        items: nextItems.map((it) => ({
          label: it.label,
          category: it.category,
          packed: it.packed,
        })),
      });
      if (!res.ok) {
        setErrorMessage(res.error ?? "Não foi possível salvar a lista de mala.");
        return;
      }
      setPackingItems(res.items);
      if (!res.persisted) {
        saveLocal({ packingItems: res.items, packingSeeded: true });
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleTogglePacking(item: PackingItem) {
    setErrorMessage(null);
    const nextPacked = !item.packed;
    const nextItems = packingItems.map((it) =>
      it.id === item.id ? { ...it, packed: nextPacked } : it
    );

    if (mode === "demo") {
      setPackingItems(nextItems);
      return;
    }

    if (!packingSeeded || item.id.startsWith("draft-")) {
      await persistPackingSeed(nextItems);
      return;
    }

    setPackingItems(nextItems);
    const res = await togglePackingItemAction({
      tripId,
      itemId: item.id,
      packed: nextPacked,
    });
    if (!res.ok) {
      setPackingItems(packingItems);
      setErrorMessage(res.error ?? "Não foi possível atualizar o item.");
    } else if (!res.persisted) {
      saveLocal({ packingItems: nextItems, packingSeeded: true });
    }
  }

  async function handleDeletePacking(item: PackingItem) {
    setErrorMessage(null);
    const nextItems = packingItems.filter((it) => it.id !== item.id);

    if (mode === "demo") {
      setPackingItems(nextItems);
      return;
    }

    if (!packingSeeded || item.id.startsWith("draft-")) {
      if (nextItems.length === 0) {
        setPackingItems([]);
        setPackingSeeded(true);
        saveLocal({ packingItems: [], packingSeeded: true });
        return;
      }
      await persistPackingSeed(nextItems);
      return;
    }

    setPackingItems(nextItems);
    const res = await deletePackingItemAction({ tripId, itemId: item.id });
    if (!res.ok) {
      setPackingItems(packingItems);
      setErrorMessage(res.error ?? "Não foi possível remover o item.");
    } else if (!res.persisted) {
      saveLocal({ packingItems: nextItems, packingSeeded: true });
    }
  }

  async function handleAddPackingSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const label = newPackingLabel.trim();
    if (!label) return;
    setErrorMessage(null);

    const draftItem: PackingItem = {
      id: `local-pack-${Date.now()}`,
      tripId,
      label,
      category: newPackingCategory,
      packed: false,
      createdAt: new Date().toISOString(),
    };

    setNewPackingLabel("");
    setShowAddPacking(false);

    if (mode === "demo") {
      setPackingItems((prev) => [...prev, draftItem]);
      return;
    }

    if (!packingSeeded) {
      await persistPackingSeed([...packingItems, draftItem]);
      return;
    }

    setPackingItems((prev) => [...prev, draftItem]);
    const res = await createPackingItemAction({
      tripId,
      label,
      category: newPackingCategory,
    });
    if (!res.ok || !res.item) {
      setPackingItems((prev) => prev.filter((it) => it.id !== draftItem.id));
      setErrorMessage(res.error ?? "Não foi possível adicionar o item.");
      return;
    }
    const created = res.item;
    setPackingItems((prev) => {
      const updated = prev.map((it) => (it.id === draftItem.id ? created : it));
      if (!res.persisted) {
        saveLocal({ packingItems: updated, packingSeeded: true });
      }
      return updated;
    });
  }

  async function handleRestoreSuggestedPacking() {
    setErrorMessage(null);
    if (mode === "demo") {
      setPackingItems(defaultPackingItems);
      return;
    }
    await persistPackingSeed(defaultPackingItems);
  }

  // --- Reservations CRUD ---
  async function persistReservationsSeed(nextList: TripReservation[]) {
    setReservations(nextList);
    setReservationsSeeded(true);
    if (mode === "demo") return;

    setBusyAction(true);
    try {
      const res = await seedReservationsAction({
        tripId,
        items: nextList.map((r) => ({
          title: r.title,
          subtitle: r.subtitle,
          url: r.url,
          status: r.status,
        })),
      });
      if (!res.ok) {
        setErrorMessage(res.error ?? "Não foi possível salvar as reservas.");
        return;
      }
      setReservations(res.reservations);
      if (!res.persisted) {
        saveLocal({ reservations: res.reservations, reservationsSeeded: true });
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleToggleReservationStatus(item: TripReservation) {
    setErrorMessage(null);
    const nextStatus: ReservationStatus =
      item.status === "reserved" ? "pending" : "reserved";
    const nextList = reservations.map((r) =>
      r.id === item.id ? { ...r, status: nextStatus } : r
    );

    if (mode === "demo") {
      setReservations(nextList);
      return;
    }

    if (!reservationsSeeded || item.id.startsWith("draft-")) {
      await persistReservationsSeed(nextList);
      return;
    }

    setReservations(nextList);
    const res = await updateReservationStatusAction({
      tripId,
      reservationId: item.id,
      status: nextStatus,
    });
    if (!res.ok) {
      setReservations(reservations);
      setErrorMessage(res.error ?? "Não foi possível atualizar a reserva.");
    } else if (!res.persisted) {
      saveLocal({ reservations: nextList, reservationsSeeded: true });
    }
  }

  async function handleDeleteReservation(item: TripReservation) {
    setErrorMessage(null);
    const nextList = reservations.filter((r) => r.id !== item.id);

    if (mode === "demo") {
      setReservations(nextList);
      return;
    }

    if (!reservationsSeeded || item.id.startsWith("draft-")) {
      if (nextList.length === 0) {
        setReservations([]);
        setReservationsSeeded(true);
        saveLocal({ reservations: [], reservationsSeeded: true });
        return;
      }
      await persistReservationsSeed(nextList);
      return;
    }

    setReservations(nextList);
    const res = await deleteReservationAction({
      tripId,
      reservationId: item.id,
    });
    if (!res.ok) {
      setReservations(reservations);
      setErrorMessage(res.error ?? "Não foi possível remover a reserva.");
    } else if (!res.persisted) {
      saveLocal({ reservations: nextList, reservationsSeeded: true });
    }
  }

  async function handleAddReservationSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    const title = newResTitle.trim();
    if (!title) return;
    setErrorMessage(null);

    const cleanSubtitle = newResSubtitle.trim() || null;
    const cleanUrl = newResUrl.trim() || null;

    if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
      setErrorMessage(
        "Informe um link válido começando com https:// ou http://."
      );
      return;
    }

    const draftRes: TripReservation = {
      id: `local-res-${Date.now()}`,
      tripId,
      title,
      subtitle: cleanSubtitle,
      url: cleanUrl,
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    setNewResTitle("");
    setNewResSubtitle("");
    setNewResUrl("");
    setShowAddReservation(false);

    if (mode === "demo") {
      setReservations((prev) => [...prev, draftRes]);
      return;
    }

    if (!reservationsSeeded) {
      await persistReservationsSeed([...reservations, draftRes]);
      return;
    }

    setReservations((prev) => [...prev, draftRes]);
    const res = await createReservationAction({
      tripId,
      title,
      subtitle: cleanSubtitle,
      url: cleanUrl,
    });
    if (!res.ok || !res.reservation) {
      setReservations((prev) => prev.filter((r) => r.id !== draftRes.id));
      setErrorMessage(res.error ?? "Não foi possível adicionar a reserva.");
      return;
    }
    const created = res.reservation;
    setReservations((prev) => {
      const updated = prev.map((r) => (r.id === draftRes.id ? created : r));
      if (!res.persisted) {
        saveLocal({ reservations: updated, reservationsSeeded: true });
      }
      return updated;
    });
  }

  // Computed metrics
  const packedCount = packingItems.filter((it) => it.packed).length;
  const totalPackingCount = packingItems.length;
  const packingProgressPct =
    totalPackingCount > 0
      ? Math.round((packedCount / totalPackingCount) * 100)
      : 0;

  const filteredPackingItems =
    packingFilter === "all"
      ? packingItems
      : packingItems.filter((it) => it.category === packingFilter);

  const pendingReservationsCount = reservations.filter(
    (r) => r.status === "pending"
  ).length;
  const reservedCount = reservations.length - pendingReservationsCount;

  const totalAttractions = days.reduce(
    (sum, d) => sum + d.attractions.length,
    0
  );
  const showNoticesExpanded =
    hasAnyNoticeContent && (!noticesRead || reviewingNotices);

  return (
    <div className="space-y-5" data-testid="trip-essentials-tab">
      {errorMessage ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-4 py-3 text-xs font-semibold text-[var(--vitrip-danger)]"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Fechar aviso de erro"
            className="vitrip-press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {generateNote ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-4 py-3 text-xs font-semibold text-[var(--vitrip-success)]"
        >
          {generateNote}
        </div>
      ) : null}

      {generateError ? (
        <AiErrorCallout
          error={generateError}
          onRetry={onGenerate}
          retrying={generating}
        />
      ) : null}

      {/* Dismissible Pre-Departure Notice Strip ("Antes de embarcar") */}
      {showNoticesExpanded ? (
        <section
          aria-labelledby="essentials-notices-heading"
          data-testid="essentials-notices-banner"
          className="rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {aggregatedCountries.countries.length > 0 ? (
                  <div className="flex items-center gap-1.5">
                    {aggregatedCountries.countries.map((c) => (
                      <CountryFlag
                        key={c.code}
                        code={c.code}
                        name={c.name}
                        className="h-5 w-7 rounded-md"
                      />
                    ))}
                  </div>
                ) : null}
                <h2
                  id="essentials-notices-heading"
                  className="text-base font-bold tracking-tight text-[var(--vitrip-text)]"
                >
                  Antes de embarcar
                </h2>
              </div>
              {aggregatedCountries.countries.length > 0 ? (
                <p className="text-xs font-medium text-[var(--vitrip-muted)]">
                  Informações práticas para brasileiros em{" "}
                  {aggregatedCountries.countries.map((c) => c.name).join(", ")}
                </p>
              ) : null}
            </div>

            {!noticesRead ? (
              <button
                type="button"
                data-testid="essentials-mark-read-btn"
                onClick={handleMarkNoticesRead}
                className="vitrip-press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
              >
                <CheckCheck className="h-4 w-4" aria-hidden="true" />
                Marcar como lido
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setReviewingNotices(false)}
                className="vitrip-press inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
              >
                Recolher
              </button>
            )}
          </div>

          <dl className="mt-3.5 divide-y divide-[var(--vitrip-divider)] border-t border-[var(--vitrip-divider)] text-sm">
            {aggregatedCountries.documentSummary ? (
              <div className="py-2.5 sm:grid sm:grid-cols-[140px_1fr] sm:gap-3">
                <dt className="text-xs font-bold uppercase tracking-wide text-[var(--vitrip-muted)]">
                  Documentos
                </dt>
                <dd className="mt-0.5 text-sm leading-relaxed text-[var(--vitrip-text)] sm:mt-0">
                  {aggregatedCountries.documentSummary}
                </dd>
              </div>
            ) : null}

            {aggregatedCountries.powerSummary ? (
              <div className="py-2.5 sm:grid sm:grid-cols-[140px_1fr] sm:gap-3">
                <dt className="text-xs font-bold uppercase tracking-wide text-[var(--vitrip-muted)]">
                  Tomadas e energia
                </dt>
                <dd className="mt-0.5 text-sm leading-relaxed text-[var(--vitrip-text)] sm:mt-0">
                  {aggregatedCountries.powerSummary}
                </dd>
              </div>
            ) : null}

            {aggregatedCountries.currencySummary ? (
              <div className="py-2.5 sm:grid sm:grid-cols-[140px_1fr] sm:gap-3">
                <dt className="text-xs font-bold uppercase tracking-wide text-[var(--vitrip-muted)]">
                  Moeda e fuso
                </dt>
                <dd className="mt-0.5 text-sm leading-relaxed text-[var(--vitrip-text)] sm:mt-0">
                  <span className="font-semibold">
                    {aggregatedCountries.currencySummary}
                  </span>
                  {aggregatedCountries.timezoneSummary
                    ? ` · ${aggregatedCountries.timezoneSummary}`
                    : ""}
                </dd>
              </div>
            ) : null}

            {weatherNotice ? (
              <div className="py-2.5 sm:grid sm:grid-cols-[140px_1fr] sm:gap-3">
                <dt className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--vitrip-secondary)]">
                  <CloudSun className="h-3.5 w-3.5" aria-hidden="true" />
                  Clima previsto
                </dt>
                <dd className="mt-0.5 text-sm leading-relaxed text-[var(--vitrip-text)] sm:mt-0">
                  {weatherNotice}
                </dd>
              </div>
            ) : null}
          </dl>
        </section>
      ) : hasAnyNoticeContent && noticesRead ? (
        <div
          data-testid="essentials-notices-collapsed"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-4 py-2 text-xs text-[var(--vitrip-muted)]"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCheck
              className="h-4 w-4 text-[var(--vitrip-success)]"
              aria-hidden="true"
            />
            Avisos de embarque lidos
            {aggregatedCountries.countries.length > 0
              ? ` (${aggregatedCountries.countries.map((c) => c.name).join(", ")})`
              : ""}
          </span>
          <button
            type="button"
            data-testid="essentials-review-notices-btn"
            onClick={() => setReviewingNotices(true)}
            className="vitrip-press min-h-11 rounded-lg px-2.5 font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-low)]"
          >
            Rever avisos
          </button>
        </div>
      ) : null}

      {/* 1. HERO: Lista de Mala */}
      <section
        aria-labelledby="essentials-packing-heading"
        data-testid="essentials-packing-section"
        className="vitrip-card rounded-2xl p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]">
              <Luggage className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="essentials-packing-heading"
                className="text-lg font-bold tracking-tight text-[var(--vitrip-text)]"
              >
                Lista de mala
              </h2>
              <p className="text-xs text-[var(--vitrip-muted)]">
                Ajustada ao destino, duração e clima previsto
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              data-testid="packing-progress-counter"
              className="font-mono-spec rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3 py-1 text-xs font-bold text-[var(--vitrip-text)] tabular-nums"
            >
              {packedCount} / {totalPackingCount}
            </span>
            {busyAction ? (
              <Loader2
                className="h-4 w-4 animate-spin text-[var(--vitrip-muted)]"
                aria-hidden="true"
              />
            ) : null}
          </div>
        </div>

        {/* Progress Bar */}
        <div
          role="progressbar"
          aria-label="Progresso da lista de mala"
          aria-valuenow={packedCount}
          aria-valuemin={0}
          aria-valuemax={totalPackingCount}
          className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--vitrip-surface-subtle)]"
        >
          <div
            className="h-full rounded-full bg-[var(--vitrip-accent)] transition-[width] duration-300 ease-out"
            style={{ width: `${packingProgressPct}%` }}
          />
        </div>

        {/* Category Filter Chips */}
        <div
          role="group"
          aria-label="Filtrar itens da mala por categoria"
          className="mt-4 flex flex-wrap gap-1.5"
        >
          {PACKING_FILTER_OPTIONS.map((opt) => {
            const count =
              opt.id === "all"
                ? packingItems.length
                : packingItems.filter((it) => it.category === opt.id).length;
            if (opt.id === "other" && count === 0) return null;
            const active = packingFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                data-testid={`packing-filter-${opt.id}`}
                onClick={() => setPackingFilter(opt.id)}
                className={`vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold ${
                  active
                    ? "bg-[var(--vitrip-accent)] text-white"
                    : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`font-mono-spec text-[11px] ${
                    active ? "text-white/90" : "text-[var(--vitrip-muted)]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Packing Checklist */}
        {filteredPackingItems.length > 0 ? (
          <ul className="mt-4 divide-y divide-[var(--vitrip-divider)] border-t border-[var(--vitrip-divider)]">
            {filteredPackingItems.map((item) => (
              <li
                key={item.id}
                data-testid={`packing-item-${item.id}`}
                className="flex items-center justify-between gap-2 py-1.5"
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={item.packed}
                  onClick={() => handleTogglePacking(item)}
                  className="vitrip-press flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-1.5 text-left hover:bg-[var(--vitrip-surface-low)]"
                >
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      item.packed
                        ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent)] text-white"
                        : "border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)]"
                    }`}
                  >
                    {item.packed ? (
                      <Check className="h-3.5 w-3.5 stroke-[2.75]" aria-hidden="true" />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-sm leading-snug ${
                        item.packed
                          ? "text-[var(--vitrip-muted)] line-through"
                          : "font-medium text-[var(--vitrip-text)]"
                      }`}
                    >
                      {item.label}
                    </span>
                    {packingFilter === "all" ? (
                      <span className="block text-[11px] text-[var(--vitrip-muted)]">
                        {PACKING_CATEGORY_LABELS[item.category]}
                      </span>
                    ) : null}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDeletePacking(item)}
                  aria-label={`Remover ${item.label} da lista de mala`}
                  data-testid={`packing-delete-${item.id}`}
                  className="vitrip-press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-danger-bg)] hover:text-[var(--vitrip-danger)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-4 py-4 text-center">
            <p className="text-xs font-medium text-[var(--vitrip-muted)]">
              {packingItems.length === 0
                ? "Sua lista de mala está vazia."
                : "Nenhum item nesta categoria."}
            </p>
            {packingItems.length === 0 && defaultPackingItems.length > 0 ? (
              <button
                type="button"
                onClick={handleRestoreSuggestedPacking}
                className="vitrip-press mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Restaurar sugestões para o destino
              </button>
            ) : null}
          </div>
        )}

        {/* Add Packing Item Inline Form */}
        <div className="mt-4 border-t border-[var(--vitrip-divider)] pt-4">
          {showAddPacking ? (
            <form
              onSubmit={handleAddPackingSubmit}
              data-testid="packing-add-form"
              className="space-y-3 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] p-3.5"
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_180px]">
                <div>
                  <label
                    htmlFor="new-packing-label"
                    className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                  >
                    Item para a mala
                  </label>
                  <input
                    id="new-packing-label"
                    type="text"
                    required
                    maxLength={160}
                    autoComplete="off"
                    value={newPackingLabel}
                    onChange={(e) => setNewPackingLabel(e.target.value)}
                    placeholder="Ex.: Fone com cancelamento de ruído"
                    className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-packing-category"
                    className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                  >
                    Categoria
                  </label>
                  <select
                    id="new-packing-category"
                    value={newPackingCategory}
                    onChange={(e) =>
                      setNewPackingCategory(e.target.value as PackingCategory)
                    }
                    className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                  >
                    <option value="documents">Documentos</option>
                    <option value="clothes">Roupas</option>
                    <option value="electronics">Eletrônicos</option>
                    <option value="other">Outros</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddPacking(false);
                    setNewPackingLabel("");
                  }}
                  className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-text)]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  data-testid="packing-submit-btn"
                  className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
                >
                  Adicionar
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              data-testid="packing-add-toggle-btn"
              onClick={() => {
                if (packingFilter !== "all") {
                  setNewPackingCategory(packingFilter);
                }
                setShowAddPacking(true);
              }}
              className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-low)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Adicionar item na mala
            </button>
          )}
        </div>
      </section>

      {/* 2. Reservar antes */}
      <section
        aria-labelledby="essentials-reservations-heading"
        data-testid="essentials-reservations-section"
        className="vitrip-card rounded-2xl p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--vitrip-secondary-soft)] text-[var(--vitrip-secondary)]">
              <Ticket className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="essentials-reservations-heading"
                className="text-lg font-bold tracking-tight text-[var(--vitrip-text)]"
              >
                Reservar antes
              </h2>
              <p className="text-xs text-[var(--vitrip-muted)]">
                Ingressos concorridos e restaurantes que valem reserva prévia
              </p>
            </div>
          </div>

          {reservations.length > 0 ? (
            <span className="font-mono-spec rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3 py-1 text-xs font-semibold text-[var(--vitrip-text)] tabular-nums">
              {reservedCount} / {reservations.length} reservado
              {reservations.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>

        {reservations.length > 0 ? (
          <ul className="mt-4 divide-y divide-[var(--vitrip-divider)] border-t border-[var(--vitrip-divider)]">
            {reservations.map((item) => {
              const isReserved = item.status === "reserved";
              return (
                <li
                  key={item.id}
                  data-testid={`reservation-item-${item.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={`text-sm font-semibold ${
                          isReserved
                            ? "text-[var(--vitrip-muted)] line-through"
                            : "text-[var(--vitrip-text)]"
                        }`}
                      >
                        {item.title}
                      </p>
                      {item.url ? (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Abrir link de ${item.title} em nova aba`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--vitrip-secondary)] hover:underline"
                        >
                          <span>Ver local</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                    {item.subtitle ? (
                      <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                        {item.subtitle}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleReservationStatus(item)}
                      data-testid={`reservation-toggle-${item.id}`}
                      aria-pressed={isReserved}
                      className={`vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold ${
                        isReserved
                          ? "border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] text-[var(--vitrip-success)]"
                          : "border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] text-[var(--vitrip-warning)]"
                      }`}
                    >
                      {isReserved ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : null}
                      {isReserved ? "Reservado" : "Pendente"}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteReservation(item)}
                      aria-label={`Remover reserva ${item.title}`}
                      data-testid={`reservation-delete-${item.id}`}
                      className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-danger-bg)] hover:text-[var(--vitrip-danger)]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-4 rounded-xl border border-dashed border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-4 py-3.5 text-xs text-[var(--vitrip-muted)]">
            Nenhuma reserva listada ainda. Quando o roteiro estiver montado ou
            você adicionar ingressos e mesas abaixo, eles aparecem aqui.
          </p>
        )}

        {/* Add Reservation Inline Form */}
        <div className="mt-4 border-t border-[var(--vitrip-divider)] pt-4">
          {showAddReservation ? (
            <form
              onSubmit={handleAddReservationSubmit}
              data-testid="reservation-add-form"
              className="space-y-3 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] p-3.5"
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="new-res-title"
                    className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                  >
                    Ingresso ou restaurante
                  </label>
                  <input
                    id="new-res-title"
                    type="text"
                    required
                    maxLength={160}
                    autoComplete="off"
                    value={newResTitle}
                    onChange={(e) => setNewResTitle(e.target.value)}
                    placeholder="Ex.: Museu do Louvre ou jantar especial"
                    className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-res-subtitle"
                    className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                  >
                    Detalhe (opcional)
                  </label>
                  <input
                    id="new-res-subtitle"
                    type="text"
                    maxLength={200}
                    autoComplete="off"
                    value={newResSubtitle}
                    onChange={(e) => setNewResSubtitle(e.target.value)}
                    placeholder="Ex.: Dia 2, horário das 10h"
                    className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="new-res-url"
                    className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                  >
                    Link oficial (opcional)
                  </label>
                  <input
                    id="new-res-url"
                    type="url"
                    maxLength={500}
                    autoComplete="off"
                    value={newResUrl}
                    onChange={(e) => setNewResUrl(e.target.value)}
                    placeholder="https://..."
                    className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                  />
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddReservation(false);
                    setNewResTitle("");
                    setNewResSubtitle("");
                    setNewResUrl("");
                  }}
                  className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-text)]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  data-testid="reservation-submit-btn"
                  className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
                >
                  Adicionar
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              data-testid="reservation-add-toggle-btn"
              onClick={() => setShowAddReservation(true)}
              className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-low)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Adicionar reserva
            </button>
          )}
        </div>
      </section>

      {/* 3. Trajetos da viagem (ONLY shown when real multi-city legs/hotels or flights exist) */}
      {routeSegments.length > 0 ? (
        <section
          aria-labelledby="essentials-routes-heading"
          data-testid="essentials-routes-section"
          className="vitrip-card rounded-2xl p-5 sm:p-6"
        >
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--vitrip-surface-subtle)] text-[var(--vitrip-accent-ink)]">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="essentials-routes-heading"
                className="text-lg font-bold tracking-tight text-[var(--vitrip-text)]"
              >
                Trajetos da viagem
              </h2>
              <p className="text-xs text-[var(--vitrip-muted)]">
                Deslocamentos reais entre suas cidades, aeroportos e hospedagens
              </p>
            </div>
          </div>

          <ul className="mt-4 space-y-3">
            {routeSegments.map((seg) => {
              const distLabel = formatRouteDistanceKm(seg.distanceKm);
              const durationLabel = formatRouteDuration(seg.durationMinutes);

              let metricLine: string | null = null;
              if (seg.distanceSource === "osrm" && distLabel && durationLabel) {
                metricLine = `${distLabel} · ${durationLabel} de carro`;
              } else if (seg.distanceSource === "geodesic" && distLabel) {
                metricLine = `${distLabel} em linha reta`;
              }

              return (
                <li
                  key={seg.id}
                  data-testid={`route-segment-${seg.id}`}
                  className="rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] p-4"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--vitrip-surface)] text-[var(--vitrip-secondary)]">
                      {seg.kind === "airport_transfer" ? (
                        <Plane className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Car className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[var(--vitrip-text)]">
                        <span>{seg.fromLabel}</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 shrink-0 text-[var(--vitrip-muted)]"
                          aria-hidden="true"
                        />
                        <span>{seg.toLabel}</span>
                      </p>

                      {metricLine || seg.subtitle ? (
                        <p className="mt-1 text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
                          {[metricLine, seg.subtitle]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <a
                      href={seg.googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                    >
                      <MapPin
                        className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                        aria-hidden="true"
                      />
                      <span>Google Maps</span>
                      <ExternalLink
                        className="h-3 w-3 text-[var(--vitrip-muted)]"
                        aria-hidden="true"
                      />
                    </a>

                    <a
                      href={seg.rome2RioUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-secondary)] hover:bg-[var(--vitrip-surface-subtle)]"
                    >
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ônibus / Carro (Rome2Rio)</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {/* 4. Secondary: Real Weather Forecast (Open-Meteo) */}
      {weather ? <TripWeatherCard weather={weather} /> : null}

      {/* 5. Secondary: Compact Trip Editorial Summary / Generate Itinerary CTA */}
      {summary || totalAttractions > 0 ? (
        <details
          data-testid="essentials-editorial-disclosure"
          className="vitrip-disclosure vitrip-card group rounded-2xl px-4 py-2.5 sm:px-5"
        >
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-sm font-semibold text-[var(--vitrip-text)]">
                Visão geral do roteiro
              </span>
              <span className="ml-2 text-xs text-[var(--vitrip-muted)] tabular-nums">
                {pluralize(days.length, "dia", "dias")} ·{" "}
                {pluralize(totalAttractions, "parada", "paradas")}
              </span>
            </div>
            <ChevronDown
              className="h-4 w-4 shrink-0 text-[var(--vitrip-muted)] transition-transform duration-200 group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>

          <div className="mt-3 space-y-3 border-t border-[var(--vitrip-divider)] pt-3 pb-2 text-sm">
            {summary?.aboutDestination ? (
              <p className="max-w-[68ch] leading-relaxed text-[var(--vitrip-text)]">
                {summary.aboutDestination}
              </p>
            ) : null}
            {summary?.whatYouWillDo ? (
              <p className="max-w-[68ch] leading-relaxed text-[var(--vitrip-muted)]">
                {summary.whatYouWillDo}
              </p>
            ) : null}
            {days.length > 0 && onOpenMapDay ? (
              <ol className="divide-y divide-[var(--vitrip-divider)] border-t border-[var(--vitrip-divider)] pt-2">
                {days.map((day) => (
                  <li
                    key={day.dayNumber}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <span className="min-w-0 truncate text-xs font-semibold text-[var(--vitrip-text)] tabular-nums">
                      Dia {day.dayNumber} · {day.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenMapDay(day.dayNumber)}
                      className="vitrip-press inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-low)]"
                    >
                      Ver no mapa
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ol>
            ) : null}
          </div>
        </details>
      ) : onGenerate ? (
        <section
          aria-labelledby="essentials-generate-heading"
          className="vitrip-card rounded-2xl p-5"
        >
          <h3
            id="essentials-generate-heading"
            className="text-sm font-bold text-[var(--vitrip-text)]"
          >
            Roteiro ainda não montado
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[var(--vitrip-muted)]">
            Gere o roteiro de {destination} ({formatTripDateRange(startDate, endDate)})
            para preencher sugestões automáticas de reservas e o mapa dia a dia.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={generating}
              aria-busy={generating}
              data-testid="summary-generate-itinerary-btn"
              onClick={onGenerate}
              className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Route className="h-4 w-4" aria-hidden="true" />
              )}
              {generating ? "Gerando roteiro..." : "Gerar roteiro com IA"}
            </button>

            {!hasHotel && onAddHotel ? (
              <button
                type="button"
                onClick={onAddHotel}
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
              >
                <Plus
                  className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
                  aria-hidden="true"
                />
                Adicionar hotel
              </button>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
