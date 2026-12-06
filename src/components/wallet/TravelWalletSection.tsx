"use client";

import { useState } from "react";
import {
  Building2,
  Check,
  Copy,
  ExternalLink,
  Luggage,
  Phone,
  Plane,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  buildGoogleMapsUrl,
  formatCurrencyValue,
  getSelectedHotel,
  type TripWithDetails,
} from "@/domain/trip";

interface TravelWalletSectionProps {
  trip: TripWithDetails;
  onSelectHotelsTab?: () => void;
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
  onSelectHotelsTab,
  onDeleteFlight,
  deletingFlightId,
}: TravelWalletSectionProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const selectedHotel = getSelectedHotel(trip.hotelOptions);

  async function copyValue(key: string, value: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard API may be unavailable on non-HTTPS origins; ignore gracefully.
    }
  }

  return (
    <div className="space-y-4">
      {/* Selected Hotel Card */}
      <section
        aria-labelledby="wallet-hotel-heading"
        className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F4C5C]/10 text-[#0F4C5C]">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2
              id="wallet-hotel-heading"
              className="text-base font-bold text-[#0F172A]"
            >
              Hotel Selecionado
            </h2>
          </div>
          {selectedHotel ? (
            <span className="inline-flex items-center rounded-full bg-[#0F4C5C] px-3 py-1 text-xs font-bold text-white">
              Opção {selectedHotel.optionLabel}
            </span>
          ) : null}
        </div>

        {selectedHotel ? (
          <div className="mt-4 space-y-3">
            <div>
              <p className="text-lg font-bold text-[#0F172A]">
                {selectedHotel.hotelName}
              </p>
              {selectedHotel.address ? (
                <p className="mt-1 text-sm text-[#475569]">
                  {selectedHotel.address}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-lg bg-[#F8F9FA] px-2.5 py-1.5 text-[#0F172A] border border-[#E2E8F0]">
                Total:{" "}
                {formatCurrencyValue(
                  selectedHotel.priceTotal,
                  selectedHotel.currency
                )}
              </span>
              {selectedHotel.mealPlan ? (
                <span className="rounded-lg bg-[#F8F9FA] px-2.5 py-1.5 text-[#0F172A] border border-[#E2E8F0]">
                  {selectedHotel.mealPlan}
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {selectedHotel.address ||
              (selectedHotel.latitude !== null &&
                selectedHotel.longitude !== null) ? (
                <a
                  href={buildGoogleMapsUrl({
                    latitude: selectedHotel.latitude,
                    longitude: selectedHotel.longitude,
                    query: `${selectedHotel.hotelName} ${selectedHotel.address}`,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#0F4C5C] px-4 text-sm font-semibold text-white transition hover:bg-[#0A3642]"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Abrir no Maps
                </a>
              ) : null}

              {selectedHotel.address ? (
                <button
                  type="button"
                  onClick={() => copyValue("hotel-addr", selectedHotel.address)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-sm font-semibold text-[#0F172A] transition hover:bg-[#F8F9FA]"
                >
                  {copiedKey === "hotel-addr" ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-[#475569]" aria-hidden="true" />
                      Copiar endereço
                    </>
                  )}
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8F9FA] p-4">
            <p className="text-sm text-[#475569]">
              Nenhuma opção de hotel marcada como selecionada ainda.
            </p>
            {onSelectHotelsTab ? (
              <button
                type="button"
                onClick={onSelectHotelsTab}
                className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-[#0F4C5C] px-4 text-sm font-semibold text-white"
              >
                Comparar opções de hotel
              </button>
            ) : null}
          </div>
        )}
      </section>

      {/* Flights Card */}
      <section
        aria-labelledby="wallet-flights-heading"
        className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F4C5C]/10 text-[#0F4C5C]">
            <Plane className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2
            id="wallet-flights-heading"
            className="text-base font-bold text-[#0F172A]"
          >
            Voos &amp; Bagagem
          </h2>
        </div>

        {trip.flights.length === 0 ? (
          <p className="mt-3 text-sm text-[#475569]">
            Nenhum voo cadastrado ainda para esta viagem.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {trip.flights.map((flight) => (
              <div
                key={flight.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8F9FA] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-[#0F4C5C] px-2.5 py-0.5 text-xs font-bold text-white">
                      {DIRECTION_LABEL[flight.direction] ?? flight.direction}
                    </span>
                    <span className="text-sm font-bold text-[#0F172A]">
                      {flight.airline} • {flight.flightNumber}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {flight.bookingReference ? (
                      <button
                        type="button"
                        onClick={() =>
                          copyValue(`ref-${flight.id}`, flight.bookingReference)
                        }
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 text-xs font-bold text-[#0F172A]"
                        title="Copiar localizador"
                      >
                        {copiedKey === `ref-${flight.id}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
                        )}
                        {flight.bookingReference}
                      </button>
                    ) : null}
                    {onDeleteFlight ? (
                      <button
                        type="button"
                        disabled={deletingFlightId === flight.id}
                        onClick={() => onDeleteFlight(flight.id)}
                        className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-red-200 bg-[#FFFFFF] text-red-700 hover:bg-red-50 disabled:opacity-50"
                        aria-label={`Remover voo ${flight.flightNumber}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-base font-bold text-[#0F172A]">
                  <span>{flight.departureAirport}</span>
                  <span className="text-[#B84B0A]" aria-hidden="true">
                    →
                  </span>
                  <span>{flight.arrivalAirport}</span>
                  {flight.departureAt || flight.arrivalAt ? (
                    <span className="text-xs font-medium text-[#475569]">
                      ({flight.departureAt}
                      {flight.arrivalAt ? ` → ${flight.arrivalAt}` : ""})
                    </span>
                  ) : null}
                </div>

                {flight.baggageAllowance ? (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#0F4C5C]">
                    <Luggage className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{flight.baggageAllowance}</span>
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Insurance & Agency Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section
          aria-labelledby="wallet-insurance-heading"
          className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F4C5C]/10 text-[#0F4C5C]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2
              id="wallet-insurance-heading"
              className="text-base font-bold text-[#0F172A]"
            >
              Seguro Viagem
            </h2>
          </div>

          {trip.insuranceProvider || trip.insurancePolicyNumber ? (
            <dl className="mt-4 space-y-2 text-sm">
              <div>
                <dt className="text-xs font-semibold text-[#475569]">
                  Seguradora
                </dt>
                <dd className="font-semibold text-[#0F172A]">
                  {trip.insuranceProvider || "Não informada"}
                </dd>
              </div>
              {trip.insurancePolicyNumber ? (
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <dt className="text-xs font-semibold text-[#475569]">
                      Apólice
                    </dt>
                    <dd className="font-mono text-sm font-bold text-[#0F172A]">
                      {trip.insurancePolicyNumber}
                    </dd>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      copyValue("policy", trip.insurancePolicyNumber)
                    }
                    className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-[#CBD5E1] px-3 text-xs font-semibold text-[#0F172A]"
                  >
                    {copiedKey === "policy" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        Copiada
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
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
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#F8F9FA] px-3.5 text-sm font-semibold text-[#0F4C5C] border border-[#E2E8F0]"
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    {trip.insurancePhone}
                  </a>
                </div>
              ) : null}
            </dl>
          ) : (
            <p className="mt-3 text-sm text-[#475569]">
              Nenhuma apólice de seguro registrada ainda.
            </p>
          )}
        </section>

        <section
          aria-labelledby="wallet-agency-heading"
          className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF4EC] text-[#B84B0A]">
              <Phone className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2
              id="wallet-agency-heading"
              className="text-base font-bold text-[#0F172A]"
            >
              Contato da Agência
            </h2>
          </div>

          {trip.agencyName || trip.agencyContact || trip.agencyPhone ? (
            <dl className="mt-4 space-y-2 text-sm">
              {trip.agencyName ? (
                <div>
                  <dt className="text-xs font-semibold text-[#475569]">
                    Agência
                  </dt>
                  <dd className="font-semibold text-[#0F172A]">
                    {trip.agencyName}
                  </dd>
                </div>
              ) : null}
              {trip.agencyContact ? (
                <div>
                  <dt className="text-xs font-semibold text-[#475569]">
                    Consultor(a)
                  </dt>
                  <dd className="font-medium text-[#0F172A]">
                    {trip.agencyContact}
                  </dd>
                </div>
              ) : null}
              {trip.agencyPhone ? (
                <div className="pt-1">
                  <a
                    href={`tel:${trip.agencyPhone.replace(/\s+/g, "")}`}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#F8F9FA] px-3.5 text-sm font-semibold text-[#0F4C5C] border border-[#E2E8F0]"
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    {trip.agencyPhone}
                  </a>
                </div>
              ) : null}
            </dl>
          ) : (
            <p className="mt-3 text-sm text-[#475569]">
              Nenhum contato de agência cadastrado.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
