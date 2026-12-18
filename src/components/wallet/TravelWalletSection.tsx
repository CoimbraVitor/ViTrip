"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Luggage,
  Pencil,
  Phone,
  Plus,
  WifiOff,
} from "lucide-react";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";
import { OFFLINE_WALLET_SYNCED_AT_KEY } from "@/components/pwa/use-offline-wallet-sync";
import {
  WalletHotelForm,
  type WalletHotelFormValues,
} from "@/components/wallet/WalletHotelForm";
import {
  buildGoogleMapsUrl,
  formatTripDateRange,
  getSelectedHotels,
  inferHotelCity,
  type HotelOption,
  type TripWithDetails,
} from "@/domain/trip";

interface TravelWalletSectionProps {
  trip: TripWithDetails;
  onAddHotel?: (values: WalletHotelFormValues) => Promise<string | null> | string | null;
  onUpdateHotel?: (
    hotelId: string,
    values: WalletHotelFormValues
  ) => Promise<string | null> | string | null;
  onDeleteHotel?: (hotelId: string) => void;
  busyHotelId?: string | null;
  openAddHotelSignal?: number;
  onDeleteFlight?: (flightId: string) => void;
  deletingFlightId?: string | null;
}

const DIRECTION_LABEL: Record<string, string> = {
  outbound: "Ida",
  return: "Volta",
  connection: "Conexão",
};

