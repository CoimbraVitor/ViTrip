import type { SupabaseClient } from "@supabase/supabase-js";
import {
  computeHotelStayGroup,
  type CreateFlightInput,
  type CreateHotelOptionInput,
  type CreateTripInput,
  type FlightDirection,
  type FlightSegment,
  type HotelOption,
  type Trip,
  type TripCompanions,
  type TripLeg,
  type TripMobility,
  type TripPace,
  type TripProfile,
  type TripRepository,
  type TripStatus,
  type TripWithDetails,
  type UpdateHotelOptionInput,
  type UpdateTripWalletInput,
} from "@/domain/trip";

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  const msg = (error.message ?? "").toLowerCase();
  return msg.includes("column") && (msg.includes("does not exist") || msg.includes("schema cache"));
}

interface TripRow {
  id: string;
  user_id: string;
  title: string;
  destination: string;
  country: string;
  start_date: string;
  end_date: string;
  trip_legs?: unknown;
  trip_profile?: unknown;
  status: string;
  insurance_provider: string;
  insurance_policy_number: string;
  insurance_phone: string;
  agency_name: string;
  agency_contact: string;
  agency_phone: string;
  notes: string;
  created_at: string;
}

interface HotelOptionRow {
  id: string;
  trip_id: string;
  option_label: string;
  hotel_name: string;
  address: string;
  city?: string | null;
  stay_group?: string | null;
  latitude: number | null;
  longitude: number | null;
  check_in: string | null;
  check_out: string | null;
  price_total: number | string | null;
  currency: string;
  meal_plan: string;
  notes: string;
  is_selected: boolean;
}

interface FlightRow {
  id: string;
  trip_id: string;
  direction: string;
  airline: string;
  flight_number: string;
  departure_airport: string;
  arrival_airport: string;
  departure_at: string;
  arrival_at: string;
  baggage_allowance: string;
  booking_reference: string;
}

function parseTripLegs(raw: unknown): TripLeg[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const parsed: TripLeg[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const city = typeof obj.city === "string" ? obj.city.trim() : "";
    const startDate =
      typeof obj.startDate === "string" ? obj.startDate.trim() : "";
    const endDate = typeof obj.endDate === "string" ? obj.endDate.trim() : "";
    if (!city || !startDate || !endDate) continue;
    parsed.push({
      city,
      country: typeof obj.country === "string" ? obj.country.trim() : "",
      countryCode:
        typeof obj.countryCode === "string"
          ? obj.countryCode.trim().toUpperCase()
          : "",
      startDate,
      endDate,
      latitude:
        typeof obj.latitude === "number" && Number.isFinite(obj.latitude)
          ? obj.latitude
          : null,
      longitude:
        typeof obj.longitude === "number" && Number.isFinite(obj.longitude)
          ? obj.longitude
          : null,
    });
  }
  return parsed.length > 0 ? parsed : null;
}

function parseTripProfile(raw: unknown): TripProfile | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const validCompanions = new Set<TripCompanions>([
    "solo",
    "couple",
    "family",
    "friends",
    "group",
  ]);
  const validPaces = new Set<TripPace>(["light", "balanced", "intense"]);
  const validMobility = new Set<TripMobility>(["low_effort", "moderate", "high"]);

  const companions: TripCompanions =
    typeof obj.companions === "string" &&
    validCompanions.has(obj.companions as TripCompanions)
      ? (obj.companions as TripCompanions)
      : "couple";
  const rawSize = Number(obj.groupSize);
  const groupSize =
    Number.isFinite(rawSize) && rawSize >= 1 && rawSize <= 30
      ? Math.round(rawSize)
      : companions === "solo"
        ? 1
        : 2;
  const pace: TripPace =
    typeof obj.pace === "string" && validPaces.has(obj.pace as TripPace)
      ? (obj.pace as TripPace)
      : "balanced";
  const mobility: TripMobility =
    typeof obj.mobility === "string" &&
    validMobility.has(obj.mobility as TripMobility)
      ? (obj.mobility as TripMobility)
      : "moderate";
  const interests = Array.isArray(obj.interests)
    ? obj.interests
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 20)
    : [];

  return {
    companions,
    groupSize,
    ageRange: typeof obj.ageRange === "string" ? obj.ageRange.trim() : "",
    interests,
    pace,
    mobility,
    dietary: typeof obj.dietary === "string" ? obj.dietary.trim() : "",
    notes: typeof obj.notes === "string" ? obj.notes.trim() : "",
  };
}

