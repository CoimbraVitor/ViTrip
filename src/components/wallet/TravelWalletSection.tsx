"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Luggage,
  Phone,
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
      // Clipboard API may be unavailable on restricted origins.
    }
  }

  return (
    <div className="space-y-4">
      {/* Selected Hotel */}
      <section
        aria-labelledby="wallet-hotel-heading"
        className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="wallet-hotel-heading"
            className="text-sm font-semibold text-[#475569]"
          >
            Hotel selecionado
          </h2>
          {selectedHotel ? (
            <span className="rounded-md bg-[#0F4C5C] px-2.5 py-0.5 text-xs font-semibold text-white">
              Opção {selectedHotel.optionLabel}
            </span>
          ) : null}
        </div>

        {selectedHotel ? (
          <div className="mt-2.5 space-y-3">
            <div>
              <p className="text-lg font-bold text-[#0F172A]">
                {selectedHotel.hotelName}
              </p>
              {selectedHotel.address ? (
                <p className="mt-0.5 text-sm text-[#475569]">
                  {selectedHotel.address}
                </p>
              ) : null}
            </div>

            <p className="text-sm font-medium text-[#0F172A]">
              {formatCurrencyValue(
                selectedHotel.priceTotal,
                selectedHotel.currency
              )}
              {selectedHotel.mealPlan ? ` · ${selectedHotel.mealPlan}` : ""}
            </p>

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
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#0F4C5C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0A3642]"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Abrir no Maps
                </a>
              ) : null}

              {selectedHotel.address ? (
                <button
                  type="button"
                  onClick={() => copyValue("hotel-addr", selectedHotel.address)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#F8F9FA]"
                >
                  {copiedKey === "hotel-addr" ? (
                    <>
                      <Check className="h-4 w-4 text-[#0F4C5C]" aria-hidden="true" />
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
          <div className="mt-3 space-y-3">
            <p className="text-sm text-[#475569]">
              Nenhuma opção de hotel selecionada ainda.
            </p>
            {onSelectHotelsTab ? (
              <button
                type="button"
                onClick={onSelectHotelsTab}
                className="inline-flex min-h-11 items-center rounded-lg bg-[#0F4C5C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0A3642]"
              >
                Comparar hotéis
              </button>
            ) : null}
          </div>
        )}
      </section>

      {/* Flights — hairline-divided rows, zero nested cards */}
      <section
        aria-labelledby="wallet-flights-heading"
        className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5"
      >
        <h2
          id="wallet-flights-heading"
          className="text-sm font-semibold text-[#475569]"
        >
          Voos e bagagem
        </h2>

        {trip.flights.length === 0 ? (
          <p className="mt-2.5 text-sm text-[#475569]">
            Nenhum voo cadastrado para esta viagem.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[#E2E8F0]">
            {trip.flights.map((flight) => (
              <li
                key={flight.id}
                className="py-3.5 first:pt-1 last:pb-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#0F4C5C] px-2 py-0.5 text-xs font-semibold text-white">
                      {DIRECTION_LABEL[flight.direction] ?? flight.direction}
                    </span>
                    <span className="text-sm font-semibold text-[#0F172A]">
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
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F8F9FA]"
                        title="Copiar localizador"
                      >
                        {copiedKey === `ref-${flight.id}` ? (
                          <Check className="h-3.5 w-3.5 text-[#0F4C5C]" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
                        )}
                        <span className="font-mono">{flight.bookingReference}</span>
                      </button>
                    ) : null}
                    {onDeleteFlight ? (
                      <button
                        type="button"
                        disabled={deletingFlightId === flight.id}
                        onClick={() => onDeleteFlight(flight.id)}
                        className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-red-200 text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
                        aria-label={`Remover voo ${flight.flightNumber}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-baseline gap-2 text-base font-bold text-[#0F172A]">
                  <span>{flight.departureAirport}</span>
                  <span className="text-[#B84B0A]" aria-hidden="true">
                    →
                  </span>
                  <span>{flight.arrivalAirport}</span>
                  {flight.departureAt || flight.arrivalAt ? (
                    <span className="text-xs font-medium text-[#475569]">
                      {flight.departureAt}
                      {flight.arrivalAt ? ` → ${flight.arrivalAt}` : ""}
                    </span>
                  ) : null}
                </div>

                {flight.baggageAllowance ? (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#0F4C5C]">
                    <Luggage className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{flight.baggageAllowance}</span>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Insurance & Agency — clean two-column cards, no icon tile spam */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section
          aria-labelledby="wallet-insurance-heading"
          className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5"
        >
          <h2
            id="wallet-insurance-heading"
            className="text-sm font-semibold text-[#475569]"
          >
            Seguro viagem
          </h2>

          {trip.insuranceProvider || trip.insurancePolicyNumber ? (
            <dl className="mt-3 space-y-2.5 text-sm">
              <div>
                <dt className="text-xs text-[#475569]">Seguradora</dt>
                <dd className="font-semibold text-[#0F172A]">
                  {trip.insuranceProvider || "Não informada"}
                </dd>
              </div>
              {trip.insurancePolicyNumber ? (
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <dt className="text-xs text-[#475569]">Apólice</dt>
                    <dd
                      data-slop-allow="oversized-number"
                      className="font-mono text-sm font-bold text-[#0F172A]"
                    >
                      {trip.insurancePolicyNumber}
                    </dd>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      copyValue("policy", trip.insurancePolicyNumber)
                    }
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#CBD5E1] px-3 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F8F9FA]"
                  >
                    {copiedKey === "policy" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#0F4C5C]" aria-hidden="true" />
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
                    data-slop-allow="oversized-number"
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#CBD5E1] px-3.5 text-sm font-semibold text-[#0F4C5C] transition-colors hover:bg-[#F8F9FA]"
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    {trip.insurancePhone}
                  </a>
                </div>
              ) : null}
            </dl>
          ) : (
            <p className="mt-2.5 text-sm text-[#475569]">
              Nenhuma apólice registrada ainda.
            </p>
          )}
        </section>

        <section
          aria-labelledby="wallet-agency-heading"
          className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5"
        >
          <h2
            id="wallet-agency-heading"
            className="text-sm font-semibold text-[#475569]"
          >
            Contato da agência
          </h2>

          {trip.agencyName || trip.agencyContact || trip.agencyPhone ? (
            <dl className="mt-3 space-y-2.5 text-sm">
              {trip.agencyName ? (
                <div>
                  <dt className="text-xs text-[#475569]">Agência</dt>
                  <dd className="font-semibold text-[#0F172A]">
                    {trip.agencyName}
                  </dd>
                </div>
              ) : null}
              {trip.agencyContact ? (
                <div>
                  <dt className="text-xs text-[#475569]">Consultor(a)</dt>
                  <dd className="font-medium text-[#0F172A]">
                    {trip.agencyContact}
                  </dd>
                </div>
              ) : null}
              {trip.agencyPhone ? (
                <div className="pt-1">
                  <a
                    href={`tel:${trip.agencyPhone.replace(/\s+/g, "")}`}
                    data-slop-allow="oversized-number"
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#CBD5E1] px-3.5 text-sm font-semibold text-[#0F4C5C] transition-colors hover:bg-[#F8F9FA]"
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    {trip.agencyPhone}
                  </a>
                </div>
              ) : null}
            </dl>
          ) : (
            <p className="mt-2.5 text-sm text-[#475569]">
              Nenhum contato de agência cadastrado.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
