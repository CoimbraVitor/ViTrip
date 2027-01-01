"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { formatActionError } from "@/application/format-action-error";
import { extractedTripPdfSchema } from "@/application/phase3-schemas";
import {
  addTripFlight,
  addTripHotelOption,
  chooseTripHotelOption,
  createUserTrip,
  deleteTripFlight,
  deleteTripHotelOption,
  deleteUserTrip,
  updateTripHotelOption,
  updateUserTripWallet,
} from "@/application/trip-use-cases";
import {
  computeHotelStayGroup,
  deriveTripSummaryFromLegs,
  nextHotelOptionLabel,
  type TripLeg,
  type TripProfile,
  type TripStatus,
} from "@/domain/trip";
import {
  tripLegSchema,
  tripProfileSchema,
  tripStatusSchema,
} from "@/application/trip-schemas";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseTripRepository } from "@/infrastructure/supabase/trip-repository";

const updateTripStatusInputSchema = z.object({
  tripId: z.string().uuid("ID de viagem inválido"),
  status: tripStatusSchema,
});

function extractTripPayloadFromFormData(formData: FormData) {
  let tripLegs: TripLeg[] | null = null;
  const rawLegs = String(formData.get("tripLegs") ?? "").trim();
  if (rawLegs) {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawLegs);
    } catch {
      throw new Error("Formato inválido na lista de cidades da viagem.");
    }
    if (Array.isArray(parsedJson) && parsedJson.length > 0) {
      tripLegs = parsedJson.map((item) => tripLegSchema.parse(item));
    }
  }

  const derived =
    tripLegs && tripLegs.length > 0
      ? deriveTripSummaryFromLegs(tripLegs)
      : null;

  let tripProfile: TripProfile | null | undefined = undefined;
  if (formData.has("tripProfile")) {
    const rawProfile = String(formData.get("tripProfile") ?? "").trim();
    if (!rawProfile) {
      tripProfile = null;
    } else {
      let parsedProfileJson: unknown;
      try {
        parsedProfileJson = JSON.parse(rawProfile);
      } catch {
        throw new Error("Formato inválido no perfil da viagem.");
      }
      tripProfile = tripProfileSchema.parse(parsedProfileJson);
    }
  }

  return {
    title: formData.get("title"),
    destination: derived?.destination || formData.get("destination"),
    country: derived ? derived.country : (formData.get("country") ?? ""),
    startDate: derived?.startDate || formData.get("startDate"),
    endDate: derived?.endDate || formData.get("endDate"),
    tripLegs,
    ...(tripProfile !== undefined ? { tripProfile } : {}),
    status: formData.get("status") ?? "planning",
    insuranceProvider: formData.get("insuranceProvider") ?? "",
    insurancePolicyNumber: formData.get("insurancePolicyNumber") ?? "",
    insurancePhone: formData.get("insurancePhone") ?? "",
    agencyName: formData.get("agencyName") ?? "",
    agencyContact: formData.get("agencyContact") ?? "",
    agencyPhone: formData.get("agencyPhone") ?? "",
    notes: formData.get("notes") ?? "",
  };
}

export interface ActionResult {
  ok: boolean;
  error: string | null;
}

async function requireAuthenticatedRepo() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return {
    userId: user.id,
    repo: new SupabaseTripRepository(supabase),
  };
}

export async function createTripAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();
  let createdId: string | null = null;

  try {
    const trip = await createUserTrip(
      repo,
      userId,
      extractTripPayloadFromFormData(formData)
    );
    createdId = trip.id;
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath("/trips");
  redirect(`/trips/${createdId}`);
}

