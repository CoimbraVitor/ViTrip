import type { TripWithDetails } from "@/domain/trip";

export const OPEN_NEW_TRIP_EVENT = "vitrip:open-new-trip";

export interface HolidayIdeaDraft {
  title: string;
  destination: string;
  country: string;
  notes: string;
}

export interface HolidayIdeaDefinition {
  id: string;
  title: string;
  destination: string;
  country: string;
  countryCode: string;
  daysLabel: string;
  bestSeason: string;
  vibeTag: string;
  whyGo: string;
  highlights: readonly [string, string, string];
  gradient: string;
  queryName: string;
}

export interface HolidayIdeaItem extends HolidayIdeaDefinition {
  photoUrl: string | null;
}

export const HOLIDAY_IDEAS: readonly HolidayIdeaDefinition[] = [
  {
    id: "buzios",
    title: "Búzios & Arraial",
    destination: "Búzios",
    country: "Brasil",
    countryCode: "BR",
    daysLabel: "3 a 4 dias",
    bestSeason: "Abr a jun e set a nov · menos chuvas",
    vibeTag: "Praias e passeio de barco",
    whyGo:
      "A península reúne mais de vinte praias de águas claras com acesso rápido entre enseadas calmas e mirantes. Em um dia de bate-volta até Arraial do Cabo, o passeio de barco passa por águas transparentes e areia branca. À noite, a Rua das Pedras concentra restaurantes e cafés fáceis de percorrer a pé.",
    highlights: [
      "Praias da Ferradura, João Fernandes e Azeda",
      "Passeio de barco pelas Prainhas do Pontal do Atalaia em Arraial",
      "Caminhada ao entardecer na Orla Bardot e Rua das Pedras",
    ],
    gradient: "from-[#005F9D] via-[#0B779B] to-[#0F766E]",
    queryName: "Armação dos Búzios",
  },
  {
    id: "santiago",
    title: "Santiago & Andes",
    destination: "Santiago",
    country: "Chile",
    countryCode: "CL",
    daysLabel: "4 a 5 dias",
    bestSeason: "Set a nov e mar a mai · céu limpo (jun a ago para neve)",
    vibeTag: "Cordilheira, vinhos e bairros a pé",
    whyGo:
      "A capital chilena tem metrô eficiente, parques arborizados e a Cordilheira dos Andes como pano de fundo. Dá para combinar bairros culturais como Lastarria e Bellavista com vinícolas nos vales do Maipo ou Casablanca. No inverno, centros de montanha como Valle Nevado e Farellones ficam a menos de duas horas.",
    highlights: [
      "Vista panorâmica do Cerro San Cristóbal e bairro Lastarria",
      "Degustação em vinícolas do Vale do Maipo ou Casablanca",
      "Passeio de dia inteiro para Cajón del Maipo ou Valle Nevado",
    ],
    gradient: "from-[#9D422D] via-[#B12400] to-[#4A1C12]",
    queryName: "Santiago",
  },
  {
    id: "mendoza",
    title: "Mendoza & Vinícolas",
    destination: "Mendoza",
    country: "Argentina",
    countryCode: "AR",
    daysLabel: "4 dias",
    bestSeason: "Mar a mai (vindima) e set a nov · clima seco",
    vibeTag: "Enoturismo e alta montanha",
    whyGo:
      "Referência sul-americana em vinhos Malbec, Mendoza organiza passeios por bodegas históricas e restaurantes harmonizados aos pés dos Andes. As regiões de Luján de Cuyo, Maipú e Vale do Uco permitem montar roteiros com reserva prévia e traslados curtos. Um dia pela estrada de alta montanha leva até a Puente del Inca e mirantes do Aconcágua.",
    highlights: [
      "Almoço harmonizado em bodegas de Luján de Cuyo ou Vale do Uco",
      "Parque General San Martín e praças arborizadas no centro",
      "Estrada de alta montanha até a Puente del Inca e mirante do Aconcágua",
    ],
    gradient: "from-[#742412] via-[#92400E] to-[#372622]",
    queryName: "Mendoza",
  },
  {
    id: "ouro-preto",
    title: "Ouro Preto & Tiradentes",
    destination: "Ouro Preto",
    country: "Brasil",
    countryCode: "BR",
    daysLabel: "3 a 4 dias",
    bestSeason: "Abr a set · tempo seco",
    vibeTag: "História e gastronomia mineira",
    whyGo:
      "O conjunto barroco de Ouro Preto guarda igrejas esculpidas por Aleijadinho, museus da Inconfidência e mirantes entre ladeiras de pedra. A cerca de duas horas de carro, Tiradentes oferece ruas planas, ateliês locais e cozinhas autorais mineiras. É um roteiro curto que funciona bem de carro ou com transfer saindo de Belo Horizonte.",
    highlights: [
      "Igreja de São Francisco de Assis e Praça Tiradentes em Ouro Preto",
      "Museu da Inconfidência e passeio pela Mina da Passagem",
      "Centro histórico de Tiradentes, Largo das Forras e restaurantes autorais",
    ],
    gradient: "from-[#B12400] via-[#D63C18] to-[#742412]",
    queryName: "Ouro Preto",
  },
] as const;

