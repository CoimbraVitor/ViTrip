"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import type { TripEditorialSummary } from "@/domain/ai";
import {
  aggregateCountryEssentials,
  extractTripCountries,
} from "@/domain/country-essentials";
import {
  buildInitialPackingSuggestions,
  buildInitialReservationSuggestions,
  buildWeatherNoticeSummary,
  type EssentialsDayLike,
  type LoadedTripEssentials,
  type PackingItem,
  type TripReservation,
  type TripRouteSegment,
} from "@/domain/essentials";
import type { TripWeatherSnapshot } from "@/domain/travel-pulse";
import type { TripLeg } from "@/domain/trip";
import { markEssentialsNoticesReadAction } from "@/app/trips/essentials-actions";
import { AiErrorCallout, type UiAiError } from "@/components/ai/AiErrorCallout";
import { TripWeatherCard } from "@/components/pulse/TripWeatherCard";
import { BeforeDepartureNotice } from "./essentials/BeforeDepartureNotice";
import {
  readLocalEssentialsSnapshot,
  writeLocalEssentialsSnapshot,
  type LocalEssentialsSnapshot,
} from "./essentials/essentials-local";
import { PackingListSection } from "./essentials/PackingListSection";
import { ReservationsSection } from "./essentials/ReservationsSection";
import { TripEditorialDisclosure } from "./essentials/TripEditorialDisclosure";
import { TripRoutesSection } from "./essentials/TripRoutesSection";
import { usePackingListState } from "./essentials/usePackingListState";
import { useReservationsState } from "./essentials/useReservationsState";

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

  const defaultPackingItems = useMemo<PackingItem[]>(() => {
    const suggestions = buildInitialPackingSuggestions({
      countries,
      weather,
      startDate,
      endDate,
      hasInsurance,
    });
    const epoch = "1970-01-01T00:00:00.000Z";
    return suggestions.map((s, idx) => ({
      id: `draft-pack-${idx}`,
      tripId,
      label: s.label,
      category: s.category,
      packed: false,
      createdAt: epoch,
    }));
  }, [countries, weather, startDate, endDate, hasInsurance, tripId]);

  const defaultReservations = useMemo<TripReservation[]>(() => {
    const suggestions = buildInitialReservationSuggestions({
      days,
      destination,
      country,
    });
    const epoch = "1970-01-01T00:00:00.000Z";
    return suggestions.map((s, idx) => ({
      id: `draft-res-${idx}`,
      tripId,
      title: s.title,
      subtitle: s.subtitle,
      url: s.url,
      status: "pending",
      createdAt: epoch,
    }));
  }, [days, destination, country, tripId]);

  const [reviewingNotices, setReviewingNotices] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const hydratedRef = useRef(false);

  const saveLocal = useCallback(
    (partial: Partial<LocalEssentialsSnapshot>) => {
      if (mode !== "auth") return;
      const prev = readLocalEssentialsSnapshot(tripId) ?? {};
      writeLocalEssentialsSnapshot(tripId, { ...prev, ...partial });
    },
    [mode, tripId]
  );

  const hasServerPacking = (initialEssentials?.packingItems.length ?? 0) > 0;
  const hasServerReservations =
    (initialEssentials?.reservations.length ?? 0) > 0;

  const packing = usePackingListState({
    mode,
    tripId,
    initialItems: hasServerPacking
      ? initialEssentials!.packingItems
      : defaultPackingItems,
    initiallySeeded: hasServerPacking,
    defaultItems: defaultPackingItems,
    saveLocal,
    setErrorMessage,
    setBusyAction,
  });

  const reservations = useReservationsState({
    mode,
    tripId,
    initialReservations: hasServerReservations
      ? initialEssentials!.reservations
      : defaultReservations,
    initiallySeeded: hasServerReservations,
    saveLocal,
    setErrorMessage,
    setBusyAction,
  });

  useEffect(() => {
    if (mode !== "auth" || hydratedRef.current) return;
    hydratedRef.current = true;
    const local = readLocalEssentialsSnapshot(tripId);
    if (!local) return;
    const persistenceMissing = initialEssentials?.persistenceAvailable === false;
    if (
      persistenceMissing &&
      local.packingSeeded &&
      Array.isArray(local.packingItems)
    ) {
      packing.hydratePackingFromLocal(local.packingItems);
    }
    if (
      persistenceMissing &&
      local.reservationsSeeded &&
      Array.isArray(local.reservations)
    ) {
      reservations.hydrateReservationsFromLocal(local.reservations);
    }
    if (local.noticesReadAt && !noticesRead) onNoticesReadChange?.(true);
  }, [
    mode,
    tripId,
    initialEssentials,
    noticesRead,
    onNoticesReadChange,
    packing,
    reservations,
  ]);

  async function handleMarkNoticesRead() {
    setErrorMessage(null);
    setReviewingNotices(false);
    onNoticesReadChange?.(true);
    if (mode === "demo") return;
    saveLocal({ noticesReadAt: new Date().toISOString() });
    const res = await markEssentialsNoticesReadAction({ tripId });
    if (!res.ok && res.error) setErrorMessage(res.error);
  }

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

      <BeforeDepartureNotice
        aggregatedCountries={aggregatedCountries}
        weatherNotice={weatherNotice}
        noticesRead={noticesRead}
        reviewingNotices={reviewingNotices}
        onMarkRead={handleMarkNoticesRead}
        onToggleReview={setReviewingNotices}
      />

      <PackingListSection
        packingItems={packing.packingItems}
        hasDefaultSuggestions={defaultPackingItems.length > 0}
        busyAction={busyAction}
        copyFeedback={packing.copyFeedback}
        onDismissCopyFeedback={packing.dismissCopyFeedback}
        onToggleItem={packing.togglePacking}
        onEditItem={packing.editPacking}
        onDeleteItem={packing.deletePacking}
        onAddItem={packing.addPacking}
        onRestoreSuggested={packing.restoreSuggested}
        onLoadOtherTrips={packing.loadOtherTrips}
        onCopyFromTrip={packing.copyFromTrip}
      />

      <ReservationsSection
        reservations={reservations.reservations}
        onToggleStatus={reservations.toggleReservationStatus}
        onEditReservation={reservations.editReservation}
        onDeleteReservation={reservations.deleteReservation}
        onAddReservation={reservations.addReservation}
      />

      <TripRoutesSection routeSegments={routeSegments} />

      {weather ? <TripWeatherCard weather={weather} /> : null}

      <TripEditorialDisclosure
        destination={destination}
        startDate={startDate}
        endDate={endDate}
        hasHotel={hasHotel}
        days={days}
        summary={summary}
        generating={generating}
        onGenerate={onGenerate}
        onOpenMapDay={onOpenMapDay}
        onAddHotel={onAddHotel}
      />
    </div>
  );
}