export async function createTripWithIdAction(formData: FormData): Promise<{
  ok: boolean;
  tripId: string | null;
  error: string | null;
  extrasWarning?: string | null;
}> {
  const { userId, repo } = await requireAuthenticatedRepo();

  try {
    const trip = await createUserTrip(
      repo,
      userId,
      extractTripPayloadFromFormData(formData)
    );

    // Optional hotels & flights extracted from PDF during creation
    let extrasWarning: string | null = null;
    const rawExtras = String(formData.get("extractedExtras") ?? "").trim();
    if (rawExtras) {
      try {
        const parsedExtras = extractedTripPdfSchema
          .pick({ hotels: true, flights: true })
          .parse(JSON.parse(rawExtras));

        const usedOptions: Array<{ optionLabel: string }> = [];
        const selectedGroups = new Set<string>();
        for (let i = 0; i < parsedExtras.hotels.length; i += 1) {
          const h = parsedExtras.hotels[i];
          const optionLabel = nextHotelOptionLabel(
            usedOptions as Parameters<typeof nextHotelOptionLabel>[0]
          );
          usedOptions.push({ optionLabel });
          const checkIn = h.checkIn ?? trip.startDate;
          const checkOut = h.checkOut ?? trip.endDate;
          const stay = computeHotelStayGroup({
            address: h.address,
            city: h.city,
            checkIn,
            checkOut,
          });
          const shouldSelect = !selectedGroups.has(stay.key);
          if (shouldSelect) selectedGroups.add(stay.key);

          await addTripHotelOption(repo, userId, {
            tripId: trip.id,
            optionLabel,
            hotelName: h.hotelName,
            address: h.address,
            city: h.city || stay.city,
            stayGroup: stay.key,
            latitude: null,
            longitude: null,
            checkIn,
            checkOut,
            priceTotal: h.priceTotal,
            currency: h.currency || "BRL",
            mealPlan: h.mealPlan,
            notes: h.notes,
            isSelected: shouldSelect,
          });
        }

        for (const f of parsedExtras.flights) {
          await addTripFlight(repo, userId, {
            tripId: trip.id,
            direction: f.direction,
            airline: f.airline,
            flightNumber: f.flightNumber,
            departureAirport: f.departureAirport,
            arrivalAirport: f.arrivalAirport,
            departureAt: f.departureAt,
            arrivalAt: f.arrivalAt,
            baggageAllowance: f.baggageAllowance,
            bookingReference: f.bookingReference,
          });
        }
      } catch {
        extrasWarning =
          "A viagem foi criada, mas alguns hotéis/voos extraídos do PDF precisam ser revisados manualmente.";
      }
    }

    revalidatePath("/trips");
    return { ok: true, tripId: trip.id, error: null, extrasWarning };
  } catch (err) {
    return { ok: false, tripId: null, error: formatActionError(err) };
  }
}

