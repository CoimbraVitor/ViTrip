import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, CalendarDays, ChevronRight, Plane } from "lucide-react";
import { listUserTrips } from "@/application/trip-use-cases";
import { formatTripDateRange, getSelectedHotel } from "@/domain/trip";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseTripRepository } from "@/infrastructure/supabase/trip-repository";
import { signOutAction } from "@/app/login/actions";
import { AppHeader } from "@/components/layout/AppHeader";
import { NewTripForm } from "@/components/trips/NewTripForm";

const STATUS_LABEL: Record<string, string> = {
  planning: "Planejando",
  confirmed: "Confirmada",
  completed: "Concluída",
};

export default async function TripsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let trips: Awaited<ReturnType<typeof listUserTrips>> = [];
  let loadError: string | null = null;

  try {
    const repo = new SupabaseTripRepository(supabase);
    trips = await listUserTrips(repo, user.id);
  } catch (err) {
    loadError =
      err instanceof Error
        ? err.message
        : "Não foi possível carregar suas viagens.";
  }

  return (
    <div className="min-h-screen bg-[#F5F5F7]">
      <AppHeader
        mode="auth"
        userEmail={user.email}
        signOutAction={signOutAction}
      />

      <main className="mx-auto max-w-5xl px-4 py-6 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#1D1D1F] sm:text-3xl">
              Minhas viagens
            </h1>
            <p className="mt-1 text-sm text-[#515154]">
              Cotações de hotel, voos, mapa e documentos de cada viagem.
            </p>
          </div>
          <NewTripForm />
        </div>

        {loadError ? (
          <div
            role="alert"
            className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
          >
            <p className="font-semibold">Erro ao consultar viagens</p>
            <p className="mt-1">{loadError}</p>
          </div>
        ) : null}

        {!loadError && trips.length === 0 ? (
          <section className="mt-8 rounded-2xl border border-dashed border-black/[0.12] bg-[#FFFFFF] p-8 text-center">
            <h2 className="text-base font-semibold tracking-tight text-[#1D1D1F]">
              Nenhuma viagem cadastrada
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#515154]">
              Clique em Nova Viagem para começar ou veja o exemplo pronto de Lisboa e Sintra.
            </p>
            <Link
              href="/demo"
              className="vitrip-press mt-4 inline-flex min-h-11 items-center rounded-xl border border-black/[0.1] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#0066CC] hover:bg-[#F5F5F7]"
            >
              Abrir demonstração
            </Link>
          </section>
        ) : null}

        {trips.length > 0 ? (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {trips.map((trip) => {
              const selectedHotel = getSelectedHotel(trip.hotelOptions);
              return (
                <Link
                  key={trip.id}
                  href={`/trips/${trip.id}`}
                  className="vitrip-press group flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-[#FFFFFF] p-5 hover:border-[#0066CC]"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0066CC]">
                        {STATUS_LABEL[trip.status] ?? trip.status}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#515154] tabular-nums">
                        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatTripDateRange(trip.startDate, trip.endDate)}
                      </span>
                    </div>

                    <h2 className="mt-2 text-lg font-semibold tracking-tight text-[#1D1D1F] transition-colors group-hover:text-[#0066CC]">
                      {trip.title}
                    </h2>
                    <p className="text-sm text-[#515154]">
                      {trip.destination}
                      {trip.country ? `, ${trip.country}` : ""}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-3 text-xs font-medium text-[#515154] tabular-nums">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5 text-[#0066CC]" aria-hidden="true" />
                        {selectedHotel
                          ? `Opção ${selectedHotel.optionLabel}: ${selectedHotel.hotelName}`
                          : `${trip.hotelOptions.length} opção(ões) de hotel`}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Plane className="h-3.5 w-3.5 text-[#0066CC]" aria-hidden="true" />
                        {trip.flights.length} voo(s)
                      </span>
                    </div>
                    <ChevronRight
                      className="h-4 w-4 text-[#0066CC]"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        ) : null}
      </main>
    </div>
  );
}
