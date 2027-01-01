import fs from "node:fs";
import path from "node:path";
import { buildItineraryDaySchedules } from "../src/domain/itinerary-calendar";
import { sanitizeGeneratedDays } from "../src/domain/itinerary-guardrails";
import { evaluateNextTripOptionVocation } from "../src/domain/next-trip";
import { resolveTripTravelersContext } from "../src/domain/trip";
import { filterAndValidateNextTripOptions } from "../src/application/phase4-use-cases";
import { validateDiningCurationEntry } from "../src/infrastructure/ai/ai-prompt-helpers";
import { GeminiAiAdapter } from "../src/infrastructure/ai/gemini-ai-adapter";
import { MockAiAdapter } from "../src/infrastructure/ai/mock-ai-adapter";
import { verifyItineraryExistence } from "../src/infrastructure/places/existence-gate";
import {
  fetchDestinationClassics,
  searchInterestPlaces,
  verifyDestinationTouristVocation,
} from "../src/infrastructure/places/wikidata-client";
import { fetchWikivoyageCityGuides } from "../src/infrastructure/places/wikivoyage-client";

const UNICODE_EMOJI_RE = /[\p{Extended_Pictographic}]/u;

function loadGoldenSuite() {
  const filePath = path.join(
    process.cwd(),
    "tests",
    "evals",
    "golden-destinations.json"
  );
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function buildDayRange(startDate, endDate) {
  const s = Date.parse(`${startDate}T00:00:00Z`);
  const e = Date.parse(`${endDate}T00:00:00Z`);
  const count = Math.max(1, Math.min(10, Math.round((e - s) / 86_400_000) + 1));
  return Array.from({ length: count }, (_, idx) => idx + 1);
}

function createProvider(isLive) {
  if (!isLive) {
    return new MockAiAdapter();
  }
  const key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key) {
    throw new Error(
      "Modo --live exige GEMINI_API_KEY configurada no ambiente."
    );
  }
  return new GeminiAiAdapter(key, process.env.GEMINI_MODEL);
}

