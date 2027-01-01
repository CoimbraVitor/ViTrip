import test from "node:test";
import assert from "node:assert/strict";
import {
  applyExistenceGateToDays,
  buildGateItemKey,
  evaluatePlaceExistence,
  isCoordinateWithinDayRadius,
  placesMatchByName,
  resolveDayCityMap,
  splitConcatenatedDestinations,
  type KnownPlaceReference,
} from "./existence-gate";
import type { GeneratedItineraryDayDraft } from "./ai";
import type { HotelOption, TripLeg } from "./trip";

const PARIS_ANCHORS = [{ city: "Paris", latitude: 48.8566, longitude: 2.3522 }];

const PARIS_CLASSICS: KnownPlaceReference[] = [
  {
    name: "Torre Eiffel",
    aliases: ["Tour Eiffel", "Eiffel Tower"],
    city: "Paris",
    latitude: 48.8584,
    longitude: 2.2945,
    source: "classic",
  },
  {
    name: "Museu do Louvre",
    aliases: ["Louvre", "Musée du Louvre"],
    city: "Paris",
    latitude: 48.8606,
    longitude: 2.3376,
    source: "classic",
  },
];

test("placesMatchByName matches Portuguese, French and English landmark variants", () => {
  assert.equal(
    placesMatchByName("Torre Eiffel", "Eiffel Tower", ["Tour Eiffel", "Torre Eiffel"]),
    true
  );
  assert.equal(
    placesMatchByName("Freud Museum London", "Freud Museum", ["Museu de Freud"]),
    true
  );
  assert.equal(placesMatchByName("Restaurante Inventado XYZ", "Torre Eiffel"), false);
});

test("evaluatePlaceExistence verifies classics, Wikivoyage entries, and geocoder hits within radius", () => {
  const classicDec = evaluatePlaceExistence({
    name: "Torre Eiffel",
    kind: "attraction",
    latitude: 48.858,
    longitude: 2.294,
    knownPlaces: PARIS_CLASSICS,
    cityAnchors: PARIS_ANCHORS,
  });
  assert.equal(classicDec.action, "keep_verified");
  assert.equal(classicDec.status, "verified");
  assert.equal(classicDec.matchedBy, "classic");

  const wikiDec = evaluatePlaceExistence({
    name: "Bouillon Chartier",
    kind: "dining",
    latitude: 48.8719,
    longitude: 2.3431,
    knownPlaces: PARIS_CLASSICS,
    wikivoyageText:
      "Comer em Paris: Bouillon Chartier serve cozinha francesa tradicional desde 1896.",
    cityAnchors: PARIS_ANCHORS,
  });
  assert.equal(wikiDec.action, "keep_verified");
  assert.equal(wikiDec.matchedBy, "wikivoyage");

  const geocoderDec = evaluatePlaceExistence({
    name: "Café de Flore",
    kind: "dining",
    latitude: 48.854,
    longitude: 2.332,
    knownPlaces: [],
    geocoderQueried: true,
    geocoderHits: [
      {
        name: "Café de Flore",
        latitude: 48.85403,
        longitude: 2.33252,
      },
    ],
    cityAnchors: PARIS_ANCHORS,
  });
  assert.equal(geocoderDec.action, "keep_verified");
  assert.equal(geocoderDec.matchedBy, "geocoder");
});

test("evaluatePlaceExistence rejects obvious fabrications and far outliers, and flags unconfirmed items", () => {
  const fabricated = evaluatePlaceExistence({
    name: "Mercado Municipal de Três Rios",
    kind: "attraction",
    latitude: -22.11,
    longitude: -43.2,
    knownPlaces: [],
    cityAnchors: PARIS_ANCHORS,
  });
  assert.equal(fabricated.action, "reject");

  const outlier = evaluatePlaceExistence({
    name: "Castelo Distante Sem Registro",
    kind: "attraction",
    latitude: 41.9,
    longitude: 12.49,
    knownPlaces: [],
    geocoderQueried: true,
    geocoderHits: [],
    cityAnchors: PARIS_ANCHORS,
  });
  assert.equal(outlier.action, "reject");

  const unconfirmed = evaluatePlaceExistence({
    name: "Bistrô Pequeno da Travessa",
    kind: "dining",
    latitude: 48.857,
    longitude: 2.35,
    knownPlaces: [],
    geocoderQueried: true,
    geocoderHits: [],
    cityAnchors: PARIS_ANCHORS,
  });
  assert.equal(unconfirmed.action, "mark_unverified");
  assert.equal(unconfirmed.status, "unverified_ai");
});

