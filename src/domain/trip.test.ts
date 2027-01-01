import test from "node:test";
import assert from "node:assert/strict";
import {
  TRIP_INTEREST_PRESETS,
  addCustomInterest,
  buildDefaultExtractedHotelSelection,
  buildGoogleMapsUrl,
  buildInitialTripLegsFromTrip,
  buildUberUrl,
  computeLegNights,
  createNextTripLeg,
  deriveTripSummaryFromLegs,
  findLastTripProfile,
  formatLegTransferLabel,
  formatTripDateRange,
  formatTripProfileSummary,
  getSelectedHotel,
  getSelectedHotelForDay,
  getSelectedHotels,
  groupExtractedHotelsForSelection,
  groupHotelsByStay,
  nextHotelOptionLabel,
  normalizeInterestKey,
  pickSelectedExtractedHotels,
  removeInterest,
  removeTripLeg,
  resolveTripTravelersContext,
  selectHotelOptionInList,
  splitPresetAndCustomInterests,
  updateTripLegDates,
  type HotelOption,
  type TripLegDraft,
  type TripProfile,
} from "./trip";

const sampleOptions: HotelOption[] = [
  {
    id: "opt-a",
    tripId: "trip-1",
    optionLabel: "A",
    hotelName: "Hotel Alpha",
    city: "Montevidéu",
    stayGroup: "montevideu",
    address: "Rambla 10, Montevidéu, Uruguai",
    latitude: -34.91,
    longitude: -56.16,
    checkIn: "2026-05-10",
    checkOut: "2026-05-13",
    priceTotal: 4200,
    currency: "BRL",
    mealPlan: "Café da manhã",
    notes: "",
    isSelected: false,
  },
  {
    id: "opt-b",
    tripId: "trip-1",
    optionLabel: "B",
    hotelName: "Hotel Beta",
    city: "Montevidéu",
    stayGroup: "montevideu",
    address: "Av. 18 de Julio 20, Montevidéu, Uruguai",
    latitude: -34.905,
    longitude: -56.18,
    checkIn: "2026-05-10",
    checkOut: "2026-05-13",
    priceTotal: 5100,
    currency: "BRL",
    mealPlan: "Café da manhã",
    notes: "",
    isSelected: true,
  },
  {
    id: "opt-c",
    tripId: "trip-1",
    optionLabel: "C",
    hotelName: "Enjoy Punta del Este",
    city: "Punta del Este",
    stayGroup: "punta-del-este",
    address: "Rambla Claudio Williman, Punta del Este, Uruguai",
    latitude: -34.956,
    longitude: -54.936,
    checkIn: "2026-05-13",
    checkOut: "2026-05-16",
    priceTotal: 6800,
    currency: "BRL",
    mealPlan: "Café da manhã",
    notes: "",
    isSelected: true,
  },
  {
    id: "opt-d",
    tripId: "trip-1",
    optionLabel: "D",
    hotelName: "Hotel Barradas",
    city: "Punta del Este",
    stayGroup: "punta-del-este",
    address: "Río Branco, Punta del Este, Uruguai",
    latitude: -34.948,
    longitude: -54.928,
    checkIn: "2026-05-13",
    checkOut: "2026-05-16",
    priceTotal: 5400,
    currency: "BRL",
    mealPlan: "Café da manhã",
    notes: "",
    isSelected: false,
  },
];

test("getSelectedHotel and getSelectedHotels support multi-city stays", () => {
  assert.equal(getSelectedHotel(sampleOptions)?.id, "opt-b");
  assert.equal(getSelectedHotels(sampleOptions).length, 2);
  assert.equal(getSelectedHotel([]), null);
});

test("groupHotelsByStay groups multi-city options chronologically and keeps independent selections", () => {
  const groups = groupHotelsByStay(sampleOptions);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].label, "Montevidéu");
  assert.equal(groups[0].selectedHotel?.id, "opt-b");
  assert.equal(groups[1].label, "Punta del Este");
  assert.equal(groups[1].selectedHotel?.id, "opt-c");

  // Switching Montevidéu to opt-a MUST NOT unselect Punta del Este (opt-c)
  const updated = selectHotelOptionInList(sampleOptions, "opt-a");
  assert.equal(getSelectedHotels(updated).length, 2);
  assert.deepEqual(
    getSelectedHotels(updated).map((h) => h.id),
    ["opt-a", "opt-c"]
  );
});

