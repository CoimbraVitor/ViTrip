import test from "node:test";
import assert from "node:assert/strict";
import type { GeneratedItineraryDayDraft } from "@/domain/ai";
import { isCoordinateWithinDayRadius } from "@/domain/existence-gate";
import { verifyItineraryExistence } from "./existence-gate";

test("verifyItineraryExistence validates real places via Photon/classics and flags unconfirmed AI items", async () => {
  const days: GeneratedItineraryDayDraft[] = [
    {
      dayNumber: 1,
      date: "2027-05-10",
      title: "Centro de Paris",
      summary: "Clássicos e bistrô",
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
              name: "Café de Flore",
              category: "must_try",
              specialty: "Café clássico e croque monsieur",
              priceRange: "$$$",
              walkingMinutes: 5,
              latitude: 48.854,
              longitude: 2.332,
              address: "Boulevard Saint-Germain",
            },
            {
              name: "Restaurante Desconhecido da Esquina",
              category: "cost_benefit",
              specialty: "Pratos rápidos",
              priceRange: "$$",
              walkingMinutes: 4,
              latitude: 48.855,
              longitude: 2.334,
              address: "Paris",
            },
          ],
        },
        {
          orderIndex: 2,
          name: "Mercado Municipal de Três Rios",
          description: "Invenção",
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

  const mockFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.includes("Flore")) {
      return new Response(
        JSON.stringify({
          features: [
            {
              geometry: { coordinates: [2.33252, 48.85403] },
              properties: { name: "Café de Flore", city: "Paris", country: "France" },
            },
          ],
        }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ features: [] }), { status: 200 });
  };

  const result = await verifyItineraryExistence(days, {
    destination: "Paris",
    country: "França",
    classics: [
      {
        name: "Torre Eiffel",
        city: "Paris",
        sitelinks: 235,
        description: "Ícone de Paris",
        latitude: 48.85837,
        longitude: 2.29448,
      },
      {
        name: "Museu do Louvre",
        city: "Paris",
        sitelinks: 182,
        description: "Museu de arte",
        latitude: 48.86061,
        longitude: 2.33764,
      },
    ],
    isMock: false,
    fetchImpl: mockFetch,
  });

  assert.equal(result.rejectedCount, 1);
  assert.equal(result.unverifiedCount, 1);
  const day = result.days[0];
  assert.equal(day.attractions[0].name, "Torre Eiffel");
  assert.equal(day.attractions[0].verificationStatus, "verified");
  assert.equal(day.attractions[0].diningOptions[0].name, "Café de Flore");
  assert.equal(day.attractions[0].diningOptions[0].verificationStatus, "verified");
  assert.equal(
    day.attractions[0].diningOptions[1].name,
    "Restaurante Desconhecido da Esquina"
  );
  assert.equal(
    day.attractions[0].diningOptions[1].verificationStatus,
    "unverified_ai"
  );
  // Fabricated attraction replaced by unused verified classic
  assert.equal(day.attractions[1].name, "Museu do Louvre");
  assert.equal(day.attractions[1].verificationStatus, "verified");
});

