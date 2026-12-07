export type TripStatus = "planning" | "confirmed" | "completed";
export type FlightDirection = "outbound" | "return" | "connection";

export interface HotelOption {
  id: string;
  tripId: string;
  optionLabel: string;
  hotelName: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  checkIn: string | null;
  checkOut: string | null;
  priceTotal: number | null;
  currency: string;
  mealPlan: string;
  notes: string;
  isSelected: boolean;
}

export interface FlightSegment {
  id: string;
  tripId: string;
  direction: FlightDirection;
  airline: string;
  flightNumber: string;
  departureAirport: string;
  arrivalAirport: string;
  departureAt: string;
  arrivalAt: string;
  baggageAllowance: string;
  bookingReference: string;
}

export interface Trip {
  id: string;
  userId: string;
  title: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
  insuranceProvider: string;
  insurancePolicyNumber: string;
  insurancePhone: string;
  agencyName: string;
  agencyContact: string;
  agencyPhone: string;
  notes: string;
  createdAt: string;
}

export interface TripWithDetails extends Trip {
  hotelOptions: HotelOption[];
  flights: FlightSegment[];
}

export interface CreateTripInput {
  title: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
  insuranceProvider: string;
  insurancePolicyNumber: string;
  insurancePhone: string;
  agencyName: string;
  agencyContact: string;
  agencyPhone: string;
  notes: string;
}

export interface UpdateTripWalletInput {
  title: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
  insuranceProvider: string;
  insurancePolicyNumber: string;
  insurancePhone: string;
  agencyName: string;
  agencyContact: string;
  agencyPhone: string;
  notes: string;
}

export interface CreateHotelOptionInput {
  tripId: string;
  optionLabel: string;
  hotelName: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  checkIn: string | null;
  checkOut: string | null;
  priceTotal: number | null;
  currency: string;
  mealPlan: string;
  notes: string;
  isSelected: boolean;
}

export interface CreateFlightInput {
  tripId: string;
  direction: FlightDirection;
  airline: string;
  flightNumber: string;
  departureAirport: string;
  arrivalAirport: string;
  departureAt: string;
  arrivalAt: string;
  baggageAllowance: string;
  bookingReference: string;
}

export interface TripRepository {
  listByUser(userId: string): Promise<TripWithDetails[]>;
  getById(userId: string, tripId: string): Promise<TripWithDetails | null>;
  create(userId: string, input: CreateTripInput): Promise<Trip>;
  update(userId: string, tripId: string, input: UpdateTripWalletInput): Promise<Trip>;
  remove(userId: string, tripId: string): Promise<void>;
  addHotelOption(userId: string, input: CreateHotelOptionInput): Promise<HotelOption>;
  selectHotelOption(userId: string, tripId: string, optionId: string): Promise<void>;
  removeHotelOption(userId: string, optionId: string): Promise<void>;
  addFlight(userId: string, input: CreateFlightInput): Promise<FlightSegment>;
  removeFlight(userId: string, flightId: string): Promise<void>;
}

export const OFFLINE_WALLET_STORAGE_KEY = "vitrip:offline-wallet:v1";

export function getSelectedHotel(options: HotelOption[]): HotelOption | null {
  return options.find((opt) => opt.isSelected) ?? null;
}

export function getSelectedHotelMapPoint(options: HotelOption[]): {
  name: string;
  optionLabel: string;
  address: string;
  latitude: number;
  longitude: number;
} | null {
  const selected = getSelectedHotel(options);
  if (
    !selected ||
    selected.latitude === null ||
    selected.longitude === null ||
    !Number.isFinite(selected.latitude) ||
    !Number.isFinite(selected.longitude) ||
    (selected.latitude === 0 && selected.longitude === 0)
  ) {
    return null;
  }
  return {
    name: selected.hotelName,
    optionLabel: selected.optionLabel,
    address: selected.address,
    latitude: selected.latitude,
    longitude: selected.longitude,
  };
}

export function selectHotelOptionInList(
  options: HotelOption[],
  optionId: string
): HotelOption[] {
  const exists = options.some((opt) => opt.id === optionId);
  if (!exists) return options;
  return options.map((opt) => ({
    ...opt,
    isSelected: opt.id === optionId,
  }));
}

export function nextHotelOptionLabel(options: HotelOption[]): string {
  const used = new Set(options.map((opt) => opt.optionLabel.trim().toUpperCase()));
  for (let code = 65; code <= 90; code += 1) {
    const label = String.fromCharCode(code);
    if (!used.has(label)) return label;
  }
  return `OP-${options.length + 1}`;
}

export function formatTripDateRange(startDate: string, endDate: string): string {
  const parse = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    if (!y || !m || !d) return null;
    return { y, m, d };
  };
  const s = parse(startDate);
  const e = parse(endDate);
  if (!s || !e) return `${startDate} - ${endDate}`;

  const pad = (n: number) => String(n).padStart(2, "0");
  if (s.y === e.y) {
    return `${pad(s.d)}/${pad(s.m)} a ${pad(e.d)}/${pad(e.m)}/${e.y}`;
  }
  return `${pad(s.d)}/${pad(s.m)}/${s.y} a ${pad(e.d)}/${pad(e.m)}/${e.y}`;
}

export function formatCurrencyValue(
  amount: number | null,
  currency: string
): string {
  if (amount === null || Number.isNaN(amount)) return "A definir";
  try {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: currency || "BRL",
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function buildGoogleMapsUrl(params: {
  latitude?: number | null;
  longitude?: number | null;
  query: string;
}): string {
  const target =
    params.latitude !== null &&
    params.latitude !== undefined &&
    params.longitude !== null &&
    params.longitude !== undefined
      ? `${params.latitude},${params.longitude}`
      : params.query;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(target)}`;
}

export function buildUberUrl(params: {
  latitude: number;
  longitude: number;
  nickname: string;
}): string {
  const qs = new URLSearchParams({
    action: "setPickup",
    pickup: "my_location",
    "dropoff[latitude]": String(params.latitude),
    "dropoff[longitude]": String(params.longitude),
    "dropoff[nickname]": params.nickname,
  });
  return `https://m.uber.com/ul/?${qs.toString()}`;
}
