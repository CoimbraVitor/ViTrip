import test from "node:test";
import assert from "node:assert/strict";
import {
  applyExistenceGateToDays,
  buildGateItemKey,
  evaluatePlaceExistence,
  placesMatchByName,
  type KnownPlaceReference,
} from "./existence-gate";
import type { GeneratedItineraryDayDraft } from "./ai";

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
