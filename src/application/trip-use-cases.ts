import type {
  FlightSegment,
  HotelOption,
  Trip,
  TripRepository,
  TripWithDetails,
} from "@/domain/trip";
import {
  createFlightSchema,
  createHotelOptionSchema,
  createTripSchema,
  updateHotelOptionSchema,
  updateTripWalletSchema,
} from "./trip-schemas";

export async function listUserTrips(
  repo: TripRepository,
  userId: string
): Promise<TripWithDetails[]> {
  return repo.listByUser(userId);
}

export async function getUserTripDetails(
  repo: TripRepository,
  userId: string,
  tripId: string
): Promise<TripWithDetails | null> {
  return repo.getById(userId, tripId);
}

export async function createUserTrip(
  repo: TripRepository,
  userId: string,
  rawInput: unknown
): Promise<Trip> {
  const input = createTripSchema.parse(rawInput);
  return repo.create(userId, input);
}

export async function updateUserTripWallet(
  repo: TripRepository,
  userId: string,
  tripId: string,
  rawInput: unknown
): Promise<Trip> {
  const input = updateTripWalletSchema.parse(rawInput);
  return repo.update(userId, tripId, input);
}

export async function deleteUserTrip(
  repo: TripRepository,
  userId: string,
  tripId: string
): Promise<void> {
  return repo.remove(userId, tripId);
}

export async function addTripHotelOption(
  repo: TripRepository,
  userId: string,
  rawInput: unknown
): Promise<HotelOption> {
  const input = createHotelOptionSchema.parse(rawInput);
  return repo.addHotelOption(userId, input);
}

export async function updateTripHotelOption(
  repo: TripRepository,
  userId: string,
  optionId: string,
  rawInput: unknown
): Promise<HotelOption> {
  if (!repo.updateHotelOption) {
    throw new Error("Edição de hotel não suportada neste repositório.");
  }
  const input = updateHotelOptionSchema.parse(rawInput);
  return repo.updateHotelOption(userId, optionId, input);
}

export async function chooseTripHotelOption(
  repo: TripRepository,
  userId: string,
  tripId: string,
  optionId: string
): Promise<void> {
  return repo.selectHotelOption(userId, tripId, optionId);
}

export async function deleteTripHotelOption(
  repo: TripRepository,
  userId: string,
  optionId: string
): Promise<void> {
  return repo.removeHotelOption(userId, optionId);
}

export async function addTripFlight(
  repo: TripRepository,
  userId: string,
  rawInput: unknown
): Promise<FlightSegment> {
  const input = createFlightSchema.parse(rawInput);
  return repo.addFlight(userId, input);
}

export async function deleteTripFlight(
  repo: TripRepository,
  userId: string,
  flightId: string
): Promise<void> {
  return repo.removeFlight(userId, flightId);
}