test("verifyItineraryExistence multi-city (Montevidéu Dia 1 + Punta del Este Dia 5) queries Photon per day city, fixes Bar Tabaré coords and flags out-of-radius unconfirmed dining", async () => {
  const MVD_ANCHOR = { latitude: -34.9011, longitude: -56.1645 };
  const PDE_ANCHOR = { latitude: -34.9667, longitude: -54.95 };

  const days: GeneratedItineraryDayDraft[] = [
    {
      dayNumber: 1,
      date: "2027-01-15",
      title: "Sexta-feira · Chegada em Montevidéu e Punta Carretas",
      summary: "Passeio pela orla e gastronomia em Montevidéu",
      attractions: [
        {
          orderIndex: 1,
          name: "Teatro Solís",
          description: "Teatro histórico de Montevidéu",
          bestTimeToVisit: "Manhã",
          curiosities: "Inaugurado em 1856",
          physicalEffortWarning: null,
          transportTip: "A pé",
          latitude: -34.9078,
          longitude: -56.201,
          address: "Buenos Aires s/n, Montevidéu",
          diningOptions: [
            {
              name: "Bar Tabaré",
              category: "must_try",
              specialty: "Bistrô tradicional em Punta Carretas",
              priceRange: "$$$",
              walkingMinutes: 10,
              // Wrong coordinates placed in Punta del Este by AI (~111 km away)
              latitude: -34.96,
              longitude: -54.95,
              address: "Zorrilla de San Martín 152, Punta Carretas",
            },
            {
              name: "Parador Sem Registro em Montevidéu",
              category: "cost_benefit",
              specialty: "Frutos do mar",
              priceRange: "$$",
              walkingMinutes: 8,
              // Wrong coordinates in Punta del Este and Photon finds nothing in Montevidéu
              latitude: -34.96,
              longitude: -54.95,
              address: "Rambla",
            },
          ],
        },
      ],
    },
    {
      dayNumber: 5,
      date: "2027-01-19",
      title: "Terça-feira · Península de Punta del Este e Porto",
      summary: "La Mano e almoço à beira-mar",
      attractions: [
        {
          orderIndex: 1,
          name: "La Mano (Los Dedos)",
          description: "Escultura na Playa Brava",
          bestTimeToVisit: "Manhã",
          curiosities: "Criada em 1982",
          physicalEffortWarning: null,
          transportTip: "A pé",
          latitude: -34.9577,
          longitude: -54.9371,
          address: "Parada 1, Playa Brava, Punta del Este",
          diningOptions: [
            {
              name: "Lo de Tere",
              category: "must_try",
              specialty: "Pesca do dia na brasa",
              priceRange: "$$$",
              walkingMinutes: 6,
              latitude: -34.964,
              longitude: -54.948,
              address: "Rambla Artigas, Punta del Este",
            },
          ],
        },
      ],
    },
  ];

  const photonCalls: Array<{ q: string; lat: string | null; lon: string | null }> = [];

  const mockFetch: typeof fetch = async (input) => {
    const parsed = new URL(String(input));
    const q = parsed.searchParams.get("q") ?? "";
    photonCalls.push({
      q,
      lat: parsed.searchParams.get("lat"),
      lon: parsed.searchParams.get("lon"),
    });

    if (q === "Bar Tabaré, Montevidéu, Uruguai") {
      return new Response(
        JSON.stringify({
          features: [
            {
              geometry: { coordinates: [-56.159, -34.918] },
              properties: {
                name: "Bar Tabaré",
                city: "Montevideo",
                country: "Uruguay",
              },
            },
          ],
        }),
        { status: 200 }
      );
    }

    if (q === "Lo de Tere, Punta del Este, Uruguai") {
      return new Response(
        JSON.stringify({
          features: [
            {
              geometry: { coordinates: [-54.94788, -34.96425] },
              properties: {
                name: "Lo de Tere",
                city: "Punta del Este",
                country: "Uruguay",
              },
            },
          ],
        }),
        { status: 200 }
      );
    }

    // For "Parador Sem Registro em Montevidéu", return empty (no match in Montevidéu)
    return new Response(JSON.stringify({ features: [] }), { status: 200 });
  };

  const result = await verifyItineraryExistence(days, {
    destination: "Montevidéu e Punta del Este",
    country: "Uruguai",
    startDate: "2027-01-15",
    tripLegs: [
      {
        city: "Montevidéu",
        country: "Uruguai",
        startDate: "2027-01-15",
        endDate: "2027-01-18",
        latitude: MVD_ANCHOR.latitude,
        longitude: MVD_ANCHOR.longitude,
      },
      {
        city: "Punta del Este",
        country: "Uruguai",
        startDate: "2027-01-18",
        endDate: "2027-01-22",
        latitude: PDE_ANCHOR.latitude,
        longitude: PDE_ANCHOR.longitude,
      },
    ],
    classics: [
      {
        name: "Teatro Solís",
        city: "Montevidéu",
        sitelinks: 42,
        description: "Principal teatro de Montevidéu",
        latitude: -34.90785,
        longitude: -56.20102,
      },
      {
        name: "La Mano (Los Dedos)",
        aliases: ["La Mano de Punta del Este"],
        city: "Punta del Este",
        sitelinks: 35,
        description: "Escultura na Playa Brava",
        latitude: -34.95772,
        longitude: -54.93706,
      },
    ],
    isMock: false,
    fetchImpl: mockFetch,
  });

  // 1. Photon MUST have been queried with each day's city, never the concatenated trip destination
  const barTabareCall = photonCalls.find((c) => c.q.includes("Bar Tabaré"));
  assert.ok(barTabareCall, "Esperava chamada Photon para Bar Tabaré");
  assert.equal(barTabareCall.q, "Bar Tabaré, Montevidéu, Uruguai");
  assert.equal(Number(barTabareCall.lat), MVD_ANCHOR.latitude);
  assert.equal(Number(barTabareCall.lon), MVD_ANCHOR.longitude);

  const loDeTereCall = photonCalls.find((c) => c.q.includes("Lo de Tere"));
  assert.ok(loDeTereCall, "Esperava chamada Photon para Lo de Tere");
  assert.equal(loDeTereCall.q, "Lo de Tere, Punta del Este, Uruguai");
  assert.equal(Number(loDeTereCall.lat), PDE_ANCHOR.latitude);
  assert.equal(Number(loDeTereCall.lon), PDE_ANCHOR.longitude);

  for (const call of photonCalls) {
    assert.equal(
      call.q.includes("Montevidéu e Punta del Este"),
      false,
      `Consulta Photon não pode usar destino concatenado: ${call.q}`
    );
  }

  // 2. Bar Tabaré coordinates MUST be overwritten to real Montevidéu coordinates and marked verified
  const day1 = result.days[0];
  const barTabare = day1.attractions[0].diningOptions[0];
  assert.equal(barTabare.name, "Bar Tabaré");
  assert.equal(barTabare.verificationStatus, "verified");
  assert.equal(barTabare.latitude, -34.918);
  assert.equal(barTabare.longitude, -56.159);
  assert.equal(
    isCoordinateWithinDayRadius(
      barTabare.latitude,
      barTabare.longitude,
      MVD_ANCHOR.latitude,
      MVD_ANCHOR.longitude
    ),
    true
  );

  // 3. Unconfirmed dining with Punta del Este coords on Day 1 (Montevidéu) MUST be unverified_ai & outside 25 km
  const outOfRadiusDining = day1.attractions[0].diningOptions[1];
  assert.equal(outOfRadiusDining.name, "Parador Sem Registro em Montevidéu");
  assert.equal(outOfRadiusDining.verificationStatus, "unverified_ai");
  assert.equal(
    isCoordinateWithinDayRadius(
      outOfRadiusDining.latitude,
      outOfRadiusDining.longitude,
      MVD_ANCHOR.latitude,
      MVD_ANCHOR.longitude
    ),
    false
  );

  // 4. Day 5 in Punta del Este verified against Punta del Este anchor
  const day5 = result.days[1];
  const loDeTere = day5.attractions[0].diningOptions[0];
  assert.equal(loDeTere.verificationStatus, "verified");
  assert.equal(loDeTere.latitude, -34.96425);
  assert.equal(loDeTere.longitude, -54.94788);
  assert.equal(
    isCoordinateWithinDayRadius(
      loDeTere.latitude,
      loDeTere.longitude,
      PDE_ANCHOR.latitude,
      PDE_ANCHOR.longitude
    ),
    true
  );
});