test("getSelectedHotelForDay picks the hotel matching the day date or city title", () => {
  const day1 = getSelectedHotelForDay(sampleOptions, {
    date: "2026-05-11",
    title: "Ciudad Vieja em Montevidéu",
  });
  assert.equal(day1?.id, "opt-b");

  const day4 = getSelectedHotelForDay(sampleOptions, {
    date: "2026-05-14",
    title: "Praia Brava e Casapueblo",
  });
  assert.equal(day4?.id, "opt-c");

  // Even without date, matches city in title
  const byTitle = getSelectedHotelForDay(sampleOptions, {
    date: null,
    title: "Passeio por Punta del Este",
  });
  assert.equal(byTitle?.id, "opt-c");
});

test("nextHotelOptionLabel computes next unused letter", () => {
  assert.equal(nextHotelOptionLabel([]), "A");
  assert.equal(nextHotelOptionLabel(sampleOptions), "E");
});

test("formatTripDateRange formats same-year and cross-year ranges", () => {
  assert.equal(formatTripDateRange("2026-05-10", "2026-05-14"), "10/05 a 14/05/2026");
  assert.equal(
    formatTripDateRange("2026-12-29", "2027-01-04"),
    "29/12/2026 a 04/01/2027"
  );
});

test("buildGoogleMapsUrl prioritizes place name + city/country and falls back to coordinates only when name is empty", () => {
  const named = buildGoogleMapsUrl({
    latitude: 38.7139,
    longitude: -9.1334,
    query: "Castelo de São Jorge",
    city: "Lisboa",
    country: "Portugal",
  });
  assert.ok(named.includes("Castelo%20de%20S%C3%A3o%20Jorge"));
  assert.ok(named.includes("Lisboa"));
  assert.ok(!named.includes("38.7139"));

  const fallback = buildGoogleMapsUrl({
    latitude: 38.7139,
    longitude: -9.1334,
    query: "",
  });
  assert.ok(fallback.includes("38.7139%2C-9.1334"));

  const uber = buildUberUrl({
    latitude: 38.7139,
    longitude: -9.1334,
    nickname: "Castelo de São Jorge",
  });
  assert.ok(uber.startsWith("https://m.uber.com/ul/?"));
  assert.ok(uber.includes("dropoff%5Blatitude%5D=38.7139"));
});

test("groupExtractedHotelsForSelection and pickSelectedExtractedHotels choose one hotel per stay and discard unused quotes", () => {
  const pdfHotels = [
    { hotelName: "Smart Hotel Montevideo", city: "Montevidéu", address: "Andes 1240, Montevidéu", checkIn: "2026-05-10", checkOut: "2026-05-13" },
    { hotelName: "Hotel Palacio", city: "Montevidéu", address: "Bartolomé Mitre 1364, Montevidéu", checkIn: "2026-05-10", checkOut: "2026-05-13" },
    { hotelName: "Hotel Romimar", city: "Punta del Este", address: "Calle 20, Punta del Este", checkIn: "2026-05-13", checkOut: "2026-05-16" },
    { hotelName: "Enjoy Punta del Este", city: "Punta del Este", address: "Rambla Williman, Punta del Este", checkIn: "2026-05-13", checkOut: "2026-05-16" },
  ];

  const groups = groupExtractedHotelsForSelection(pdfHotels);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].items.length, 2);
  assert.equal(groups[1].items.length, 2);

  const defaults = buildDefaultExtractedHotelSelection(pdfHotels);
  const pickedDefault = pickSelectedExtractedHotels(pdfHotels, defaults);
  assert.deepEqual(
    pickedDefault.map((h) => h.hotelName),
    ["Smart Hotel Montevideo", "Hotel Romimar"]
  );

  // User chooses 2nd option in Montevidéu and skips Punta del Este
  const custom = {
    [groups[0].key]: groups[0].items[1].index,
    [groups[1].key]: null,
  };
  const pickedCustom = pickSelectedExtractedHotels(pdfHotels, custom);
  assert.deepEqual(
    pickedCustom.map((h) => h.hotelName),
    ["Hotel Palacio"]
  );
});

