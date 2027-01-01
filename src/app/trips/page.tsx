import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  MapPin,
  Plane,
} from "lucide-react";
import { listUserTrips } from "@/application/trip-use-cases";
import {
  findLastTripProfile,
  formatTripDateRange,
  type TripWithDetails,
} from "@/domain/trip";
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
import { fetchVerifiedPlacePhoto } from "@/infrastructure/places/wikimedia-photo-client";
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
import { HolidayIdeasSection } from "@/components/trips/HolidayIdeasSection";
import { NewTripForm } from "@/components/trips/NewTripForm";
import { TripQuickStatusControl } from "@/components/trips/TripQuickStatusControl";
import {
  HOLIDAY_IDEAS,
  partitionAndSortTrips,
  type HolidayIdeaItem,
} from "@/components/trips/holiday-ideas";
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

function primaryDestinationName(destination: string): string {
  return (
    destination
      .split(/[/,&•|-]|\be\b/i)
      .map((s) => s.trim())
      .find((s) => s.length >= 2) ?? destination.trim()
  );
}

function computeTripDays(startDate: string, endDate: string): number | null {
  const start = Date.parse(`${startDate}T12:00:00Z`);
  const end = Date.parse(`${endDate}T12:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return Math.round((end - start) / (24 * 60 * 60 * 1000)) + 1;
}

function computeTripBadge(
  status: string,
  startDate: string,
  endDate: string
): { label: string; highlight: boolean } {
  if (status === "completed") {
    return { label: "Concluída", highlight: false };
  }
  const today = new Date();
  const todayMidnight = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate()
  );
  const startMs = Date.parse(`${startDate}T00:00:00Z`);
  const endMs = Date.parse(`${endDate}T00:00:00Z`);

  if (!Number.isNaN(startMs) && !Number.isNaN(endMs)) {
    if (todayMidnight >= startMs && todayMidnight <= endMs) {
      return { label: "Em andamento", highlight: true };
    }
    const diffDays = Math.round(
      (startMs - todayMidnight) / (24 * 60 * 60 * 1000)
    );
    if (diffDays > 0 && diffDays <= 90) {
      return {
        label: diffDays === 1 ? "Amanhã" : `Em ${diffDays} dias`,
        highlight: true,
      };
    }
  }

  return {
    label: STATUS_LABEL[status] ?? status,
    highlight: status === "confirmed",
  };
}

function renderTripCard(trip: TripWithDetails, coverUrl: string | undefined) {
  const days = computeTripDays(trip.startDate, trip.endDate);
  const badge = computeTripBadge(trip.status, trip.startDate, trip.endDate);

  return (
    <article
      key={trip.id}
      data-testid={`trip-card-${trip.id}`}
      className="vitrip-card group flex min-w-0 flex-col overflow-hidden rounded-[20px] transition-[border-color,transform] duration-150 hover:border-[var(--vitrip-accent-ink)]"
    >
      <Link
        href={`/trips/${trip.id}`}
        prefetch={true}
        className="block min-w-0 flex-1 focus-visible:outline-none"
      >
        {/* 65% Editorial Cover Photo Area */}
        <div className="relative h-[196px] w-full overflow-hidden bg-gradient-to-br from-[#B12400] via-[#D63C18] to-[#5B180B]">
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverUrl}
              alt={`${trip.destination}${trip.country ? `, ${trip.country}` : ""}`}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_28%_22%,rgba(255,218,210,0.28),transparent_55%)]"
            >
              <MapPin className="h-12 w-12 text-white/30" />
            </div>
          )}

          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-black/20"
          />

          {/* Floating Pills on Photo */}
          <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold shadow-sm ${
                badge.highlight
                  ? "bg-[var(--vitrip-accent)] text-white"
                  : "bg-white/95 text-[#271814]"
              }`}
            >
              {badge.label}
            </span>
            {days ? (
              <span className="font-mono-spec rounded-full bg-black/55 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-md">
                {pluralize(days, "dia", "dias")}
              </span>
            ) : null}
          </div>

          {/* Destination tag pinned neatly at bottom-left of photo */}
          <div className="absolute right-3 bottom-3 left-3 flex items-center gap-1.5 text-xs font-semibold text-white/95 drop-shadow-sm">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {trip.destination}
              {trip.country ? ` · ${trip.country}` : ""}
            </span>
          </div>
        </div>

        {/* 35% Crisp 2-Line Metadata */}
        <div className="px-4 pt-3.5 pb-2">
          <h3 className="font-display truncate text-[19px] font-bold leading-snug text-[var(--vitrip-text)] transition-colors group-hover:text-[var(--vitrip-accent-ink)]">
            {trip.title}
          </h3>
          <div className="font-mono-spec mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[var(--vitrip-muted)]">
            <span className="inline-flex items-center gap-1">
              <CalendarDays
                className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                aria-hidden="true"
              />
              {formatTripDateRange(trip.startDate, trip.endDate)}
            </span>
            {trip.flights.length > 0 ? (
              <span className="inline-flex items-center gap-1">
                <span>·</span>
                <Plane
                  className="h-3.5 w-3.5 text-[var(--vitrip-secondary)]"
                  aria-hidden="true"
                />
                {pluralize(trip.flights.length, "voo", "voos")}
              </span>
            ) : null}
          </div>
        </div>
      </Link>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--vitrip-divider)] px-3.5 py-2">
        <Link
          href={`/trips/${trip.id}`}
          prefetch={true}
          className="vitrip-press inline-flex min-h-11 items-center gap-1 rounded-full pr-1.5 text-xs font-bold text-[var(--vitrip-accent-ink)] hover:underline"
        >
          <span>Mapa e roteiro</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>

        <div className="flex items-center gap-1.5">
          <TripQuickStatusControl
            tripId={trip.id}
            tripTitle={trip.title}
            status={trip.status}
          />
          <ConfirmActionButton
            label={`Excluir viagem ${trip.title}`}
            confirmLabel="Excluir"
            ariaLabel={`Excluir viagem ${trip.title}`}
            iconOnly
            formAction={deleteTripAction.bind(null, trip.id)}
            testId={`delete-trip-card-${trip.id}`}
          />
        </div>
      </div>
    </article>
  );
}