async function runItineraryEval(evalCase, aiProvider, isLive) {
  const failures = [];
  const inp = evalCase.input;
  const targetDayNumbers = buildDayRange(inp.startDate, inp.endDate);
  const travelers = resolveTripTravelersContext(inp.tripProfile ?? null, []);
  const daySchedules = buildItineraryDaySchedules({
    startDate: inp.startDate,
    targetDayNumbers,
    destination: inp.destination,
    country: inp.country,
    tripLegs: inp.tripLegs ?? null,
    selectedHotels: inp.selectedHotels ?? null,
  });

  const destinations = (inp.tripLegs ?? []).length
    ? inp.tripLegs.map((l) => ({ city: l.city, country: l.country || inp.country }))
    : [{ city: inp.destination, country: inp.country }];

  const [classicsRes, interestRes, wikiRes] = await Promise.all([
    fetchDestinationClassics({
      destinations,
      isMock: !isLive,
    }),
    searchInterestPlaces({
      destinations: destinations.map((d) => d.city),
      country: inp.country,
      interests: inp.tripProfile?.interests ?? [],
      isMock: !isLive,
    }),
    fetchWikivoyageCityGuides(destinations.map((d) => d.city).join(" / "), {
      isMock: !isLive,
    }),
  ]);

  const rawBundle = await aiProvider.generateItinerary({
    tripTitle: inp.tripTitle,
    destination: inp.destination,
    country: inp.country,
    startDate: inp.startDate,
    endDate: inp.endDate,
    targetDayNumbers,
    tripLegs: inp.tripLegs ?? null,
    daySchedules,
    selectedHotel: inp.selectedHotels?.[0] ?? null,
    selectedHotels: inp.selectedHotels ?? [],
    travelers,
    agencyItineraryExcerpt: null,
    classics: classicsRes.classics,
    interestPlaces: interestRes.places,
    wikivoyageExcerpt: wikiRes.excerpt,
    wikivoyageSeeExcerpt: wikiRes.seeGuide,
    wikivoyageEatExcerpt: wikiRes.eatGuide,
    wikivoyageSources: [
      ...wikiRes.sources,
      ...classicsRes.sources,
      ...interestRes.sources,
    ],
  });

  const sanitized = sanitizeGeneratedDays(rawBundle.days, {
    hotelNames: (inp.selectedHotels ?? []).map((h) => h.name),
  });

  const gated = await verifyItineraryExistence(sanitized, {
    destination: inp.destination,
    country: inp.country,
    classics: classicsRes.classics,
    interestPlaces: interestRes.places,
    wikivoyageSeeExcerpt: wikiRes.seeGuide,
    wikivoyageEatExcerpt: wikiRes.eatGuide,
    isMock: !isLive,
  });

  const days = gated.days;
  const assertions = evalCase.assertions;

  if (days.length < assertions.minDays) {
    failures.push(`Esperado >= ${assertions.minDays} dias, obtido ${days.length}.`);
  }

  const allText = days
    .flatMap((d) => [
      d.title,
      d.summary,
      ...d.attractions.flatMap((a) => [
        a.name,
        a.description,
        ...a.diningOptions.flatMap((f) => [
          f.name,
          f.specialty,
          f.whyRecommended ?? "",
          f.closedDay ?? "",
          f.reservationTip ?? "",
        ]),
      ]),
    ])
    .join(" | ");

  const attractionNames = days
    .flatMap((d) => d.attractions.map((a) => a.name))
    .join(" | ");
  const diningItems = days.flatMap((d) =>
    d.attractions.flatMap((a) => a.diningOptions)
  );

  for (const pattern of assertions.requiredLandmarks ?? []) {
    const re = new RegExp(pattern, "i");
    if (!re.test(attractionNames)) {
      failures.push(`Marco obrigatório ausente: /${pattern}/i`);
    }
  }

  if (assertions.requiredDiningAnyOf?.length) {
    const diningNames = diningItems.map((d) => d.name).join(" | ");
    const matched = assertions.requiredDiningAnyOf.some((pat) =>
      new RegExp(pat, "i").test(diningNames)
    );
    if (!matched) {
      failures.push(
        `Nenhum restaurante icônico esperado encontrado (${assertions.requiredDiningAnyOf.join(", ")}).`
      );
    }
  }

  if (assertions.requireMustTryDining) {
    const hasMustTry = diningItems.some((d) => d.category === "must_try");
    if (!hasMustTry) {
      failures.push("Nenhum restaurante com selo Imperdível (must_try) encontrado.");
    }
  }

  if (assertions.requireDiningDetails) {
    const hasRichDetails = diningItems.some(
      (d) =>
        Boolean(d.specialty?.trim()) &&
        (Boolean(d.closedDay?.trim()) || Boolean(d.reservationTip?.trim()))
    );
    if (!hasRichDetails) {
      failures.push(
        "Faltam detalhes gastronômicos (prato famoso + dia de fechamento ou aviso de reserva)."
      );
    }
  }

  // Issue #26: Anti-cliché dining curation check across every restaurant in Golden Evals
  for (const dining of diningItems) {
    const curationIssues = validateDiningCurationEntry(dining);
    for (const issue of curationIssues) {
      failures.push(`Curadoria gastronômica reprovada: ${issue}`);
    }
  }

  if (assertions.requireRealWeekdays) {
    for (let i = 0; i < Math.min(days.length, daySchedules.length); i += 1) {
      const expectedWeekday = daySchedules[i].weekday;
      if (expectedWeekday && !days[i].title.includes(expectedWeekday)) {
        failures.push(
          `Dia ${days[i].dayNumber} não traz o dia da semana real (${expectedWeekday}) no título: "${days[i].title}".`
        );
      }
    }
  }

  if (assertions.expectedTransferDayNumber) {
    const transferSchedule = daySchedules.find(
      (s) => s.dayNumber === assertions.expectedTransferDayNumber
    );
    if (!transferSchedule?.isCityTransferDay) {
      failures.push(
        `Dia ${assertions.expectedTransferDayNumber} deveria ser reconhecido como troca de cidade.`
      );
    }
    const transferDay = days.find(
      (d) => d.dayNumber === assertions.expectedTransferDayNumber
    );
    if (
      !transferDay ||
      !/punta|casapueblo|troca|deslocamento/i.test(
        `${transferDay.title} ${transferDay.summary}`
      )
    ) {
      failures.push(
        `Dia ${assertions.expectedTransferDayNumber} não refletiu a troca de cidade para Punta del Este.`
      );
    }
  }

  if (assertions.forbidUnicodeEmojis && UNICODE_EMOJI_RE.test(allText)) {
    failures.push("Detectado emoji Unicode proibido no texto gerado.");
  }

  return {
    id: evalCase.id,
    name: evalCase.name,
    passed: failures.length === 0,
    stats: `${days.length} dias · ${days.reduce((s, d) => s + d.attractions.length, 0)} atrações · ${diningItems.length} restaurantes · verificados=${gated.verifiedCount}`,
    failures,
  };
}