test("applyExistenceGateToDays substitutes rejected attraction with unused classic and flags unverified dining", () => {
  const days: GeneratedItineraryDayDraft[] = [
    {
      dayNumber: 1,
      date: "2027-05-10",
      title: "Dia 1 Paris",
      summary: "Centro",
      attractions: [
        {
          orderIndex: 1,
          name: "Torre Eiffel",
          description: "Ícone",
          bestTimeToVisit: "Manhã",
          curiosities: "1889",
          physicalEffortWarning: null,
          transportTip: "Metrô",
          latitude: 48.8584,
          longitude: 2.2945,
          address: "Champ de Mars",
          diningOptions: [
            {
              name: "Bistrô Sem Confirmação",
              category: "cost_benefit",
              specialty: "Bistrô",
              priceRange: "$$",
              walkingMinutes: 4,
              latitude: 48.858,
              longitude: 2.295,
              address: "Paris",
            },
          ],
        },
        {
          orderIndex: 2,
          name: "Atração Fictícia",
          description: "Inventada",
          bestTimeToVisit: "Tarde",
          curiosities: "",
          physicalEffortWarning: null,
          transportTip: "A pé",
          latitude: 48.86,
          longitude: 2.34,
          address: "Paris",
          diningOptions: [],
        },
      ],
    },
  ];

  const attractionDecisions = new Map();
  attractionDecisions.set(buildGateItemKey(1, "Torre Eiffel", 0), {
    action: "keep_verified",
    status: "verified",
    matchedBy: "classic",
    reason: "ok",
  });
  attractionDecisions.set(buildGateItemKey(1, "Atração Fictícia", 1), {
    action: "reject",
    status: "unverified_ai",
    matchedBy: "none",
    reason: "inventada",
  });

  const diningDecisions = new Map();
  diningDecisions.set(buildGateItemKey(1, "Bistrô Sem Confirmação", 0), {
    action: "mark_unverified",
    status: "unverified_ai",
    matchedBy: "none",
    reason: "unconfirmed",
  });

  const out = applyExistenceGateToDays(
    days,
    { attractions: attractionDecisions, dining: diningDecisions },
    PARIS_CLASSICS
  );

  assert.equal(out.rejectedCount, 1);
  assert.equal(out.unverifiedCount, 1);
  assert.equal(out.days[0].attractions.length, 2);
  assert.equal(out.days[0].attractions[0].verificationStatus, "verified");
  assert.equal(
    out.days[0].attractions[0].diningOptions[0].verificationStatus,
    "unverified_ai"
  );
  // Replaced "Atração Fictícia" with unused classic "Museu do Louvre"
  assert.equal(out.days[0].attractions[1].name, "Museu do Louvre");
  assert.equal(out.days[0].attractions[1].verificationStatus, "verified");
});

test("isCoordinateWithinDayRadius validates 25 km radius around the day city anchor", () => {
  const mvdAnchor = { lat: -34.9011, lng: -56.1645 };
  // Bar Tabaré in Punta Carretas, Montevidéu (~2 km from anchor)
  assert.equal(
    isCoordinateWithinDayRadius(-34.918, -56.159, mvdAnchor.lat, mvdAnchor.lng),
    true
  );
  // Punta del Este coordinates (~111 km from Montevidéu)
  assert.equal(
    isCoordinateWithinDayRadius(-34.96, -54.95, mvdAnchor.lat, mvdAnchor.lng),
    false
  );
  // Invalid / missing coordinates
  assert.equal(
    isCoordinateWithinDayRadius(0, 0, mvdAnchor.lat, mvdAnchor.lng),
    false
  );
  assert.equal(
    isCoordinateWithinDayRadius(null, -56.159, mvdAnchor.lat, mvdAnchor.lng),
    false
  );
});