export const dynamic = "force-dynamic";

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
  const tripPhotos = new Map<string, string>();
  const ideaPhotos = new Map<string, string>();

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

    const { upcomingTrips: prioritizedUpcoming, completedTrips: prioritizedCompleted } =
      partitionAndSortTrips(trips);
    const photoTargets = [...prioritizedUpcoming, ...prioritizedCompleted].slice(
      0,
      12
    );

    const tripTargets = selectWeatherTargetsFromTrips(trips, 4);
    const combinedTargets = backfillWorldWeatherTargets(tripTargets, 4);
    const isMock = isMockAiEnabled();

    // Fetch live weather + verified Wikimedia destination covers in parallel (0 cost)
    const [weatherRes, coverResults, ideaCoverResults] = await Promise.all([
      fetchLiveWeatherSpots(combinedTargets, { isMock }),
      Promise.allSettled(
        photoTargets.map(async (trip) => {
          const city = primaryDestinationName(trip.destination);
          const photo = await fetchVerifiedPlacePhoto({
            name: city,
            cityName: city,
            isCityQuery: true,
            isMock,
          });
          return { id: trip.id, url: photo?.imageUrl ?? null };
        })
      ),
      Promise.allSettled(
        HOLIDAY_IDEAS.map(async (idea) => {
          const photo = await fetchVerifiedPlacePhoto({
            name: idea.queryName,
            cityName: idea.destination,
            isCityQuery: true,
            isMock,
          });
          return { id: idea.id, url: photo?.imageUrl ?? null };
        })
      ),
    ]);

    weatherSpots = weatherRes;

    for (const res of coverResults) {
      if (res.status === "fulfilled" && res.value.url) {
        tripPhotos.set(res.value.id, res.value.url);
      }
    }
    for (const res of ideaCoverResults) {
      if (res.status === "fulfilled" && res.value.url) {
        ideaPhotos.set(res.value.id, res.value.url);
      }
    }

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

  const lastTripProfile = findLastTripProfile(trips);
  const { upcomingTrips, completedTrips } = partitionAndSortTrips(trips);
  const holidayIdeasWithPhotos: HolidayIdeaItem[] = HOLIDAY_IDEAS.map(
    (idea) => ({
      ...idea,
      photoUrl: ideaPhotos.get(idea.id) ?? null,
    })
  );

  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--vitrip-bg)]">
      <AppHeader
        mode="auth"
        userEmail={user.email}
        signOutAction={signOutAction}
      />

      <main
        id="main-content"
        className="mx-auto max-w-5xl space-y-6 px-4 py-5 pb-28 md:pb-16"
      >
        {/* Airbnb-style Floating Search / Action Pill */}
        <section aria-label="Criar ou importar viagem">
          <NewTripForm
            initialDraft={initialDraft}
            lastTripProfile={lastTripProfile}
            variant="pill"
          />
        </section>

        {/* Compact Live Travel Pulse (Exchange + Collapsible Weather) */}
        {exchangeRates.length > 0 || weatherSpots.length > 0 ? (
          <div className="space-y-2.5">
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
            className="rounded-[20px] border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] p-4 text-sm text-[var(--vitrip-text)]"
          >
            <p className="font-bold">Erro ao consultar viagens</p>
            <p className="mt-1">{loadError}</p>
          </div>
        ) : null}

        {/* Minhas Viagens — Separated into Upcoming/Ongoing vs. Collapsible Completed */}
        <section aria-labelledby="my-trips-heading" className="space-y-5">
          <div className="flex items-baseline justify-between gap-3">
            <h1
              id="my-trips-heading"
              className="font-display text-[28px] font-bold tracking-tight text-[var(--vitrip-text)] sm:text-3xl"
            >
              Minhas viagens
            </h1>
            {trips.length > 0 ? (
              <span className="font-mono-spec text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                {pluralize(trips.length, "viagem", "viagens")}
              </span>
            ) : null}
          </div>

          {!loadError && trips.length === 0 ? (
            <div className="vitrip-card rounded-[20px] border-dashed p-8 text-center">
              <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]">
                <Compass className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold tracking-tight text-[var(--vitrip-text)]">
                Nenhuma viagem cadastrada ainda
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--vitrip-muted)]">
                Toque na barra acima para criar um roteiro ou importar um PDF da
                agência, ou explore a viagem pronta de Lisboa &amp; Sintra.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <Link
                  href="/demo"
                  prefetch={true}
                  className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-5 text-sm font-bold text-white shadow-sm hover:bg-[var(--vitrip-accent-hover)]"
                >
                  <span>Explorar demonstração</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/next-trip"
                  prefetch={true}
                  className="vitrip-press inline-flex min-h-11 items-center rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-5 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
                >
                  Descobrir destinos
                </Link>
              </div>
            </div>
          ) : null}

          {trips.length > 0 ? (
            <div className="space-y-5">
              {/* Próximas e em andamento */}
              <div
                data-testid="upcoming-trips-section"
                className="space-y-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-lg font-bold tracking-tight text-[var(--vitrip-text)]">
                    Próximas e em andamento
                  </h2>
                  <span className="font-mono-spec text-xs font-semibold text-[var(--vitrip-muted)]">
                    {pluralize(upcomingTrips.length, "viagem", "viagens")}
                  </span>
                </div>

                {upcomingTrips.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {upcomingTrips.map((trip) =>
                      renderTripCard(trip, tripPhotos.get(trip.id))
                    )}
                  </div>
                ) : (
                  <div className="vitrip-card rounded-[20px] border-dashed px-5 py-6 text-center">
                    <p className="font-display text-base font-bold text-[var(--vitrip-text)]">
                      Nenhuma viagem futura planejada
                    </p>
                    <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[var(--vitrip-muted)]">
                      Use a barra acima para montar um novo roteiro ou escolha
                      uma das ideias para o próximo feriado abaixo.
                    </p>
                  </div>
                )}
              </div>

              {/* Viagens concluídas (collapsible <details>) */}
              {completedTrips.length > 0 ? (
                <details
                  data-testid="completed-trips-details"
                  open={upcomingTrips.length === 0}
                  className="vitrip-disclosure group rounded-[20px] border border-dashed border-[var(--vitrip-border)] bg-[var(--vitrip-surface)]/80"
                >
                  <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 py-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-[var(--vitrip-success)]"
                          aria-hidden="true"
                        />
                        <span className="font-display text-sm font-bold text-[var(--vitrip-text)]">
                          Viagens concluídas
                        </span>
                        <span className="font-mono-spec rounded-full bg-[var(--vitrip-surface-low)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--vitrip-muted)]">
                          {pluralize(completedTrips.length, "viagem", "viagens")}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                        Sincronizadas automaticamente com o Passaporte
                      </p>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[var(--vitrip-accent-ink)]">
                      <span className="group-open:hidden">Expandir</span>
                      <span className="hidden group-open:inline">Recolher</span>
                      <ChevronDown
                        className="h-4 w-4 transition-transform duration-150 group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </span>
                  </summary>

                  <div className="space-y-3 border-t border-[var(--vitrip-divider)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--vitrip-muted)]">
                      <span>
                        Destinos concluídos aparecem no seu mapa de países e
                        cidades visitadas.
                      </span>
                      <Link
                        href="/passport"
                        prefetch={true}
                        className="vitrip-press inline-flex min-h-11 items-center gap-1 rounded-full px-2 font-bold text-[var(--vitrip-accent-ink)] hover:underline"
                      >
                        <span>Ver no Passaporte</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {completedTrips.map((trip) =>
                        renderTripCard(trip, tripPhotos.get(trip.id))
                      )}
                    </div>
                  </div>
                </details>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Horizontal Snap Carousel + Editorial Modal — "Ideias para o próximo feriado" */}
        <HolidayIdeasSection ideas={holidayIdeasWithPhotos} />
      </main>

      <MobileBottomNav />
    </div>
  );
}