export async function applyTripPdfExtractionAction(
  tripId: string,
  payload: {
    updateTripFields: boolean;
    title?: string;
    destination?: string;
    country?: string;
    startDate?: string;
    endDate?: string;
    insuranceProvider?: string;
    insurancePolicyNumber?: string;
    insurancePhone?: string;
    agencyName?: string;
    agencyContact?: string;
    agencyPhone?: string;
    notes?: string;
    addHotels: Array<{
      hotelName: string;
      city?: string;
      address: string;
      checkIn: string | null;
      checkOut: string | null;
      priceTotal: number | null;
      currency: string;
      mealPlan: string;
      notes: string;
    }>;
    addFlights: Array<{
      direction: "outbound" | "return" | "connection";
      airline: string;
      flightNumber: string;
      departureAirport: string;
      arrivalAirport: string;
      departureAt: string;
      arrivalAt: string;
      baggageAllowance: string;
      bookingReference: string;
    }>;
  }
): Promise<{
  ok: boolean;
  error: string | null;
  addedHotels: number;
  addedFlights: number;
}> {
  const { userId, repo } = await requireAuthenticatedRepo();

  try {
    const existing = await repo.getById(userId, tripId);
    if (!existing) {
      return {
        ok: false,
        error: "Viagem não encontrada.",
        addedHotels: 0,
        addedFlights: 0,
      };
    }

    if (payload.updateTripFields) {
      const nextStart = payload.startDate?.trim() || existing.startDate;
      const candidateEnd = payload.endDate?.trim() || existing.endDate;
      const nextEnd = candidateEnd >= nextStart ? candidateEnd : nextStart;

      await updateUserTripWallet(repo, userId, tripId, {
        title: payload.title?.trim() || existing.title,
        destination: payload.destination?.trim() || existing.destination,
        country: payload.country?.trim() || existing.country,
        startDate: nextStart,
        endDate: nextEnd,
        tripLegs: existing.tripLegs ?? null,
        tripProfile: existing.tripProfile ?? null,
        status: existing.status,
        insuranceProvider:
          payload.insuranceProvider?.trim() || existing.insuranceProvider,
        insurancePolicyNumber:
          payload.insurancePolicyNumber?.trim() ||
          existing.insurancePolicyNumber,
        insurancePhone:
          payload.insurancePhone?.trim() || existing.insurancePhone,
        agencyName: payload.agencyName?.trim() || existing.agencyName,
        agencyContact: payload.agencyContact?.trim() || existing.agencyContact,
        agencyPhone: payload.agencyPhone?.trim() || existing.agencyPhone,
        notes: payload.notes?.trim()
          ? existing.notes
            ? `${existing.notes}\n\n${payload.notes.trim()}`
            : payload.notes.trim()
          : existing.notes,
      });
    }

    let addedHotels = 0;
    const currentHotels = [...existing.hotelOptions];

    for (let i = 0; i < payload.addHotels.length; i += 1) {
      const h = payload.addHotels[i];
      if (!h.hotelName.trim()) continue;
      const label = nextHotelOptionLabel(currentHotels);
      const checkIn = h.checkIn ?? existing.startDate;
      const checkOut = h.checkOut ?? existing.endDate;
      const stay = computeHotelStayGroup({
        address: h.address ?? "",
        city: h.city,
        checkIn,
        checkOut,
      });

      const created = await addTripHotelOption(repo, userId, {
        tripId,
        optionLabel: label,
        hotelName: h.hotelName,
        address: h.address ?? "",
        city: h.city || stay.city,
        stayGroup: stay.key,
        latitude: null,
        longitude: null,
        checkIn,
        checkOut,
        priceTotal: h.priceTotal,
        currency: h.currency || "BRL",
        mealPlan: h.mealPlan ?? "",
        notes: h.notes ?? "",
        isSelected: true,
      });
      currentHotels.push(created);
      addedHotels += 1;
    }

    let addedFlights = 0;
    for (const f of payload.addFlights) {
      if (
        !f.airline.trim() ||
        !f.flightNumber.trim() ||
        !f.departureAirport.trim() ||
        !f.arrivalAirport.trim()
      ) {
        continue;
      }
      await addTripFlight(repo, userId, {
        tripId,
        direction: f.direction,
        airline: f.airline,
        flightNumber: f.flightNumber,
        departureAirport: f.departureAirport,
        arrivalAirport: f.arrivalAirport,
        departureAt: f.departureAt ?? "",
        arrivalAt: f.arrivalAt ?? "",
        baggageAllowance: f.baggageAllowance ?? "",
        bookingReference: f.bookingReference ?? "",
      });
      addedFlights += 1;
    }

    revalidatePath("/trips");
    revalidatePath(`/trips/${tripId}`);
    return { ok: true, error: null, addedHotels, addedFlights };
  } catch (err) {
    return {
      ok: false,
      error: formatActionError(err),
      addedHotels: 0,
      addedFlights: 0,
    };
  }
}

export async function updateTripWalletAction(
  tripId: string,
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();

  try {
    await updateUserTripWallet(
      repo,
      userId,
      tripId,
      extractTripPayloadFromFormData(formData)
    );
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath("/trips");
  revalidatePath(`/trips/${tripId}`);
  revalidatePath("/passport");
  return { ok: true, error: null };
}

export async function updateTripStatusAction(
  tripId: string,
  status: TripStatus
): Promise<ActionResult & { status?: TripStatus }> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  try {
    const parsed = updateTripStatusInputSchema.parse({ tripId, status });
    const { data, error } = await supabase
      .from("trips")
      .update({ status: parsed.status })
      .eq("id", parsed.tripId)
      .eq("user_id", user.id)
      .select("id, status")
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error: `Não foi possível atualizar o status: ${error.message}`,
      };
    }

    if (!data) {
      return { ok: false, error: "Viagem não encontrada." };
    }

    revalidatePath("/trips");
    revalidatePath(`/trips/${parsed.tripId}`);
    revalidatePath("/passport");
    return { ok: true, status: parsed.status, error: null };
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
}

export async function deleteTripAction(tripId: string): Promise<void> {
  const { userId, repo } = await requireAuthenticatedRepo();
  await deleteUserTrip(repo, userId, tripId);
  revalidatePath("/trips");
  redirect("/trips");
}

