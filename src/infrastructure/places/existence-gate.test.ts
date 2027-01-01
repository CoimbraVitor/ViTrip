import test from "node:test";
import assert from "node:assert/strict";
import type { GeneratedItineraryDayDraft } from "@/domain/ai";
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