test("deriveTripSummaryFromLegs derives destination, country, dates and duration for single and multi-city trips", () => {
  const eurotrip = [
    {
      city: "Londres",
      country: "Reino Unido",
      countryCode: "GB",
      startDate: "2027-05-10",
      endDate: "2027-05-14",
    },
    {
      city: "Paris",
      country: "França",
      countryCode: "FR",
      startDate: "2027-05-14",
      endDate: "2027-05-18",
    },
    {
      city: "Amsterdã",
      country: "Países Baixos",
      countryCode: "NL",
      startDate: "2027-05-18",
      endDate: "2027-05-21",
    },
  ];

  const summary = deriveTripSummaryFromLegs(eurotrip);
  assert.equal(summary.destination, "Londres · Paris · Amsterdã");
  assert.equal(summary.country, "Reino Unido · França · Países Baixos");
  assert.equal(summary.startDate, "2027-05-10");
  assert.equal(summary.endDate, "2027-05-21");
  assert.equal(summary.totalNights, 11);
  assert.equal(summary.totalDays, 12);

  // Deduplicates repeated country within same country multi-city trip
  const portugal = [
    { city: "Lisboa", country: "Portugal", startDate: "2026-09-01", endDate: "2026-09-05" },
    { city: "Porto", country: "Portugal", startDate: "2026-09-05", endDate: "2026-09-08" },
  ];
  const ptSummary = deriveTripSummaryFromLegs(portugal);
  assert.equal(ptSummary.destination, "Lisboa · Porto");
  assert.equal(ptSummary.country, "Portugal");
  assert.equal(computeLegNights("2026-09-01", "2026-09-05"), 4);
  assert.equal(computeLegNights("2026-09-05", "2026-09-01"), null);
});

test("smart leg chaining auto-fills next arrival from previous exit and supports overnight manual override", () => {
  const leg1: TripLegDraft = {
    city: "Londres",
    country: "Reino Unido",
    countryCode: "GB",
    startDate: "2027-05-10",
    endDate: "2027-05-14",
    manualStartDate: false,
  };

  // Adding a second leg pre-fills arrival equal to leg1 exit
  const leg2 = createNextTripLeg(leg1);
  assert.equal(leg2.startDate, "2027-05-14");
  assert.equal(leg2.manualStartDate, false);

  let legs: TripLegDraft[] = [leg1, { ...leg2, city: "Paris", country: "França", endDate: "2027-05-18" }];

  // Updating leg1 exit auto-updates leg2 arrival because user did not manually override it
  legs = updateTripLegDates(legs, 0, "endDate", "2027-05-15");
  assert.equal(legs[1].startDate, "2027-05-15");
  assert.equal(legs[1].endDate, "2027-05-18");

  // User manually edits leg2 arrival to next day (overnight train/flight)
  legs = updateTripLegDates(legs, 1, "startDate", "2027-05-16");
  assert.equal(legs[1].startDate, "2027-05-16");
  assert.equal(legs[1].manualStartDate, true);

  // Moving leg1 exit earlier does NOT overwrite the user's manual overnight arrival
  legs = updateTripLegDates(legs, 0, "endDate", "2027-05-14");
  assert.equal(legs[1].startDate, "2027-05-16");

  // Moving leg1 exit past leg2 arrival clamps leg2 arrival to respect min = previous exit
  legs = updateTripLegDates(legs, 0, "endDate", "2027-05-19");
  assert.equal(legs[1].startDate, "2027-05-19");
  assert.equal(legs[1].endDate, "2027-05-19");
});

