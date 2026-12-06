"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Car,
  Info,
  MapPin,
  Sparkles,
  Users,
  Utensils,
  Wallet,
} from "lucide-react";
import type { DemoTripBundle, DiningCategory } from "@/domain/demo";
import {
  buildGoogleMapsUrl,
  buildUberUrl,
  formatTripDateRange,
  selectHotelOptionInList,
} from "@/domain/trip";
import { TravelWalletSection } from "@/components/wallet/TravelWalletSection";
import { HotelOptionsBoard } from "@/components/wallet/HotelOptionsBoard";

type DemoTab = "wallet" | "hotels" | "itinerary" | "personas";

const DINING_LABEL: Record<DiningCategory, string> = {
  fast_food: "Fast Food",
  cost_benefit: "Custo-Benefício",
  must_try: "Indispensável",
};

const MOBILITY_LABEL: Record<string, string> = {
  low_effort: "Baixo esforço (evitar escadarias)",
  moderate: "Moderada",
  high: "Alta mobilidade",
};

export function DemoTripExplorer({ bundle }: { bundle: DemoTripBundle }) {
  const [activeTab, setActiveTab] = useState<DemoTab>("wallet");
  const [hotelOptions, setHotelOptions] = useState(bundle.trip.hotelOptions);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [foodFilter, setFoodFilter] = useState<DiningCategory | "all">("all");

  const liveTrip = {
    ...bundle.trip,
    hotelOptions,
  };

  const currentDay =
    bundle.days.find((d) => d.dayNumber === selectedDay) ?? bundle.days[0];

  function handleSelectHotel(optionId: string) {
    setHotelOptions((prev) => selectHotelOptionInList(prev, optionId));
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 pb-16">
      {/* Hero Trip Banner */}
      <section className="rounded-2xl bg-[#0F4C5C] p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Demonstração interativa • Dados fictícios • 0 tokens
          </span>
          <span className="text-xs font-semibold text-white/90">
            {formatTripDateRange(liveTrip.startDate, liveTrip.endDate)}
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {liveTrip.title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-white/90">
          {liveTrip.notes}
        </p>
      </section>

      {/* Primary Mobile-First Tab Bar */}
      <nav
        aria-label="Seções da viagem de demonstração"
        className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {(
          [
            { id: "wallet", label: "Carteira", icon: Wallet },
            { id: "hotels", label: "Hotéis (A/B/C)", icon: Building2 },
            { id: "itinerary", label: "Roteiro & Comida", icon: Utensils },
            { id: "personas", label: "Personas & IA", icon: Users },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-pressed={active}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition ${
                active
                  ? "bg-[#0F4C5C] text-white shadow-xs"
                  : "border border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F8F9FA]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === "wallet" ? (
          <TravelWalletSection
            trip={liveTrip}
            onSelectHotelsTab={() => setActiveTab("hotels")}
          />
        ) : null}

        {activeTab === "hotels" ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 text-sm text-[#475569]">
              Teste trocar entre <strong>Opção A, B e C</strong> abaixo — o hotel ativo na <strong>Carteira de Viagem</strong> atualiza instantaneamente sem consumir tokens.
            </div>
            <HotelOptionsBoard
              options={hotelOptions}
              onSelect={handleSelectHotel}
            />
          </div>
        ) : null}

        {activeTab === "itinerary" && currentDay ? (
          <div className="space-y-5">
            {/* Day Selector */}
            <div className="flex flex-wrap gap-2">
              {bundle.days.map((day) => (
                <button
                  key={day.dayNumber}
                  type="button"
                  onClick={() => setSelectedDay(day.dayNumber)}
                  aria-pressed={selectedDay === day.dayNumber}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-bold transition ${
                    selectedDay === day.dayNumber
                      ? "bg-[#0F4C5C] text-white"
                      : "border border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A]"
                  }`}
                >
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                  Dia {day.dayNumber}
                </button>
              ))}
            </div>

            {/* Anti-McDonald's Food Filter */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-4">
              <p className="text-xs font-bold tracking-wide text-[#475569] uppercase">
                Combate ao &ldquo;Efeito McDonald&apos;s&rdquo; — Filtrar onde comer
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {(
                  [
                    { id: "all", label: "Todas" },
                    { id: "fast_food", label: "Fast Food" },
                    { id: "cost_benefit", label: "Custo-Benefício" },
                    { id: "must_try", label: "Indispensável" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFoodFilter(item.id)}
                    aria-pressed={foodFilter === item.id}
                    className={`min-h-11 rounded-xl px-3.5 text-xs font-bold transition ${
                      foodFilter === item.id
                        ? "bg-[#C2510E] text-white"
                        : "border border-[#CBD5E1] bg-[#F8F9FA] text-[#0F172A]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Day Summary */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5">
              <h2 className="text-lg font-bold text-[#0F172A]">
                Dia {currentDay.dayNumber}: {currentDay.title}
              </h2>
              <p className="mt-1 text-sm text-[#475569]">{currentDay.summary}</p>
            </div>

            {/* Attractions */}
            {currentDay.attractions.map((attr) => {
              const filteredDining =
                foodFilter === "all"
                  ? attr.diningOptions
                  : attr.diningOptions.filter((d) => d.category === foodFilter);

              return (
                <article
                  key={attr.id}
                  className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0F4C5C] text-xs font-bold text-white">
                        {attr.orderIndex}
                      </span>
                      <h3 className="mt-2 text-lg font-bold text-[#0F172A]">
                        {attr.name}
                      </h3>
                      <p className="mt-1 text-sm text-[#475569]">
                        {attr.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                    <div className="rounded-xl bg-[#F8F9FA] p-3">
                      <span className="font-bold text-[#0F4C5C]">
                        Melhor horário:
                      </span>{" "}
                      <span className="text-[#0F172A]">
                        {attr.bestTimeToVisit}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#F8F9FA] p-3">
                      <span className="font-bold text-[#0F4C5C]">
                        Curiosidade:
                      </span>{" "}
                      <span className="text-[#0F172A]">{attr.curiosities}</span>
                    </div>
                  </div>

                  {attr.physicalEffortWarning ? (
                    <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#E36414]/40 bg-[#FFF4EC] p-3.5 text-sm text-[#0F172A]">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#B84B0A]"
                        aria-hidden="true"
                      />
                      <p>
                        <strong className="text-[#B84B0A]">
                          Alerta de esforço físico:
                        </strong>{" "}
                        {attr.physicalEffortWarning}
                      </p>
                    </div>
                  ) : null}

                  <div className="mt-4 flex flex-wrap gap-2">
                    <a
                      href={buildGoogleMapsUrl({
                        latitude: attr.latitude,
                        longitude: attr.longitude,
                        query: attr.name,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#0F4C5C] px-4 text-xs font-bold text-white"
                    >
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                      Google Maps
                    </a>
                    <a
                      href={buildUberUrl({
                        latitude: attr.latitude,
                        longitude: attr.longitude,
                        nickname: attr.name,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#0F172A] bg-[#FFFFFF] px-4 text-xs font-bold text-[#0F172A]"
                    >
                      <Car className="h-4 w-4" aria-hidden="true" />
                      Chamar Uber
                    </a>
                  </div>

                  {/* Nearby Food */}
                  <div className="mt-5 border-t border-[#E2E8F0] pt-4">
                    <h4 className="text-sm font-bold text-[#0F172A]">
                      Onde comer por perto ({filteredDining.length})
                    </h4>
                    <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                      {filteredDining.map((food) => (
                        <div
                          key={food.id}
                          className="rounded-xl border border-[#E2E8F0] bg-[#F8F9FA] p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-md bg-[#0F4C5C]/10 px-2 py-0.5 text-xs font-bold text-[#0F4C5C]">
                              {DINING_LABEL[food.category]}
                            </span>
                            <span className="text-xs font-bold text-[#475569]">
                              {food.priceRange} • {food.walkingMinutes} min
                            </span>
                          </div>
                          <p className="mt-2 text-sm font-bold text-[#0F172A]">
                            {food.name}
                          </p>
                          <p className="mt-1 text-xs text-[#475569]">
                            {food.specialty}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}

        {activeTab === "personas" ? (
          <div className="space-y-6">
            {/* Travelers */}
            <section aria-labelledby="demo-personas-heading">
              <h2
                id="demo-personas-heading"
                className="text-base font-bold text-[#0F172A]"
              >
                Viajantes (Personas Fictícias)
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                {bundle.travelers.map((t) => (
                  <article
                    key={t.id}
                    className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-[#0F172A]">
                        {t.name}, {t.age} anos
                      </h3>
                      <span className="rounded-full bg-[#0F4C5C]/10 px-3 py-1 text-xs font-bold text-[#0F4C5C]">
                        {MOBILITY_LABEL[t.mobilityLevel] ?? t.mobilityLevel}
                      </span>
                    </div>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div>
                        <dt className="text-xs font-bold text-[#475569]">
                          Profissão &amp; Interesses
                        </dt>
                        <dd className="text-[#0F172A]">
                          {t.professionInterests}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold text-[#475569]">
                          Mobilidade
                        </dt>
                        <dd className="text-[#0F172A]">{t.mobilityNotes}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold text-[#475569]">
                          Alimentação
                        </dt>
                        <dd className="text-[#0F172A]">
                          {t.dietaryPreferences}
                        </dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </div>
            </section>

            {/* AI Auditor Alerts */}
            <section aria-labelledby="demo-alerts-heading">
              <h2
                id="demo-alerts-heading"
                className="text-base font-bold text-[#0F172A]"
              >
                Alertas da IA Auditora (Simulados — 0 tokens)
              </h2>
              <div className="mt-3 space-y-3">
                {bundle.alerts.map((alert) => {
                  const isWarn = alert.severity !== "info";
                  return (
                    <article
                      key={alert.id}
                      className={`rounded-2xl border p-5 ${
                        isWarn
                          ? "border-[#E36414]/40 bg-[#FFF4EC]"
                          : "border-[#0F4C5C]/25 bg-[#FFFFFF]"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {isWarn ? (
                          <AlertTriangle
                            className="mt-0.5 h-5 w-5 shrink-0 text-[#B84B0A]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Info
                            className="mt-0.5 h-5 w-5 shrink-0 text-[#0F4C5C]"
                            aria-hidden="true"
                          />
                        )}
                        <div className="space-y-1.5">
                          <h3 className="text-base font-bold text-[#0F172A]">
                            {alert.title}
                          </h3>
                          <p className="text-sm text-[#0F172A]">
                            {alert.description}
                          </p>
                          <p className="text-sm font-semibold text-[#0F4C5C]">
                            Recomendação: {alert.recommendation}
                          </p>
                          <p className="text-xs font-medium text-[#475569]">
                            Fonte: {alert.sourceLabel}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        ) : null}
      </div>
    </main>
  );
}
