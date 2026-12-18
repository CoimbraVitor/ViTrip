import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, CalendarDays, ChevronRight, Plane } from "lucide-react";
import { listUserTrips } from "@/application/trip-use-cases";
import { formatTripDateRange, getSelectedHotel } from "@/domain/trip";
import { pluralize } from "@/domain/format";
import {
  FEATURED_WORLD_CITIES,
  backfillWorldWeatherSpots,
  backfillWorldWeatherTargets,
  selectWeatherTargetsFromTrips,
  type ExchangeRate,
  type LiveWeatherSpot,
} from "@/domain/travel-pulse";
import { isMockAiEnabled } from "@/infrastructure/ai/resolve-ai-config";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseTravelPulseReader } from "@/infrastructure/supabase/travel-pulse-repository";
import { SupabaseTripRepository } from "@/infrastructure/supabase/trip-repository";
import { fetchLiveWeatherSpots } from "@/infrastructure/weather/live-weather-client";
import { signOutAction } from "@/app/login/actions";
import { deleteTripAction } from "@/app/trips/actions";
import { AppHeader } from "@/components/layout/AppHeader";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { ExchangeRatesStrip } from "@/components/pulse/ExchangeRatesStrip";
import { WeatherPulseStrip } from "@/components/pulse/WeatherPulseStrip";
import { NewTripForm } from "@/components/trips/NewTripForm";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";

const STATUS_LABEL: Record<string, string> = {
  planning: "Planejando",
  confirmed: "Confirmada",
  completed: "Concluída",
};

function readQueryString(
  value: string | string[] | undefined,
  maxLen: number
): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