test("formatLegTransferLabel formats same-day and overnight connectors accurately", () => {
  const sameDay = formatLegTransferLabel(
    { city: "Londres", endDate: "2027-05-14" },
    { city: "Paris", startDate: "2027-05-14" }
  );
  assert.deepEqual(sameDay, {
    kind: "same_day",
    label: "Deslocamento em 14/05: Londres -> Paris (mesmo dia)",
  });

  const overnight = formatLegTransferLabel(
    { city: "Londres", endDate: "2027-05-14" },
    { city: "Paris", startDate: "2027-05-15" }
  );
  assert.deepEqual(overnight, {
    kind: "overnight",
    label: "Viagem noturna: sai 14/05 de Londres, chega 15/05 em Paris",
  });

  assert.equal(
    formatLegTransferLabel({ city: "Londres", endDate: "" }, { city: "Paris", startDate: "" }),
    null
  );
});

test("removeTripLeg keeps at least one stop and buildInitialTripLegsFromTrip stays backwards-compatible", () => {
  const legacyLegs = buildInitialTripLegsFromTrip({
    destination: "Lisboa",
    country: "Portugal",
    startDate: "2026-06-01",
    endDate: "2026-06-05",
    tripLegs: null,
  });
  assert.equal(legacyLegs.length, 1);
  assert.equal(legacyLegs[0].city, "Lisboa");
  assert.equal(removeTripLeg(legacyLegs, 0).length, 1);

  const multi: TripLegDraft[] = [
    { city: "Londres", country: "Reino Unido", startDate: "2027-05-10", endDate: "2027-05-14", manualStartDate: false },
    { city: "Paris", country: "França", startDate: "2027-05-14", endDate: "2027-05-18", manualStartDate: false },
    { city: "Amsterdã", country: "Países Baixos", startDate: "2027-05-18", endDate: "2027-05-21", manualStartDate: false },
  ];
  const afterRemoveMiddle = removeTripLeg(multi, 1);
  assert.equal(afterRemoveMiddle.length, 2);
  assert.equal(afterRemoveMiddle[1].city, "Amsterdã");
  assert.equal(afterRemoveMiddle[1].startDate, "2027-05-14");
});

test("resolveTripTravelersContext converts TripProfile into structured AI context and prioritizes it over legacy travelers", () => {
  const profile: TripProfile = {
    companions: "family",
    groupSize: 4,
    ageRange: "28 a 64 anos",
    interests: ["Gastronomia", "História", "gastronomia", "Cafés"],
    pace: "light",
    mobility: "low_effort",
    dietary: "Sem frutos do mar",
    notes: "Preferir passeios pela manhã",
  };

  const legacy = [
    {
      name: "Viajante Legado",
      age: 40,
      professionInterests: "Arte",
      mobilityLevel: "high",
      mobilityNotes: "",
      dietaryPreferences: "",
    },
  ];

  const resolved = resolveTripTravelersContext(profile, legacy);
  assert.equal(resolved.length, 1);
  assert.equal(resolved[0].name, "Família (4 pessoas, 28 a 64 anos)");
  assert.equal(resolved[0].age, 46);
  assert.equal(resolved[0].mobilityLevel, "low_effort");
  assert.ok(resolved[0].professionInterests.includes("Gastronomia, História, Cafés"));
  assert.ok(resolved[0].professionInterests.includes("Ritmo leve"));
  assert.ok(resolved[0].professionInterests.includes("Preferir passeios pela manhã"));
  assert.ok(resolved[0].mobilityNotes.includes("evitar escadarias"));
  assert.equal(resolved[0].dietaryPreferences, "Sem frutos do mar");
});

test("resolveTripTravelersContext falls back to legacy trip_travelers when tripProfile is null", () => {
  const legacy = [
    {
      name: "Marina",
      age: 34,
      professionInterests: "Arquitetura e cafés",
      mobilityLevel: "moderate",
      mobilityNotes: "Sem restrições",
      dietaryPreferences: "Vegetariana",
    },
  ];

  const fromLegacy = resolveTripTravelersContext(null, legacy);
  assert.deepEqual(fromLegacy, legacy);

  const empty = resolveTripTravelersContext(undefined, []);
  assert.deepEqual(empty, []);
});