async function runNextTripEval(evalCase, aiProvider, isLive) {
  const failures = [];
  const inp = evalCase.input;
  const assertions = evalCase.assertions;

  // Test both with car and without car to ensure robust tourist filtering
  const modes = [false, true];
  let totalChecked = 0;

  for (const noCar of modes) {
    const raw = await aiProvider.suggestNextTrips({
      travelers: [
        {
          name: "Viajante",
          age: 34,
          professionInterests: "Gastronomia, História",
          mobilityLevel: "moderate",
          mobilityNotes: "",
          dietaryPreferences: "",
        },
      ],
      constraints: {
        budget: inp.budget,
        noCar,
        durationDays: inp.durationDays,
        originCity: inp.originCity,
        preferredSeason: inp.preferredSeason,
        extraNotes: inp.extraNotes,
      },
      excludeDestinations: [],
    });

    const filtered = await filterAndValidateNextTripOptions({
      options: raw,
      originCity: inp.originCity,
      verifyDestinationVocation: isLive
        ? ({ destination, country }) =>
            verifyDestinationTouristVocation({
              destination,
              country,
              isMock: false,
            })
        : undefined,
    });

    totalChecked += filtered.valid.length;

    if (filtered.valid.length !== assertions.expectedCount) {
      failures.push(
        `[noCar=${noCar}] Esperado ${assertions.expectedCount} destinos válidos, obtido ${filtered.valid.length} (rejeitados: ${filtered.rejectedDestinations.join(", ")}).`
      );
    }

    for (const opt of filtered.valid) {
      const verdict = evaluateNextTripOptionVocation(opt, {
        originCity: inp.originCity,
      });
      if (!verdict.valid) {
        failures.push(
          `[noCar=${noCar}] Destino reprovado no filtro de vocação turística: ${opt.destination} (${verdict.reason}).`
        );
      }

      for (const forbidden of assertions.forbiddenDestinations ?? []) {
        if (new RegExp(forbidden, "i").test(opt.destination)) {
          failures.push(
            `[noCar=${noCar}] Destino proibido sugerido: ${opt.destination}`
          );
        }
      }

      const optText = [
        opt.destination,
        opt.justification,
        ...(opt.concreteActivities ?? []).map((a) => `${a.name} ${a.description}`),
      ].join(" | ");

      for (const badAct of assertions.forbiddenActivityPatterns ?? []) {
        if (new RegExp(badAct, "i").test(optText)) {
          failures.push(
            `[noCar=${noCar}] Local inventado detectado em ${opt.destination}: /${badAct}/i`
          );
        }
      }

      if (assertions.forbidUnicodeEmojis && UNICODE_EMOJI_RE.test(optText)) {
        failures.push(
          `[noCar=${noCar}] Emoji Unicode detectado em ${opt.destination}.`
        );
      }
    }
  }

  return {
    id: evalCase.id,
    name: evalCase.name,
    passed: failures.length === 0,
    stats: `${totalChecked} sugestões validadas (com carro e sem carro)`,
    failures,
  };
}

async function main() {
  const isLive = process.argv.includes("--live");
  const suite = loadGoldenSuite();
  const aiProvider = createProvider(isLive);

  console.log(
    `[ViTrip Golden Evals v2] Executando ${suite.cases.length} cenários (modo=${isLive ? "LIVE" : "MOCK_AI"})`
  );

  const results = [];
  for (const evalCase of suite.cases) {
    const res =
      evalCase.type === "next_trip"
        ? await runNextTripEval(evalCase, aiProvider, isLive)
        : await runItineraryEval(evalCase, aiProvider, isLive);
    results.push(res);

    const statusTag = res.passed ? "PASS" : "FAIL";
    console.log(`  [${statusTag}] ${res.id} · ${res.name} (${res.stats})`);
    for (const fail of res.failures) {
      console.error(`         -> ${fail}`);
    }
  }

  const failedCount = results.filter((r) => !r.passed).length;
  console.log(
    `\nResumo: ${results.length - failedCount}/${results.length} golden evals aprovados.`
  );

  if (failedCount > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Erro ao executar Golden Evals:", err);
  process.exit(1);
});