function mapTrip(row: TripRow): Trip {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    destination: row.destination,
    country: row.country,
    startDate: row.start_date,
    endDate: row.end_date,
    tripLegs: parseTripLegs(row.trip_legs),
    tripProfile: parseTripProfile(row.trip_profile),
    status: row.status as TripStatus,
    insuranceProvider: row.insurance_provider,
    insurancePolicyNumber: row.insurance_policy_number,
    insurancePhone: row.insurance_phone,
    agencyName: row.agency_name,
    agencyContact: row.agency_contact,
    agencyPhone: row.agency_phone,
    notes: row.notes,
    createdAt: row.created_at,
  };
}

function mapHotelOption(row: HotelOptionRow): HotelOption {
  return {
    id: row.id,
    tripId: row.trip_id,
    optionLabel: row.option_label,
    hotelName: row.hotel_name,
    address: row.address,
    city: row.city ?? "",
    stayGroup: row.stay_group ?? "",
    latitude: row.latitude,
    longitude: row.longitude,
    checkIn: row.check_in,
    checkOut: row.check_out,
    priceTotal: row.price_total === null ? null : Number(row.price_total),
    currency: row.currency,
    mealPlan: row.meal_plan,
    notes: row.notes,
    isSelected: row.is_selected,
  };
}

function mapFlight(row: FlightRow): FlightSegment {
  return {
    id: row.id,
    tripId: row.trip_id,
    direction: row.direction as FlightDirection,
    airline: row.airline,
    flightNumber: row.flight_number,
    departureAirport: row.departure_airport,
    arrivalAirport: row.arrival_airport,
    departureAt: row.departure_at,
    arrivalAt: row.arrival_at,
    baggageAllowance: row.baggage_allowance,
    bookingReference: row.booking_reference,
  };
}

export class SupabaseTripRepository implements TripRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async listByUser(userId: string): Promise<TripWithDetails[]> {
    const { data: trips, error } = await this.supabase
      .from("trips")
      .select("*, trip_hotel_options(*), trip_flights(*)")
      .eq("user_id", userId)
      .order("start_date", { ascending: false });

    if (error) throw new Error(`Erro ao carregar viagens: ${error.message}`);