export function buildHolidayIdeaDraft(
  idea: Pick<
    HolidayIdeaDefinition,
    "title" | "destination" | "country" | "daysLabel" | "bestSeason" | "highlights"
  >
): HolidayIdeaDraft {
  const notes = `Sugestão: ${idea.daysLabel}. Melhor época: ${idea.bestSeason}. Destaques: ${idea.highlights.join("; ")}.`;
  return {
    title: idea.title,
    destination: idea.destination,
    country: idea.country,
    notes: notes.slice(0, 600),
  };
}

export function buildHolidayIdeaPlanUrl(
  idea: Pick<
    HolidayIdeaDefinition,
    "title" | "destination" | "country" | "daysLabel" | "bestSeason" | "highlights"
  >
): string {
  const draft = buildHolidayIdeaDraft(idea);
  const params = new URLSearchParams({
    plan: "1",
    title: draft.title,
    destination: draft.destination,
    country: draft.country,
    notes: draft.notes,
  });
  return `/trips?${params.toString()}`;
}

export interface PartitionedTrips<T extends Pick<TripWithDetails, "status" | "startDate" | "endDate">> {
  upcomingTrips: T[];
  completedTrips: T[];
}

function parseIsoDayUtc(iso: string): number {
  const ms = Date.parse(`${iso}T00:00:00Z`);
  return Number.isNaN(ms) ? Number.POSITIVE_INFINITY : ms;
}

/**
 * Separates trips into "Próximas e em andamento" (status !== "completed")
 * and "Viagens concluídas" (status === "completed").
 * Upcoming trips are ordered by ongoing first, then nearest start date ascending,
 * then past non-completed trips by most recent start date descending.
 * Completed trips are ordered by most recent start date descending.
 */
export function partitionAndSortTrips<
  T extends Pick<TripWithDetails, "status" | "startDate" | "endDate">,
>(trips: readonly T[], referenceDate: Date = new Date()): PartitionedTrips<T> {
  const todayUtc = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate()
  );

  const upcoming: T[] = [];
  const completed: T[] = [];

  for (const trip of trips) {
    if (trip.status === "completed") {
      completed.push(trip);
    } else {
      upcoming.push(trip);
    }
  }

  const classifyUpcoming = (trip: T): number => {
    const startMs = parseIsoDayUtc(trip.startDate);
    const endMs = parseIsoDayUtc(trip.endDate);
    if (startMs <= todayUtc && endMs >= todayUtc) return 0; // Em andamento
    if (startMs > todayUtc) return 1; // Próxima futura
    return 2; // Data passada ainda não concluída
  };

  upcoming.sort((a, b) => {
    const bucketA = classifyUpcoming(a);
    const bucketB = classifyUpcoming(b);
    if (bucketA !== bucketB) return bucketA - bucketB;

    const startA = parseIsoDayUtc(a.startDate);
    const startB = parseIsoDayUtc(b.startDate);
    if (bucketA === 2) {
      return startB - startA;
    }
    return startA - startB;
  });

  completed.sort((a, b) => {
    const startA = parseIsoDayUtc(a.startDate);
    const startB = parseIsoDayUtc(b.startDate);
    return startB - startA;
  });

  return { upcomingTrips: upcoming, completedTrips: completed };
}