test("resolveDayCityMap resolves individual city per day from tripLegs, hotel, or title and never returns concatenated destination", () => {
  assert.deepEqual(
    splitConcatenatedDestinations("Montevidéu e Punta del Este", "Uruguai"),
    ["Montevidéu", "Punta del Este"]
  );

  const tripLegs: TripLeg[] = [
    {
      city: "Montevidéu",
      country: "Uruguai",
      startDate: "2027-01-15",
      endDate: "2027-01-18",
      latitude: -34.9011,
      longitude: -56.1645,
    },
    {
      city: "Punta del Este",
      country: "Uruguai",
      startDate: "2027-01-18",
      endDate: "2027-01-22",
      latitude: -34.9667,
      longitude: -54.95,
    },
  ];

  const byLegs = resolveDayCityMap({
    days: [
      { dayNumber: 1, date: "2027-01-15", title: "Dia 1 · Chegada e Ciudad Vieja" },
      { dayNumber: 5, date: "2027-01-19", title: "Dia 5 · Península e La Mano" },
    ],
    startDate: "2027-01-15",
    destination: "Montevidéu e Punta del Este",
    country: "Uruguai",
    tripLegs,
  });

  assert.equal(byLegs[1].city, "Montevidéu");
  assert.equal(byLegs[1].country, "Uruguai");
  assert.equal(byLegs[1].latitude, -34.9011);
  assert.equal(byLegs[1].longitude, -56.1645);
  assert.equal(byLegs[5].city, "Punta del Este");
  assert.equal(byLegs[5].latitude, -34.9667);
  assert.equal(byLegs[5].longitude, -54.95);

  // Fallback via selected hotels (getSelectedHotelForDay) when tripLegs is empty
  const hotelOptions: HotelOption[] = [
    {
      id: "h-mvd",
      tripId: "t1",
      optionLabel: "A",
      hotelName: "Smart Hotel Montevideo",
      city: "Montevidéu",
      address: "Andes 1240, Montevidéu",
      latitude: -34.9056,
      longitude: -56.1972,
      checkIn: "2027-01-15",
      checkOut: "2027-01-18",
      priceTotal: 1200,
      currency: "BRL",
      mealPlan: "Café da manhã",
      notes: "",
      isSelected: true,
    },
    {
      id: "h-pde",
      tripId: "t1",
      optionLabel: "B",
      hotelName: "Enjoy Punta del Este",
      city: "Punta del Este",
      address: "Rambla Claudio Williman, Punta del Este",
      latitude: -34.9532,
      longitude: -54.9412,
      checkIn: "2027-01-18",
      checkOut: "2027-01-22",
      priceTotal: 2500,
      currency: "BRL",
      mealPlan: "Café da manhã",
      notes: "",
      isSelected: true,
    },
  ];

  const byHotels = resolveDayCityMap({
    days: [
      { dayNumber: 1, date: "2027-01-15", title: "Centro histórico" },
      { dayNumber: 5, date: "2027-01-19", title: "Praias e porto" },
    ],
    startDate: "2027-01-15",
    destination: "Montevidéu e Punta del Este",
    country: "Uruguai",
    hotelOptions,
  });

  assert.equal(byHotels[1].city, "Montevidéu");
  assert.equal(byHotels[1].latitude, -34.9056);
  assert.equal(byHotels[5].city, "Punta del Este");
  assert.equal(byHotels[5].latitude, -34.9532);

  // Fallback via day titles when neither tripLegs nor hotels exist
  const byTitle = resolveDayCityMap({
    days: [
      { dayNumber: 1, title: "Chegada em Montevidéu e Rambla" },
      { dayNumber: 5, title: "Punta del Este: Casapueblo e Península" },
    ],
    destination: "Montevidéu e Punta del Este",
    country: "Uruguai",
  });

  assert.equal(byTitle[1].city, "Montevidéu");
  assert.equal(byTitle[5].city, "Punta del Este");
  assert.notEqual(byTitle[1].city, "Montevidéu e Punta del Este");
  assert.notEqual(byTitle[5].city, "Montevidéu e Punta del Este");
});

test("evaluatePlaceExistence enforces 25 km day-city radius and overwrites wrong cross-city coordinates", () => {
  const mvdAnchor = [{ city: "Montevidéu", latitude: -34.9011, longitude: -56.1645 }];

  // Bar Tabaré on Day 1 (Montevidéu) coming from AI with Punta del Este coords, confirmed by Photon in Montevidéu
  const fixedBarTabare = evaluatePlaceExistence({
    name: "Bar Tabaré",
    kind: "dining",
    latitude: -34.96,
    longitude: -54.95,
    knownPlaces: [],
    geocoderQueried: true,
    geocoderHits: [
      {
        name: "Bar Tabaré",
        latitude: -34.918,
        longitude: -56.159,
        city: "Montevideo",
        country: "Uruguay",
      },
    ],
    cityAnchors: mvdAnchor,
    dayCity: "Montevidéu",
  });
  assert.equal(fixedBarTabare.action, "keep_verified");
  assert.equal(fixedBarTabare.status, "verified");
  assert.equal(fixedBarTabare.matchedBy, "geocoder");
  assert.deepEqual(fixedBarTabare.refinedCoords, {
    latitude: -34.918,
    longitude: -56.159,
  });

  // Restaurant on Day 1 (Montevidéu) with Punta del Este coords when geocoder only finds nothing (or out-of-radius hit)
  const unverifiedCrossCity = evaluatePlaceExistence({
    name: "Parador Costeiro Distante",
    kind: "dining",
    latitude: -34.96,
    longitude: -54.95,
    knownPlaces: [],
    geocoderQueried: true,
    geocoderHits: [
      {
        name: "Parador Costeiro Distante",
        latitude: -34.961,
        longitude: -54.949,
        city: "Punta del Este",
      },
    ],
    cityAnchors: mvdAnchor,
    dayCity: "Montevidéu",
  });
  assert.equal(unverifiedCrossCity.action, "mark_unverified");
  assert.equal(unverifiedCrossCity.status, "unverified_ai");
  assert.equal(
    isCoordinateWithinDayRadius(-34.96, -54.95, -34.9011, -56.1645),
    false
  );
});