test("formatTripProfileSummary and findLastTripProfile work cleanly without emojis", () => {
  const profile: TripProfile = {
    companions: "couple",
    groupSize: 2,
    interests: ["Gastronomia", "Arte e Museus", "Cafés", "Praias"],
    pace: "balanced",
    mobility: "moderate",
  };

  assert.equal(
    formatTripProfileSummary(profile),
    "Casal · 2 pessoas · Ritmo equilibrado · Gastronomia, Arte e Museus, Cafés"
  );

  const last = findLastTripProfile([
    { tripProfile: null },
    { tripProfile: profile },
    {
      tripProfile: {
        companions: "solo",
        groupSize: 1,
        interests: ["História"],
        pace: "intense",
      },
    },
  ]);
  assert.deepEqual(last, profile);
  assert.equal(findLastTripProfile([{ tripProfile: null }]), null);
});

test("TRIP_INTEREST_PRESETS keeps 10 universal travel presets without hardcoded Psicologia", () => {
  assert.deepEqual(TRIP_INTEREST_PRESETS, [
    "Gastronomia",
    "História",
    "Arte e Museus",
    "Natureza",
    "Praias",
    "Arquitetura",
    "Compras",
    "Vida noturna",
    "Cafés",
    "Aventura",
  ]);
  assert.equal(TRIP_INTEREST_PRESETS.length, 10);
  assert.equal(
    TRIP_INTEREST_PRESETS.some(
      (item) => normalizeInterestKey(item) === "psicologia"
    ),
    false
  );
});

test("normalizeInterestKey trims, lowercases, strips accents and collapses spaces", () => {
  assert.equal(normalizeInterestKey("  História  "), "historia");
  assert.equal(normalizeInterestKey("Arte   e   Museus"), "arte e museus");
  assert.equal(normalizeInterestKey("CAFÉS"), "cafes");
  assert.equal(normalizeInterestKey("Vinícolas"), "vinicolas");
});

test("addCustomInterest supports multiple comma-separated interests, deduplication and maxCount", () => {
  const initial = ["Gastronomia", "História"];
  const withMultiple = addCustomInterest(
    initial,
    "Psicologia, Vinícolas, historia, vinicolas, Cafes, Jazz"
  );

  // Pure function: does not mutate input
  assert.deepEqual(initial, ["Gastronomia", "História"]);
  assert.deepEqual(withMultiple, [
    "Gastronomia",
    "História",
    "Psicologia",
    "Vinícolas",
    "Cafés",
    "Jazz",
  ]);

  // Respects custom maxCount
  const capped = addCustomInterest(
    ["Gastronomia", "Praias"],
    "Jazz, Livrarias antigas, Fotografia",
    4
  );
  assert.deepEqual(capped, [
    "Gastronomia",
    "Praias",
    "Jazz",
    "Livrarias antigas",
  ]);

  // Respects default maxCount = 12
  const many = addCustomInterest(
    [],
    "Um, Dois, Três, Quatro, Cinco, Seis, Sete, Oito, Nove, Dez, Onze, Doze, Treze, Quatorze"
  );
  assert.equal(many.length, 12);
  assert.equal(many[11], "Doze");

  // Ignores blanks and caps each label at 60 characters
  const longLabel = "A".repeat(80);
  const cleaned = addCustomInterest([], `  , ; , ${longLabel}`);
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].length, 60);
});

test("removeInterest removes matching labels case- and accent-insensitively", () => {
  const list = ["Gastronomia", "Psicologia", "Vinícolas", "História"];
  assert.deepEqual(removeInterest(list, "psicologia"), [
    "Gastronomia",
    "Vinícolas",
    "História",
  ]);
  assert.deepEqual(removeInterest(list, "vinicolas"), [
    "Gastronomia",
    "Psicologia",
    "História",
  ]);
  assert.deepEqual(removeInterest(list, "   "), list);
  // Original remains untouched
  assert.equal(list.length, 4);
});

test("splitPresetAndCustomInterests separates universal presets and legacy/custom interests", () => {
  const legacySelected = [
    "Gastronomia",
    "Psicologia",
    "historia",
    "Vinícolas",
    "Livrarias antigas",
    "psicologia",
  ];
  const { presets, custom } = splitPresetAndCustomInterests(legacySelected);
  assert.deepEqual(presets, ["Gastronomia", "História"]);
  assert.deepEqual(custom, ["Psicologia", "Vinícolas", "Livrarias antigas"]);
});