export function TravelWalletSection({
  trip,
  onAddHotel,
  onUpdateHotel,
  onDeleteHotel,
  busyHotelId = null,
  openAddHotelSignal = 0,
  onDeleteFlight,
  deletingFlightId,
}: TravelWalletSectionProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [syncedTimeLabel, setSyncedTimeLabel] = useState<string | null>(null);
  const [showAddHotel, setShowAddHotel] = useState(false);
  const [editingHotelId, setEditingHotelId] = useState<string | null>(null);
  const [hotelSaving, setHotelSaving] = useState(false);
  const [hotelFormError, setHotelFormError] = useState<string | null>(null);

  const selectedHotels = getSelectedHotels(trip.hotelOptions);
  const activeHotels: HotelOption[] =
    selectedHotels.length > 0
      ? selectedHotels
      : trip.hotelOptions.length > 0
        ? [trip.hotelOptions[0]]
        : [];

  useEffect(() => {
    if (openAddHotelSignal > 0 && onAddHotel) {
      setEditingHotelId(null);
      setHotelFormError(null);
      setShowAddHotel(true);
    }
  }, [openAddHotelSignal, onAddHotel]);

  useEffect(() => {
    try {
      const iso = window.localStorage.getItem(OFFLINE_WALLET_SYNCED_AT_KEY);
      if (!iso) return;
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return;
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      setSyncedTimeLabel(`${hh}:${mm}`);
    } catch {
      // Ignore storage errors
    }
  }, [trip]);

  async function copyValue(key: string, value: string) {
    if (!value) return;
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopyError(
        `Não foi possível copiar automaticamente. Selecione manualmente: ${value}`
      );
      setTimeout(() => setCopyError(null), 5000);
    }
  }

  async function handleSaveNewHotel(values: WalletHotelFormValues) {
    if (!onAddHotel) return;
    setHotelSaving(true);
    setHotelFormError(null);
    try {
      const err = await onAddHotel(values);
      if (err) {
        setHotelFormError(err);
      } else {
        setShowAddHotel(false);
      }
    } finally {
      setHotelSaving(false);
    }
  }

  async function handleSaveEditedHotel(
    hotelId: string,
    values: WalletHotelFormValues
  ) {
    if (!onUpdateHotel) return;
    setHotelSaving(true);
    setHotelFormError(null);
    try {
      const err = await onUpdateHotel(hotelId, values);
      if (err) {
        setHotelFormError(err);
      } else {
        setEditingHotelId(null);
      }
    } finally {
      setHotelSaving(false);
    }
  }

  const countryHint = trip.country || trip.destination;

  return (
    <div className="space-y-4">
      <span className="sr-only" aria-live="polite">
        {copiedKey ? "Copiado para a área de transferência." : ""}
      </span>
      <div
        data-testid="wallet-offline-status"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-4 py-2.5 text-xs font-medium text-[var(--vitrip-success)]"
      >
        <span className="inline-flex items-center gap-1.5">
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Carteira disponível offline neste aparelho
            {syncedTimeLabel ? ` · sincronizada às ${syncedTimeLabel}` : ""}
          </span>
        </span>
      </div>
      {copyError ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-4 py-2.5 text-xs font-medium text-[var(--vitrip-text)]"
        >
          {copyError}
        </div>
      ) : null}

      {/* Lodging — clean single-hotel or multi-city stay list with inline add/edit */}
      <section
        aria-labelledby="wallet-hotel-heading"
        data-testid="wallet-lodging-section"
        className="vitrip-card rounded-2xl p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="wallet-hotel-heading"
              className="text-xs font-semibold text-[var(--vitrip-muted)]"
            >
              {activeHotels.length > 1 ? "Hospedagens" : "Hospedagem"}
            </h2>
            {activeHotels.length > 1 ? (
              <p className="text-xs text-[var(--vitrip-muted)] tabular-nums">
                {activeHotels.length} cidades / estadias
              </p>
            ) : null}
          </div>

          {onAddHotel && !showAddHotel ? (
            <button
              type="button"
              data-testid="wallet-add-hotel-btn"
              onClick={() => {
                setEditingHotelId(null);
                setHotelFormError(null);
                setShowAddHotel(true);
              }}
              className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {activeHotels.length === 0
                ? "Adicionar hotel"
                : "Outra cidade / hotel"}
            </button>
          ) : null}
        </div>

        {activeHotels.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--vitrip-muted)]">
            Nenhum hotel cadastrado ainda. Você pode adicionar um hotel para
            referência no mapa ou deixar sem hospedagem.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--vitrip-divider)]">
            {activeHotels.map((hotel) => {
              const cityLabel = inferHotelCity(hotel) || trip.destination;
              const isEditing = editingHotelId === hotel.id;

              return (
                <li
                  key={hotel.id}
                  data-testid={`wallet-hotel-item-${hotel.id}`}
                  className="py-3.5 first:pt-1 last:pb-0"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      {activeHotels.length > 1 && cityLabel ? (
                        <p className="text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                          {cityLabel}
                        </p>
                      ) : null}
                      <p className="text-base font-semibold tracking-tight text-[var(--vitrip-text)] sm:text-lg">
                        {hotel.hotelName}
                      </p>
                      {hotel.checkIn && hotel.checkOut ? (
                        <p className="mt-0.5 text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
                          {formatTripDateRange(hotel.checkIn, hotel.checkOut)}
                        </p>
                      ) : null}
                      {hotel.mealPlan ? (
                        <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                          {hotel.mealPlan}
                        </p>
                      ) : null}
                      {hotel.notes ? (
                        <p className="mt-1 text-xs leading-relaxed text-[var(--vitrip-muted)]">
                          {hotel.notes}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {hotel.address ||
                      (hotel.latitude !== null && hotel.longitude !== null) ? (
                        <a
                          href={buildGoogleMapsUrl({
                            query: hotel.hotelName,
                            city: cityLabel,
                            country: trip.country,
                            latitude: hotel.latitude,
                            longitude: hotel.longitude,
                          })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          Maps
                        </a>
                      ) : null}

                      {hotel.address ? (
                        <button
                          type="button"
                          onClick={() =>
                            copyValue(`hotel-addr-${hotel.id}`, hotel.address)
                          }
                          className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                        >
                          {copiedKey === `hotel-addr-${hotel.id}` ? (
                            <>
                              <Check
                                className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                                aria-hidden="true"
                              />
                              Copiado
                            </>
                          ) : (
                            <>
                              <Copy
                                className="h-3.5 w-3.5 text-[var(--vitrip-muted)]"
                                aria-hidden="true"
                              />
                              Copiar
                            </>
                          )}
                        </button>
                      ) : null}

                      {onUpdateHotel ? (
                        <button
                          type="button"
                          data-testid={`edit-hotel-${hotel.id}`}
                          aria-label={`Editar hotel ${hotel.hotelName}`}
                          onClick={() => {
                            setShowAddHotel(false);
                            setHotelFormError(null);
                            setEditingHotelId(isEditing ? null : hotel.id);
                          }}
                          className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)] hover:text-[var(--vitrip-text)]"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : null}

                      {onDeleteHotel ? (
                        <ConfirmActionButton
                          label={`Remover hotel ${hotel.hotelName}`}
                          confirmLabel="Remover"
                          ariaLabel={`Remover hotel ${hotel.hotelName}`}
                          iconOnly
                          disabled={busyHotelId === hotel.id}
                          onConfirm={() => onDeleteHotel(hotel.id)}
                        />
                      ) : null}
                    </div>
                  </div>

                  {hotel.address && !isEditing ? (
                    <details className="vitrip-disclosure group mt-2.5 border-t border-[var(--vitrip-divider)] pt-2">
                      <summary className="flex min-h-9 cursor-pointer items-center justify-between text-xs font-medium text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
                        <span>Ver endereço completo</span>
                        <ChevronDown
                          className="h-4 w-4 transition-transform duration-200 group-open:rotate-180"
                          aria-hidden="true"
                        />
                      </summary>
                      <p className="mt-1 text-xs text-[var(--vitrip-text)]">
                        {hotel.address}
                      </p>
                    </details>
                  ) : null}

                  {isEditing ? (
                    <WalletHotelForm
                      title={`Editar ${hotel.hotelName}`}
                      submitLabel="Salvar alterações"
                      countryHint={countryHint}
                      saving={hotelSaving}
                      error={hotelFormError}
                      testId={`edit-hotel-form-${hotel.id}`}
                      initialValues={{
                        hotelName: hotel.hotelName,
                        city: inferHotelCity(hotel),
                        address: hotel.address,
                        latitude: hotel.latitude,
                        longitude: hotel.longitude,
                        checkIn: hotel.checkIn ?? trip.startDate,
                        checkOut: hotel.checkOut ?? trip.endDate,
                        mealPlan: hotel.mealPlan,
                        notes: hotel.notes,
                      }}
                      onSubmit={(vals) => handleSaveEditedHotel(hotel.id, vals)}
                      onCancel={() => {
                        setEditingHotelId(null);
                        setHotelFormError(null);
                      }}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}

        {showAddHotel ? (
          <WalletHotelForm
            title={
              activeHotels.length === 0
                ? "Hotel da viagem"
                : "Adicionar hospedagem"
            }
            submitLabel="Salvar hotel"
            countryHint={countryHint}
            saving={hotelSaving}
            error={hotelFormError}
            testId="wallet-add-hotel-form"
            initialValues={{
              hotelName: "",
              city: activeHotels.length === 0 ? trip.destination : "",
              address: "",
              latitude: null,
              longitude: null,
              checkIn: trip.startDate,
              checkOut: trip.endDate,
              mealPlan: "",
              notes: "",
            }}
            onSubmit={handleSaveNewHotel}
            onCancel={() => {
              setShowAddHotel(false);
              setHotelFormError(null);
            }}
          />
        ) : null}
      </section>

      {/* Flights — compact route + timing upfront */}
      <section
        aria-labelledby="wallet-flights-heading"
        className="vitrip-card rounded-2xl p-5"
      >
        <h2
          id="wallet-flights-heading"
          className="text-xs font-semibold text-[var(--vitrip-muted)]"
        >
          Voos e bagagem
        </h2>

        {trip.flights.length === 0 ? (
          <p className="mt-2.5 text-sm text-[var(--vitrip-muted)]">
            Nenhum voo cadastrado.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--vitrip-divider)]">
            {trip.flights.map((flight) => (
              <li key={flight.id} className="py-3.5 first:pt-1 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#1D1D1F] px-2.5 py-0.5 text-xs font-semibold text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F]">
                      {DIRECTION_LABEL[flight.direction] ?? flight.direction}
                    </span>
                    <span className="text-sm font-semibold text-[var(--vitrip-text)] tabular-nums">
                      {flight.airline} · {flight.flightNumber}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {flight.bookingReference ? (
                      <button
                        type="button"
                        onClick={() =>
                          copyValue(`ref-${flight.id}`, flight.bookingReference)
                        }
                        className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                        title="Copiar localizador"
                      >
                        {copiedKey === `ref-${flight.id}` ? (
                          <Check
                            className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Copy
                            className="h-3.5 w-3.5 text-[var(--vitrip-muted)]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="font-mono">
                          {flight.bookingReference}
                        </span>
                      </button>
                    ) : null}
                    {onDeleteFlight ? (
                      <ConfirmActionButton
                        label="Remover voo"
                        confirmLabel="Remover"
                        ariaLabel={`Remover voo ${flight.flightNumber}`}
                        iconOnly
                        disabled={deletingFlightId === flight.id}
                        onConfirm={() => onDeleteFlight(flight.id)}
                      />
                    ) : null}
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-baseline gap-2 text-base font-semibold tracking-tight text-[var(--vitrip-text)] tabular-nums">
                  <span>{flight.departureAirport}</span>
                  <span
                    className="text-[var(--vitrip-accent-ink)]"
                    aria-hidden="true"
                  >
                    →
                  </span>
                  <span>{flight.arrivalAirport}</span>
                  {flight.departureAt || flight.arrivalAt ? (
                    <span className="text-xs font-medium text-[var(--vitrip-muted)]">
                      {flight.departureAt}
                      {flight.arrivalAt ? ` → ${flight.arrivalAt}` : ""}
                    </span>
                  ) : null}
                </div>

                {flight.baggageAllowance ? (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--vitrip-accent-ink)]">
                    <Luggage
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{flight.baggageAllowance}</span>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Insurance & Agency */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section
          aria-labelledby="wallet-insurance-heading"
          className="vitrip-card rounded-2xl p-5"
        >
          <h2
            id="wallet-insurance-heading"
            className="text-xs font-semibold text-[var(--vitrip-muted)]"
          >
            Seguro viagem
          </h2>

          {trip.insuranceProvider || trip.insurancePolicyNumber ? (
            <dl className="mt-3 space-y-2.5 text-sm">
              <div>
                <dt className="text-xs text-[var(--vitrip-muted)]">Seguradora</dt>
                <dd className="font-semibold text-[var(--vitrip-text)]">
                  {trip.insuranceProvider || "Não informada"}
                </dd>
              </div>
              {trip.insurancePolicyNumber ? (
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <dt className="text-xs text-[var(--vitrip-muted)]">Apólice</dt>
                    <dd
                      data-slop-allow="oversized-number"
                      className="font-mono text-sm font-semibold text-[var(--vitrip-text)] tabular-nums"
                    >
                      {trip.insurancePolicyNumber}
                    </dd>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      copyValue("policy", trip.insurancePolicyNumber)
                    }
                    className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] px-3 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                  >
                    {copiedKey === "policy" ? (
                      <>
                        <Check
                          className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                          aria-hidden="true"
                        />
                        Copiada
                      </>
                    ) : (
                      <>
                        <Copy
                          className="h-3.5 w-3.5 text-[var(--vitrip-muted)]"
                          aria-hidden="true"
                        />
                        Copiar
                      </>
                    )}
                  </button>
                </div>
              ) : null}
              {trip.insurancePhone ? (
                <div className="pt-1">
                  <a
                    href={`tel:${trip.insurancePhone.replace(/\s+/g, "")}`}
                    data-slop-allow="oversized-number"
                    className="vitrip-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--vitrip-border-strong)] px-3.5 text-sm font-semibold text-[var(--vitrip-accent-ink)] tabular-nums hover:bg-[var(--vitrip-surface-subtle)]"
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    {trip.insurancePhone}
                  </a>
                </div>
              ) : null}
            </dl>
          ) : (
            <p className="mt-2.5 text-sm text-[var(--vitrip-muted)]">
              Nenhuma apólice registrada.
            </p>
          )}
        </section>

        <section
          aria-labelledby="wallet-agency-heading"
          className="vitrip-card rounded-2xl p-5"
        >
          <h2
            id="wallet-agency-heading"
            className="text-xs font-semibold text-[var(--vitrip-muted)]"
          >
            Contato da agência
          </h2>

          {trip.agencyName || trip.agencyContact || trip.agencyPhone ? (
            <dl className="mt-3 space-y-2.5 text-sm">
              {trip.agencyName ? (
                <div>
                  <dt className="text-xs text-[var(--vitrip-muted)]">Agência</dt>
                  <dd className="font-semibold text-[var(--vitrip-text)]">
                    {trip.agencyName}
                  </dd>
                </div>
              ) : null}
              {trip.agencyContact ? (
                <div>
                  <dt className="text-xs text-[var(--vitrip-muted)]">
                    Consultor(a)
                  </dt>
                  <dd className="font-medium text-[var(--vitrip-text)]">
                    {trip.agencyContact}
                  </dd>
                </div>
              ) : null}
              {trip.agencyPhone ? (
                <div className="pt-1">
                  <a
                    href={`tel:${trip.agencyPhone.replace(/\s+/g, "")}`}
                    data-slop-allow="oversized-number"
                    className="vitrip-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--vitrip-border-strong)] px-3.5 text-sm font-semibold text-[var(--vitrip-accent-ink)] tabular-nums hover:bg-[var(--vitrip-surface-subtle)]"
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    {trip.agencyPhone}
                  </a>
                </div>
              ) : null}
            </dl>
          ) : (
            <p className="mt-2.5 text-sm text-[var(--vitrip-muted)]">
              Nenhum contato cadastrado.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
