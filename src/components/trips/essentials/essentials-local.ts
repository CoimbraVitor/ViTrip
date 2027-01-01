import type {
  PackingItem,
  PackingSourceTripSummary,
  PackingSuggestionDraft,
  TripReservation,
} from "@/domain/essentials";

export interface LocalEssentialsSnapshot {
  packingItems?: PackingItem[];
  packingSeeded?: boolean;
  reservations?: TripReservation[];
  reservationsSeeded?: boolean;
  noticesReadAt?: string | null;
}

export interface DemoPackingSourceTrip extends PackingSourceTripSummary {
  items: readonly PackingSuggestionDraft[];
}

export const DEMO_PACKING_SOURCE_TRIPS: readonly DemoPackingSourceTrip[] = [
  {
    tripId: "demo-source-buenos-aires",
    title: "Buenos Aires",
    destination: "Buenos Aires, Argentina",
    startDate: "2025-10-12",
    itemCount: 6,
    items: [
      { label: "Passaporte válido", category: "documents" },
      { label: "Cópia do seguro viagem no celular", category: "documents" },
      { label: "Adaptador universal de tomada", category: "electronics" },
      { label: "Fone com cancelamento de ruído", category: "electronics" },
      { label: "Saco para roupa suja", category: "clothes" },
      { label: "Protetor labial", category: "other" },
    ],
  },
  {
    tripId: "demo-source-florianopolis",
    title: "Florianópolis",
    destination: "Florianópolis, Brasil",
    startDate: "2026-01-18",
    itemCount: 5,
    items: [
      { label: "Chinelo", category: "clothes" },
      { label: "Mochila dobrável para passeios", category: "clothes" },
      { label: "Cabo USB reserva", category: "electronics" },
      { label: "Garrafa reutilizável", category: "other" },
      { label: "Protetor solar facial", category: "other" },
    ],
  },
];

function getLocalStorageKey(tripId: string): string {
  return `vitrip:essentials:v1:${tripId}`;
}

export function readLocalEssentialsSnapshot(
  tripId: string
): LocalEssentialsSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getLocalStorageKey(tripId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalEssentialsSnapshot;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function writeLocalEssentialsSnapshot(
  tripId: string,
  snapshot: LocalEssentialsSnapshot
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      getLocalStorageKey(tripId),
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore storage quota or private mode failures
  }
}
