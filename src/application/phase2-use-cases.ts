import type {
  Attraction,
  DiningRecommendation,
  ItineraryDay,
  ItineraryRepository,
} from "@/domain/itinerary";
import type { TravelerProfile, TravelerRepository } from "@/domain/traveler";
import {
  createAttractionSchema,
  createDiningSchema,
  createItineraryDaySchema,
  travelerProfileSchema,
  updateAttractionSchema,
} from "./phase2-schemas";

export async function listUserTravelers(
  repo: TravelerRepository,
  userId: string
): Promise<TravelerProfile[]> {
  return repo.listByUser(userId);
}

export async function listTripTravelers(
  repo: TravelerRepository,
  userId: string,
  tripId: string
): Promise<TravelerProfile[]> {
  return repo.listByTrip(userId, tripId);
}

export async function createTravelerProfile(
  repo: TravelerRepository,
  userId: string,
  rawInput: unknown
): Promise<TravelerProfile> {
  const input = travelerProfileSchema.parse(rawInput);
  return repo.create(userId, input);
}

export async function updateTravelerProfile(
  repo: TravelerRepository,
  userId: string,
  travelerId: string,
  rawInput: unknown
): Promise<TravelerProfile> {
  const input = travelerProfileSchema.parse(rawInput);
  return repo.update(userId, travelerId, input);
}

export async function deleteTravelerProfile(
  repo: TravelerRepository,
  userId: string,
  travelerId: string
): Promise<void> {
  return repo.remove(userId, travelerId);
}

export async function linkTravelerToTrip(
  repo: TravelerRepository,
  userId: string,
  tripId: string,
  travelerId: string
): Promise<void> {
  return repo.linkToTrip(userId, tripId, travelerId);
}

export async function unlinkTravelerFromTrip(
  repo: TravelerRepository,
  userId: string,
  tripId: string,
  travelerId: string
): Promise<void> {
  return repo.unlinkFromTrip(userId, tripId, travelerId);
}

export async function listTripItinerary(
  repo: ItineraryRepository,
  userId: string,
  tripId: string
): Promise<ItineraryDay[]> {
  return repo.listDaysByTrip(userId, tripId);
}

export async function addItineraryDay(
  repo: ItineraryRepository,
  userId: string,
  rawInput: unknown
): Promise<ItineraryDay> {
  const input = createItineraryDaySchema.parse(rawInput);
  return repo.createDay(userId, input);
}

export async function deleteItineraryDay(
  repo: ItineraryRepository,
  userId: string,
  dayId: string
): Promise<void> {
  return repo.removeDay(userId, dayId);
}

export async function addDayAttraction(
  repo: ItineraryRepository,
  userId: string,
  rawInput: unknown
): Promise<Attraction> {
  const input = createAttractionSchema.parse(rawInput);
  return repo.createAttraction(userId, input);
}

export async function updateDayAttraction(
  repo: ItineraryRepository,
  userId: string,
  attractionId: string,
  rawInput: unknown
): Promise<Attraction> {
  const input = updateAttractionSchema.parse(rawInput);
  return repo.updateAttraction(userId, attractionId, input);
}

export async function setDayAttractionVisited(
  repo: ItineraryRepository,
  userId: string,
  attractionId: string,
  visited: boolean
): Promise<void> {
  return repo.toggleAttractionVisited(userId, attractionId, visited);
}

export async function moveDayAttraction(
  repo: ItineraryRepository,
  userId: string,
  attractionId: string,
  targetDayId: string
): Promise<void> {
  return repo.moveAttractionToDay(userId, attractionId, targetDayId);
}

export async function deleteDayAttraction(
  repo: ItineraryRepository,
  userId: string,
  attractionId: string
): Promise<void> {
  return repo.removeAttraction(userId, attractionId);
}

export async function addAttractionDining(
  repo: ItineraryRepository,
  userId: string,
  rawInput: unknown
): Promise<DiningRecommendation> {
  const input = createDiningSchema.parse(rawInput);
  return repo.createDining(userId, input);
}

export async function deleteAttractionDining(
  repo: ItineraryRepository,
  userId: string,
  diningId: string
): Promise<void> {
  return repo.removeDining(userId, diningId);
}
