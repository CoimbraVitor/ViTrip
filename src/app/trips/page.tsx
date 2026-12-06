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
    <div className="min-h-screen bg-[#F8F9FA]">
      <AppHeader
        mode="auth"
        userEmail={user.email}
        signOutAction={signOutAction}
      />

      <main className="mx-auto max-w-5xl px-4 py-6 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
              Minhas Viagens
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
              Organize cotações A/B/C, voos, seguro e carteira de cada viagem anual.
            </p>
          </div>
          <NewTripForm />
        </div>

        {loadError ? (
          <div
            role="alert"
            className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950"
          >
            <p className="font-bold">Atenção ao banco de dados</p>
            <p className="mt-1">{loadError}</p>
            <p className="mt-2 text-xs">
              Verifique se a migration da Fase 1 (
              <code>supabase/migrations/202612060001_phase1_foundation.sql</code>)
              já foi aplicada no projeto Supabase.
            </p>
          </div>
        ) : null}

        {!loadError && trips.length === 0 ? (
          <section className="mt-8 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-8 text-center">
            <h2 className="text-lg font-bold text-[#0F172A]">
              Nenhuma viagem cadastrada ainda
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#475569]">
              Clique em <strong>Nova Viagem</strong> acima para cadastrar sua primeira viagem ou explore a{" "}
              <Link
                href="/demo"
                className="font-bold text-[#0F4C5C] underline underline-offset-2"
              >
                demonstração de Lisboa
              </Link>
              .
            </p>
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
                  className="group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs transition hover:border-[#0F4C5C] hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#0F4C5C]/10 px-3 py-1 text-xs font-bold text-[#0F4C5C]">
                        {STATUS_LABEL[trip.status] ?? trip.status}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#475569]">
                        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatTripDateRange(trip.startDate, trip.endDate)}
                      </span>
                    </div>

                    <h2 className="mt-3 text-lg font-bold text-[#0F172A] group-hover:text-[#0F4C5C]">
                      {trip.title}
                    </h2>
                    <p className="text-sm text-[#475569]">
                      {trip.destination}
                      {trip.country ? ` • ${trip.country}` : ""}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 text-xs font-semibold text-[#475569]">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5 text-[#0F4C5C]" aria-hidden="true" />
                        {selectedHotel
                          ? `Opção ${selectedHotel.optionLabel}: ${selectedHotel.hotelName}`
                          : `${trip.hotelOptions.length} opção(ões) de hotel`}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Plane className="h-3.5 w-3.5 text-[#0F4C5C]" aria-hidden="true" />
                        {trip.flights.length} voo(s)
                      </span>
                    </div>
                    <ChevronRight
                      className="h-4 w-4 text-[#0F4C5C]"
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