export default async function TripsPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const resolvedParams = searchParams ? await searchParams : {};
  const initialDraft =
    readQueryString(resolvedParams.plan, 8) === "1"
      ? {
          title: readQueryString(resolvedParams.title, 120),
          destination: readQueryString(resolvedParams.destination, 120),
          country: readQueryString(resolvedParams.country, 80),
          notes: readQueryString(resolvedParams.notes, 600),
        }
      : null;

  let trips: Awaited<ReturnType<typeof listUserTrips>> = [];
  let exchangeRates: ExchangeRate[] = [];
  let weatherSpots: LiveWeatherSpot[] = [];
  let weatherMode: "trip" | "world" = "world";
  let loadError: string | null = null;

  try {
    const repo = new SupabaseTripRepository(supabase);
    const pulseReader = new SupabaseTravelPulseReader(supabase);
    const [tripsResult, ratesResult] = await Promise.allSettled([
      listUserTrips(repo, user.id),
      pulseReader.listExchangeRates(),
    ]);
    if (tripsResult.status === "fulfilled") {
      trips = tripsResult.value;
    } else {
      throw tripsResult.reason;
    }
    if (ratesResult.status === "fulfilled") {
      exchangeRates = ratesResult.value;
    }

    const tripTargets = selectWeatherTargetsFromTrips(trips, 4);
    const combinedTargets = backfillWorldWeatherTargets(tripTargets, 4);
    const isMock = isMockAiEnabled();

    weatherSpots = await fetchLiveWeatherSpots(combinedTargets, { isMock });

    // If any trip destination couldn't be geocoded, backfill remaining slots with world cities
    if (weatherSpots.length < 4) {
      const worldFallback = await fetchLiveWeatherSpots(FEATURED_WORLD_CITIES, {
        isMock,
      });
      weatherSpots = backfillWorldWeatherSpots(weatherSpots, worldFallback, 4);
    }

    weatherMode = weatherSpots.some((spot) => spot.kind === "trip")
      ? "trip"
      : "world";
  } catch (err) {
    loadError =
      err instanceof Error
        ? err.message
        : "Não foi possível carregar suas viagens.";
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--vitrip-bg)]">
      <AppHeader
        mode="auth"
        userEmail={user.email}
        signOutAction={signOutAction}
      />

      <main
        id="main-content"
        className="mx-auto max-w-5xl px-4 py-6 pb-24 md:pb-16"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--vitrip-text)] sm:text-3xl">
            Minhas viagens
          </h1>
          <NewTripForm initialDraft={initialDraft} />
        </div>

        {exchangeRates.length > 0 || weatherSpots.length > 0 ? (
          <div className="mt-5 space-y-3">
            {exchangeRates.length > 0 ? (
              <ExchangeRatesStrip rates={exchangeRates} />
            ) : null}
            <WeatherPulseStrip
              initialSpots={weatherSpots}
              mode={weatherMode}
            />
          </div>
        ) : null}

        {loadError ? (
          <div
            role="alert"
            className="mt-6 rounded-2xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] p-4 text-sm text-[var(--vitrip-text)]"
          >
            <p className="font-semibold">Erro ao consultar viagens</p>
            <p className="mt-1">{loadError}</p>
          </div>
        ) : null}

        {!loadError && trips.length === 0 ? (
          <section className="vitrip-card mt-8 rounded-2xl border-dashed p-8 text-center">
            <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
              Nenhuma viagem cadastrada ainda
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--vitrip-muted)]">
              Clique em Nova Viagem acima para informar destino, datas e PDFs, ou explore o roteiro completo de demonstração.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Link
                href="/demo"
                prefetch={true}
                className="vitrip-press inline-flex min-h-11 items-center rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-sm font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
              >
                Abrir demonstração
              </Link>
              <Link
                href="/travelers"
                prefetch={true}
                className="vitrip-press inline-flex min-h-11 items-center rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
              >
                Cadastrar viajantes
              </Link>
            </div>
          </section>
        ) : null}

        {trips.length > 0 ? (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {trips.map((trip) => {
              const selectedHotel = getSelectedHotel(trip.hotelOptions);
              return (
                <article
                  key={trip.id}
                  data-testid={`trip-card-${trip.id}`}
                  className="vitrip-card flex min-w-0 flex-col justify-between rounded-2xl p-5 transition-[border-color] duration-150 hover:border-[var(--vitrip-accent-ink)]"
                >
                  <Link
                    href={`/trips/${trip.id}`}
                    prefetch={true}
                    className="group block min-w-0 flex-1 focus-visible:rounded-xl"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                        {STATUS_LABEL[trip.status] ?? trip.status}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
                        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatTripDateRange(trip.startDate, trip.endDate)}
                      </span>
                    </div>

                    <h2 className="mt-2 text-lg font-semibold tracking-tight text-[var(--vitrip-text)] transition-colors group-hover:text-[var(--vitrip-accent-ink)]">
                      {trip.title}
                    </h2>
                    <p className="text-sm text-[var(--vitrip-muted)]">
                      {trip.destination}
                      {trip.country ? `, ${trip.country}` : ""}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Building2
                          className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                          aria-hidden="true"
                        />
                        {selectedHotel
                          ? selectedHotel.hotelName
                          : pluralize(trip.hotelOptions.length, "hotel", "hotéis")}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Plane
                          className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                          aria-hidden="true"
                        />
                        {pluralize(trip.flights.length, "voo", "voos")}
                      </span>
                    </div>
                  </Link>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--vitrip-divider)] pt-3">
                    <Link
                      href={`/trips/${trip.id}`}
                      prefetch={true}
                      className="vitrip-press inline-flex min-h-11 items-center gap-1 rounded-xl pr-2 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:underline"
                    >
                      <span>Abrir viagem</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>

                    <ConfirmActionButton
                      label={`Excluir viagem ${trip.title}`}
                      confirmLabel="Excluir"
                      ariaLabel={`Excluir viagem ${trip.title}`}
                      iconOnly
                      formAction={deleteTripAction.bind(null, trip.id)}
                      testId={`delete-trip-card-${trip.id}`}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}
      </main>

      <MobileBottomNav />
    </div>
  );
}