    return (trips ?? []).map((row) => {
      const typed = row as TripRow & {
        trip_hotel_options?: HotelOptionRow[];
        trip_flights?: FlightRow[];
      };
      return {
        ...mapTrip(typed),
        hotelOptions: (typed.trip_hotel_options ?? [])
          .map(mapHotelOption)
          .sort((a, b) => a.optionLabel.localeCompare(b.optionLabel)),
        flights: (typed.trip_flights ?? []).map(mapFlight),
      };
    });
  }

  async getById(userId: string, tripId: string): Promise<TripWithDetails | null> {
    const { data, error } = await this.supabase
      .from("trips")
      .select("*, trip_hotel_options(*), trip_flights(*)")
      .eq("id", tripId)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) throw new Error(`Erro ao carregar viagem: ${error.message}`);
    if (!data) return null;

    const typed = data as TripRow & {
      trip_hotel_options?: HotelOptionRow[];
      trip_flights?: FlightRow[];
    };

    return {
      ...mapTrip(typed),
      hotelOptions: (typed.trip_hotel_options ?? [])
        .map(mapHotelOption)
        .sort((a, b) => a.optionLabel.localeCompare(b.optionLabel)),
      flights: (typed.trip_flights ?? []).map(mapFlight),
    };
  }

  async create(userId: string, input: CreateTripInput): Promise<Trip> {
    const basePayload = {
      user_id: userId,
      title: input.title,
      destination: input.destination,
      country: input.country,
      start_date: input.startDate,
      end_date: input.endDate,
      status: input.status,
      insurance_provider: input.insuranceProvider,
      insurance_policy_number: input.insurancePolicyNumber,
      insurance_phone: input.insurancePhone,
      agency_name: input.agencyName,
      agency_contact: input.agencyContact,
      agency_phone: input.agencyPhone,
      notes: input.notes,
    };

    const tripLegsValue =
      input.tripLegs && input.tripLegs.length > 0 ? input.tripLegs : null;
    const tripProfileValue = input.tripProfile ?? null;

    const { data, error } = await this.supabase
      .from("trips")
      .insert({
        ...basePayload,
        trip_legs: tripLegsValue,
        trip_profile: tripProfileValue,
      })
      .select("*")
      .single();

    if (error && isMissingColumnError(error)) {
      const retryWithoutProfile = await this.supabase
        .from("trips")
        .insert({
          ...basePayload,
          trip_legs: tripLegsValue,
        })
        .select("*")
        .single();
      if (!retryWithoutProfile.error) {
        return mapTrip(retryWithoutProfile.data as TripRow);
      }
      if (!isMissingColumnError(retryWithoutProfile.error)) {
        throw new Error(
          `Erro ao criar viagem: ${retryWithoutProfile.error.message}`
        );
      }
      const retryBase = await this.supabase
        .from("trips")
        .insert(basePayload)
        .select("*")
        .single();
      if (retryBase.error) {
        throw new Error(`Erro ao criar viagem: ${retryBase.error.message}`);
      }
      return mapTrip(retryBase.data as TripRow);
    }

    if (error) throw new Error(`Erro ao criar viagem: ${error.message}`);
    return mapTrip(data as TripRow);
  }

  async update(
    userId: string,
    tripId: string,
    input: UpdateTripWalletInput
  ): Promise<Trip> {
    const basePayload = {
      title: input.title,
      destination: input.destination,
      country: input.country,
      start_date: input.startDate,
      end_date: input.endDate,
      status: input.status,
      insurance_provider: input.insuranceProvider,
      insurance_policy_number: input.insurancePolicyNumber,
      insurance_phone: input.insurancePhone,
      agency_name: input.agencyName,
      agency_contact: input.agencyContact,
      agency_phone: input.agencyPhone,
      notes: input.notes,
    };

    const payloadWithLegs: Record<string, unknown> =
      input.tripLegs !== undefined
        ? {
            ...basePayload,
            trip_legs:
              input.tripLegs && input.tripLegs.length > 0
                ? input.tripLegs
                : null,
          }
        : { ...basePayload };

    const fullPayload: Record<string, unknown> =
      input.tripProfile !== undefined
        ? {
            ...payloadWithLegs,
            trip_profile: input.tripProfile ?? null,
          }
        : payloadWithLegs;

    const { data, error } = await this.supabase
      .from("trips")
      .update(fullPayload)
      .eq("id", tripId)
      .eq("user_id", userId)
      .select("*")
      .single();

    if (error && isMissingColumnError(error)) {
      const retryWithoutProfile = await this.supabase
        .from("trips")
        .update(payloadWithLegs)
        .eq("id", tripId)
        .eq("user_id", userId)
        .select("*")
        .single();
      if (!retryWithoutProfile.error) {
        return mapTrip(retryWithoutProfile.data as TripRow);
      }
      if (!isMissingColumnError(retryWithoutProfile.error)) {
        throw new Error(
          `Erro ao atualizar viagem: ${retryWithoutProfile.error.message}`
        );
      }
      const retryBase = await this.supabase
        .from("trips")
        .update(basePayload)
        .eq("id", tripId)
        .eq("user_id", userId)
        .select("*")
        .single();
      if (retryBase.error) {
        throw new Error(`Erro ao atualizar viagem: ${retryBase.error.message}`);
      }
      return mapTrip(retryBase.data as TripRow);
    }

    if (error) throw new Error(`Erro ao atualizar viagem: ${error.message}`);
    return mapTrip(data as TripRow);
  }

  async remove(userId: string, tripId: string): Promise<void> {
    const { error } = await this.supabase
      .from("trips")
      .delete()
      .eq("id", tripId)
      .eq("user_id", userId);

    if (error) throw new Error(`Erro ao excluir viagem: ${error.message}`);
  }

  async addHotelOption(
    userId: string,
    input: CreateHotelOptionInput
  ): Promise<HotelOption> {
    const computedGroup = computeHotelStayGroup({
      address: input.address,
      city: input.city,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
    });
    const city = input.city?.trim() || computedGroup.city;
    const stayGroup = input.stayGroup?.trim() || computedGroup.key;

    if (input.isSelected) {
      const { error: unselectErr } = await this.supabase
        .from("trip_hotel_options")
        .update({ is_selected: false })
        .eq("trip_id", input.tripId)
        .eq("user_id", userId)
        .eq("stay_group", stayGroup)
        .eq("is_selected", true);

      // Pre-migration fallback if stay_group column is not applied remotely yet
      if (isMissingColumnError(unselectErr)) {
        await this.supabase
          .from("trip_hotel_options")
          .update({ is_selected: false })
          .eq("trip_id", input.tripId)
          .eq("user_id", userId)
          .eq("is_selected", true);
      }
    }

    const basePayload = {
      trip_id: input.tripId,
      user_id: userId,
      option_label: input.optionLabel,
      hotel_name: input.hotelName,
      address: input.address,
      latitude: input.latitude,
      longitude: input.longitude,
      check_in: input.checkIn,
      check_out: input.checkOut,
      price_total: input.priceTotal,
      currency: input.currency,
      meal_plan: input.mealPlan,
      notes: input.notes,
      is_selected: input.isSelected,
    };

    const { data, error } = await this.supabase
      .from("trip_hotel_options")
      .insert({
        ...basePayload,
        city,
        stay_group: stayGroup,
      })
      .select("*")
      .single();

    if (error && isMissingColumnError(error)) {
      const retry = await this.supabase
        .from("trip_hotel_options")
        .insert(basePayload)
        .select("*")
        .single();
      if (retry.error) {
        throw new Error(`Erro ao salvar opção de hotel: ${retry.error.message}`);
      }
      return mapHotelOption(retry.data as HotelOptionRow);
    }

    if (error) throw new Error(`Erro ao salvar opção de hotel: ${error.message}`);
    return mapHotelOption(data as HotelOptionRow);
  }

  async updateHotelOption(
    userId: string,
    optionId: string,
    input: UpdateHotelOptionInput
  ): Promise<HotelOption> {
    const computedGroup = computeHotelStayGroup({
      address: input.address,
      city: input.city,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
    });
    const city = input.city?.trim() || computedGroup.city;
    const stayGroup = input.stayGroup?.trim() || computedGroup.key;

    const basePayload = {
      hotel_name: input.hotelName,
      address: input.address,
      latitude: input.latitude,
      longitude: input.longitude,
      check_in: input.checkIn,
      check_out: input.checkOut,
      meal_plan: input.mealPlan,
      notes: input.notes,
    };

    const { data, error } = await this.supabase
      .from("trip_hotel_options")
      .update({
        ...basePayload,
        city,
        stay_group: stayGroup,
      })
      .eq("id", optionId)
      .eq("user_id", userId)
      .select("*")
      .single();

    if (error && isMissingColumnError(error)) {
      const retry = await this.supabase
        .from("trip_hotel_options")
        .update(basePayload)
        .eq("id", optionId)
        .eq("user_id", userId)
        .select("*")
        .single();
      if (retry.error) {
        throw new Error(`Erro ao atualizar hotel: ${retry.error.message}`);
      }
      return mapHotelOption(retry.data as HotelOptionRow);
    }

    if (error) throw new Error(`Erro ao atualizar hotel: ${error.message}`);
    return mapHotelOption(data as HotelOptionRow);
  }

  async selectHotelOption(
    userId: string,
    tripId: string,
    optionId: string
  ): Promise<void> {
    // Backfill legacy pre-migration hotel rows so per-city selection works immediately on existing trips
    const { data: legacyRows } = await this.supabase
      .from("trip_hotel_options")
      .select("id, city, stay_group, address, check_in, check_out")
      .eq("trip_id", tripId)
      .eq("user_id", userId)
      .eq("stay_group", "");

    if (legacyRows && legacyRows.length > 0) {
      await Promise.all(
        legacyRows.map((row) => {
          const stay = computeHotelStayGroup({
            city: (row.city as string | null) ?? "",
            address: (row.address as string | null) ?? "",
            checkIn: (row.check_in as string | null) ?? null,
            checkOut: (row.check_out as string | null) ?? null,
          });
          return this.supabase
            .from("trip_hotel_options")
            .update({
              city: (row.city as string | null)?.trim() || stay.city,
              stay_group: stay.key,
            })
            .eq("id", row.id)
            .eq("user_id", userId);
        })
      );
    }

    const { error } = await this.supabase.rpc("select_trip_hotel_option", {
      p_trip_id: tripId,
      p_option_id: optionId,
    });

    if (error) throw new Error(`Erro ao selecionar opção de hotel: ${error.message}`);
  }

  async removeHotelOption(userId: string, optionId: string): Promise<void> {
    const { error } = await this.supabase
      .from("trip_hotel_options")
      .delete()
      .eq("id", optionId)
      .eq("user_id", userId);

    if (error) throw new Error(`Erro ao remover opção de hotel: ${error.message}`);
  }

  async addFlight(userId: string, input: CreateFlightInput): Promise<FlightSegment> {
    const { data, error } = await this.supabase
      .from("trip_flights")
      .insert({
        trip_id: input.tripId,
        user_id: userId,
        direction: input.direction,
        airline: input.airline,
        flight_number: input.flightNumber,
        departure_airport: input.departureAirport,
        arrival_airport: input.arrivalAirport,
        departure_at: input.departureAt,
        arrival_at: input.arrivalAt,
        baggage_allowance: input.baggageAllowance,
        booking_reference: input.bookingReference,
      })
      .select("*")
      .single();

    if (error) throw new Error(`Erro ao adicionar voo: ${error.message}`);
    return mapFlight(data as FlightRow);
  }

  async removeFlight(userId: string, flightId: string): Promise<void> {
    const { error } = await this.supabase
      .from("trip_flights")
      .delete()
      .eq("id", flightId)
      .eq("user_id", userId);

    if (error) throw new Error(`Erro ao remover voo: ${error.message}`);
  }
}