export async function addHotelOptionAction(
  tripId: string,
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();
  const rawPrice = String(formData.get("priceTotal") ?? "").trim();
  const rawLat = String(formData.get("latitude") ?? "").trim();
  const rawLng = String(formData.get("longitude") ?? "").trim();
  const rawLabel = String(formData.get("optionLabel") ?? "").trim();

  try {
    const existingTrip = await repo.getById(userId, tripId);
    const existingOptions = existingTrip?.hotelOptions ?? [];
    const computedLabel = rawLabel || nextHotelOptionLabel(existingOptions);
    const rawCity = String(formData.get("city") ?? "").trim();
    const rawAddress = String(formData.get("address") ?? "").trim();
    const rawCheckIn = String(formData.get("checkIn") ?? "").trim() || null;
    const rawCheckOut = String(formData.get("checkOut") ?? "").trim() || null;
    const stay = computeHotelStayGroup({
      address: rawAddress,
      city: rawCity,
      checkIn: rawCheckIn,
      checkOut: rawCheckOut,
    });

    await addTripHotelOption(repo, userId, {
      tripId,
      optionLabel: computedLabel,
      hotelName: formData.get("hotelName"),
      address: rawAddress,
      city: rawCity || stay.city,
      stayGroup: stay.key,
      latitude: rawLat === "" ? null : Number(rawLat),
      longitude: rawLng === "" ? null : Number(rawLng),
      checkIn: rawCheckIn ?? "",
      checkOut: rawCheckOut ?? "",
      priceTotal: rawPrice === "" ? null : Number(rawPrice),
      currency: formData.get("currency") || "BRL",
      mealPlan: formData.get("mealPlan") ?? "",
      notes: formData.get("notes") ?? "",
      isSelected: true,
    });
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath("/trips");
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function updateHotelOptionAction(
  tripId: string,
  optionId: string,
  formData: FormData
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();
  const rawLat = String(formData.get("latitude") ?? "").trim();
  const rawLng = String(formData.get("longitude") ?? "").trim();
  const rawCity = String(formData.get("city") ?? "").trim();
  const rawAddress = String(formData.get("address") ?? "").trim();
  const rawCheckIn = String(formData.get("checkIn") ?? "").trim() || null;
  const rawCheckOut = String(formData.get("checkOut") ?? "").trim() || null;
  const stay = computeHotelStayGroup({
    address: rawAddress,
    city: rawCity,
    checkIn: rawCheckIn,
    checkOut: rawCheckOut,
  });

  try {
    await updateTripHotelOption(repo, userId, optionId, {
      hotelName: formData.get("hotelName"),
      city: rawCity || stay.city,
      stayGroup: stay.key,
      address: rawAddress,
      latitude: rawLat === "" ? null : Number(rawLat),
      longitude: rawLng === "" ? null : Number(rawLng),
      checkIn: rawCheckIn ?? "",
      checkOut: rawCheckOut ?? "",
      mealPlan: formData.get("mealPlan") ?? "",
      notes: formData.get("notes") ?? "",
    });
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath("/trips");
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function selectHotelOptionAction(
  tripId: string,
  optionId: string
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();
  try {
    await chooseTripHotelOption(repo, userId, tripId, optionId);
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath("/trips");
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function deleteHotelOptionAction(
  tripId: string,
  optionId: string
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();
  try {
    await deleteTripHotelOption(repo, userId, optionId);
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath("/trips");
  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function addFlightAction(
  tripId: string,
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();
  try {
    await addTripFlight(repo, userId, {
      tripId,
      direction: formData.get("direction") ?? "outbound",
      airline: formData.get("airline"),
      flightNumber: formData.get("flightNumber"),
      departureAirport: formData.get("departureAirport"),
      arrivalAirport: formData.get("arrivalAirport"),
      departureAt: formData.get("departureAt") ?? "",
      arrivalAt: formData.get("arrivalAt") ?? "",
      baggageAllowance: formData.get("baggageAllowance") ?? "",
      bookingReference: formData.get("bookingReference") ?? "",
    });
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}

export async function deleteFlightAction(
  tripId: string,
  flightId: string
): Promise<ActionResult> {
  const { userId, repo } = await requireAuthenticatedRepo();
  try {
    await deleteTripFlight(repo, userId, flightId);
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }

  revalidatePath(`/trips/${tripId}`);
  return { ok: true, error: null };
}
