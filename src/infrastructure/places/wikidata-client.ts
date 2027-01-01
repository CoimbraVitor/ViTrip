import type {
  AlertSource,
  ClassicLandmarkRef,
  DestinationGuidesCachePort,
  InterestPlaceRef,
} from "@/domain/ai";
import { haversineDistanceKm } from "@/domain/itinerary";
import type { TouristVocationEvidence } from "@/domain/next-trip";
import {
  buildDestinationCacheKey,
  InMemoryDestinationGuidesCache,
} from "@/infrastructure/supabase/destination-guides-cache-repository";

const USER_AGENT = "ViTrip/1.0 (https://github.com/vitrip; travel-curation)";
const FETCH_TIMEOUT_MS = 4500;
const CACHE_TTL_DAYS = 90;

function foldKey(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Curated high-sitelink classics seed (verified coordinates & canonical Wikipedia titles).
 * Used deterministically in MOCK_AI=true and merged with live Wikidata results so iconic landmarks
 * are never dropped even if Wikidata SPARQL throttles or times out.
 */
const CURATED_CITY_CLASSICS: Record<string, ClassicLandmarkRef[]> = {
  paris: [
    {
      name: "Torre Eiffel",
      aliases: ["Eiffel Tower", "Tour Eiffel"],
      city: "Paris",
      wikidataId: "Q243",
      sitelinks: 235,
      description: "Monumento ícone de ferro de 1889 no Champ de Mars com vista panorâmica de Paris.",
      latitude: 48.85837,
      longitude: 2.29448,
      wikipediaTitle: "Eiffel Tower",
      url: "https://pt.wikipedia.org/wiki/Torre_Eiffel",
    },
    {
      name: "Museu do Louvre",
      aliases: ["Louvre", "Musée du Louvre", "Louvre Museum"],
      city: "Paris",
      wikidataId: "Q19675",
      sitelinks: 182,
      description: "Maior museu de arte do mundo no antigo palácio real às margens do Sena.",
      latitude: 48.86061,
      longitude: 2.33764,
      wikipediaTitle: "Louvre",
      url: "https://pt.wikipedia.org/wiki/Museu_do_Louvre",
    },
    {
      name: "Catedral de Notre-Dame",
      aliases: ["Notre-Dame", "Notre-Dame de Paris", "Catedral de Notre-Dame de Paris"],
      city: "Paris",
      wikidataId: "Q2981",
      sitelinks: 168,
      description: "Catedral gótica histórica na Île de la Cité, marco zero de Paris.",
      latitude: 48.85297,
      longitude: 2.3499,
      wikipediaTitle: "Notre-Dame de Paris",
      url: "https://pt.wikipedia.org/wiki/Catedral_de_Notre-Dame_de_Paris",
    },
    {
      name: "Arco do Triunfo",
      aliases: ["Arc de Triomphe", "Arc de Triomphe de l'Étoile"],
      city: "Paris",
      wikidataId: "Q64436",
      sitelinks: 138,
      description: "Monumento neoclássico na Place Charles de Gaulle no topo da Champs-Élysées.",
      latitude: 48.87379,
      longitude: 2.29503,
      wikipediaTitle: "Arc de Triomphe",
      url: "https://pt.wikipedia.org/wiki/Arco_do_Triunfo_(Fran%C3%A7a)",
    },
    {
      name: "Basílica de Sacré-Cœur",
      aliases: ["Sacré-Cœur", "Sacre-Coeur", "Basilique du Sacré-Cœur de Montmartre"],
      city: "Paris",
      wikidataId: "Q191739",
      sitelinks: 112,
      description: "Basílica no alto da colina de Montmartre com uma das vistas mais amplas da cidade.",
      latitude: 48.8867,
      longitude: 2.3431,
      wikipediaTitle: "Sacré-Cœur, Paris",
      url: "https://pt.wikipedia.org/wiki/Bas%C3%ADlica_de_Sacr%C3%A9-C%C5%93ur",
    },
    {
      name: "Museu d'Orsay",
      aliases: ["Musée d'Orsay", "Orsay Museum"],
      city: "Paris",
      wikidataId: "Q23402",
      sitelinks: 108,
      description: "Antiga estação ferroviária Beaux-Arts dedicada ao impressionismo e pós-impressionismo.",
      latitude: 48.86,
      longitude: 2.32656,
      wikipediaTitle: "Musée d'Orsay",
      url: "https://pt.wikipedia.org/wiki/Museu_de_Orsay",
    },
  ],
  londres: [
    {
      name: "Big Ben e Palácio de Westminster",
      aliases: ["Big Ben", "Elizabeth Tower", "Palace of Westminster"],
      city: "Londres",
      wikidataId: "Q41225",
      sitelinks: 175,
      description: "Torre do relógio e sede histórica do Parlamento britânico às margens do Tâmisa.",
      latitude: 51.50073,
      longitude: -0.12463,
      wikipediaTitle: "Big Ben",
      url: "https://pt.wikipedia.org/wiki/Big_Ben",
    },
    {
      name: "Tower of London",
      aliases: ["Torre de Londres", "HM Tower of London"],
      city: "Londres",
      wikidataId: "Q62378",
      sitelinks: 148,
      description: "Fortaleza histórica normanda que abriga as Joias da Coroa Britânica.",
      latitude: 51.50811,
      longitude: -0.07595,
      wikipediaTitle: "Tower of London",
      url: "https://pt.wikipedia.org/wiki/Torre_de_Londres",
    },
    {
      name: "British Museum",
      aliases: ["Museu Britânico"],
      city: "Londres",
      wikidataId: "Q6373",
      sitelinks: 144,
      description: "Museu de história humana e cultura mundial em Bloomsbury, com a Pedra de Roseta.",
      latitude: 51.51941,
      longitude: -0.12696,
      wikipediaTitle: "British Museum",
      url: "https://pt.wikipedia.org/wiki/Museu_Brit%C3%A2nico",
    },
    {
      name: "Palácio de Buckingham",
      aliases: ["Buckingham Palace"],
      city: "Londres",
      wikidataId: "Q42182",
      sitelinks: 136,
      description: "Residência oficial da monarquia britânica em Westminster, palco da Troca da Guarda.",
      latitude: 51.50136,
      longitude: -0.14189,
      wikipediaTitle: "Buckingham Palace",
      url: "https://pt.wikipedia.org/wiki/Pal%C3%A1cio_de_Buckingham",
    },
    {
      name: "Tower Bridge",
      aliases: ["Ponte da Torre"],
      city: "Londres",
      wikidataId: "Q83125",
      sitelinks: 132,
      description: "Ponte basculante vitoriana sobre o Rio Tâmisa com passarelas panorâmicas.",
      latitude: 51.50546,
      longitude: -0.07536,
      wikipediaTitle: "Tower Bridge",
      url: "https://pt.wikipedia.org/wiki/Tower_Bridge",
    },
  ],
  montevideu: [
    {
      name: "Teatro Solís",
      aliases: ["Teatro Solis"],
      city: "Montevidéu",
      wikidataId: "Q1518249",
      sitelinks: 44,
      description: "Principal teatro histórico do Uruguai, inaugurado em 1856 na Ciudad Vieja.",
      latitude: -34.90787,
      longitude: -56.20116,
      wikipediaTitle: "Teatro Solís",
      url: "https://pt.wikipedia.org/wiki/Teatro_Sol%C3%ADs",
    },
    {
      name: "Mercado del Puerto",
      aliases: ["Mercado do Porto"],
      city: "Montevidéu",
      wikidataId: "Q6010620",
      sitelinks: 32,
      description: "Mercado histórico de ferro de 1868 famoso pelas parrillas uruguaias e ambiente cultural.",
      latitude: -34.90567,
      longitude: -56.21208,
      wikipediaTitle: "Mercado del Puerto",
      url: "https://es.wikipedia.org/wiki/Mercado_del_Puerto_(Montevideo)",
    },
    {
      name: "Plaza Independencia",
      aliases: ["Praça Independência", "Puerta de la Ciudadela", "Palacio Salvo"],
      city: "Montevidéu",
      wikidataId: "Q1534020",
      sitelinks: 38,
      description: "Praça central entre a Ciudad Vieja e o Centro, com o Palácio Salvo e o Mausoléu de Artigas.",
      latitude: -34.90655,
      longitude: -56.19977,
      wikipediaTitle: "Plaza Independencia, Montevideo",
      url: "https://pt.wikipedia.org/wiki/Pra%C3%A7a_Independ%C3%AAncia_(Montevid%C3%A9u)",
    },
    {
      name: "Rambla de Montevidéu",
      aliases: ["Rambla de Pocitos", "Rambla Sur"],
      city: "Montevidéu",
      wikidataId: "Q1135834",
      sitelinks: 28,
      description: "Orla contínua de 22 km à beira do Rio da Prata, perfeita para caminhadas no pôr do sol.",
      latitude: -34.91826,
      longitude: -56.14891,
      wikipediaTitle: "Rambla of Montevideo",
      url: "https://pt.wikipedia.org/wiki/Rambla_de_Montevid%C3%A9u",
    },
    {
      name: "Estádio Centenario",
      aliases: ["Estadio Centenario", "Museu do Futebol"],
      city: "Montevidéu",
      wikidataId: "Q190377",
      sitelinks: 78,
      description: "Palco da primeira Copa do Mundo em 1930, com o Museu do Futebol uruguaio.",
      latitude: -34.89454,
      longitude: -56.15283,
      wikipediaTitle: "Estadio Centenario",
      url: "https://pt.wikipedia.org/wiki/Est%C3%A1dio_Centenario",
    },
  ],
  "punta del este": [
    {
      name: "Casapueblo",
      aliases: ["Museo Taller de Casapueblo", "Punta Ballena"],
      city: "Punta del Este",
      wikidataId: "Q1046771",
      sitelinks: 34,
      description: "Escultura habitável criada por Carlos Páez Vilaró em Punta Ballena com cerimônia do pôr do sol.",
      latitude: -34.90868,
      longitude: -55.04488,
      wikipediaTitle: "Casapueblo",
      url: "https://pt.wikipedia.org/wiki/Casapueblo",
    },
    {
      name: "La Mano (Los Dedos)",
      aliases: ["Los Dedos", "Monumento al Ahogado", "Playa Brava"],
      city: "Punta del Este",
      wikidataId: "Q1518220",
      sitelinks: 30,
      description: "Escultura icônica emergindo da areia na Playa Brava, assinada por Mario Irarrázabal.",
      latitude: -34.95772,
      longitude: -54.93706,
      wikipediaTitle: "La Mano de Punta del Este",
      url: "https://pt.wikipedia.org/wiki/La_Mano_(Punta_del_Este)",
    },
    {
      name: "Puerto de Punta del Este",
      aliases: ["Porto de Punta del Este", "Península"],
      city: "Punta del Este",
      wikidataId: "Q10351975",
      sitelinks: 20,
      description: "Marina clássica da península onde leões-marinhos costumam descansar junto aos barcos de pesca.",
      latitude: -34.9647,
      longitude: -54.94895,
      wikipediaTitle: "Punta del Este",
      url: "https://pt.wikipedia.org/wiki/Punta_del_Este",
    },
    {
      name: "Farol de José Ignacio",
      aliases: ["Faro de José Ignacio", "José Ignacio"],
      city: "Punta del Este",
      wikidataId: "Q5856426",
      sitelinks: 18,
      description: "Vilarejo costeiro sofisticado com farol de 1877, praias abertas e gastronomia renomada.",
      latitude: -34.84617,
      longitude: -54.63315,
      wikipediaTitle: "José Ignacio, Uruguay",
      url: "https://es.wikipedia.org/wiki/Faro_de_Jos%C3%A9_Ignacio",
    },
  ],
  lisboa: [
    {
      name: "Mosteiro dos Jerónimos",
      aliases: ["Jerónimos Monastery"],
      city: "Lisboa",
      wikidataId: "Q192727",
      sitelinks: 92,
      description: "Obra-prima do estilo manuelino em Belém, Patrimônio Mundial da UNESCO.",
      latitude: 38.6979,
      longitude: -9.2067,
      wikipediaTitle: "Jerónimos Monastery",
      url: "https://pt.wikipedia.org/wiki/Mosteiro_dos_Jer%C3%B3nimos",
    },
    {
      name: "Torre de Belém",
      aliases: ["Belém Tower"],
      city: "Lisboa",
      wikidataId: "Q215003",
      sitelinks: 104,
      description: "Fortificação do século XVI às margens do Tejo símbolo das navegações portuguesas.",
      latitude: 38.69158,
      longitude: -9.21598,
      wikipediaTitle: "Belém Tower",
      url: "https://pt.wikipedia.org/wiki/Torre_de_Bel%C3%A9m",
    },
    {
      name: "Castelo de São Jorge",
      aliases: ["São Jorge Castle"],
      city: "Lisboa",
      wikidataId: "Q623407",
      sitelinks: 76,
      description: "Fortaleza histórica no topo de Alfama com vista panorâmica sobre Lisboa e o Rio Tejo.",
      latitude: 38.71391,
      longitude: -9.13348,
      wikipediaTitle: "São Jorge Castle",
      url: "https://pt.wikipedia.org/wiki/Castelo_de_S%C3%A3o_Jorge",
    },
    {
      name: "Praça do Comércio",
      aliases: ["Terreiro do Paço"],
      city: "Lisboa",
      wikidataId: "Q754175",
      sitelinks: 64,
      description: "Praça pombalina aberta para o Tejo com o Arco da Rua Augusta.",
      latitude: 38.70775,
      longitude: -9.13659,
      wikipediaTitle: "Praça do Comércio",
      url: "https://pt.wikipedia.org/wiki/Pra%C3%A7a_do_Com%C3%A9rcio",
    },
  ],
};

const CITY_ALIASES: Record<string, string> = {
  london: "londres",
  londres: "londres",
  paris: "paris",
  montevideo: "montevideu",
  montevideu: "montevideu",
  "punta del este": "punta del este",
  punta: "punta del este",
  lisbon: "lisboa",
  lisboa: "lisboa",
};

interface CuratedInterestGem {
  cityKey: string;
  interestPattern: RegExp;
  place: InterestPlaceRef;
}

const CURATED_INTEREST_GEMS: readonly CuratedInterestGem[] = [
  {
    cityKey: "londres",
    interestPattern: /psico|psicanal|freud|mente|terapia|saude\s+mental/i,
    place: {
      name: "Freud Museum London",
      interest: "Psicologia",
      city: "Londres",
      description:
        "Última residência de Sigmund Freud e Anna Freud em Hampstead, preservando o divã original e a biblioteca pessoal.",
      latitude: 51.54842,
      longitude: -0.17745,
      wikipediaTitle: "Freud Museum, London",
      url: "https://en.wikipedia.org/wiki/Freud_Museum,_London",
    },
  },
  {
    cityKey: "londres",
    interestPattern: /literat|livro|historia|cultur/i,
    place: {
      name: "The British Library (Treasures Gallery)",
      interest: "História e Literatura",
      city: "Londres",
      description:
        "Galeria gratuita com a Magna Carta, manuscritos originais dos Beatles, Jane Austen e Leonardo da Vinci.",
      latitude: 51.52997,
      longitude: -0.12767,
      wikipediaTitle: "British Library",
      url: "https://en.wikipedia.org/wiki/British_Library",
    },
  },
  {
    cityKey: "paris",
    interestPattern: /arte|museu|pintura|cultur/i,
    place: {
      name: "Museu d'Orsay",
      interest: "Arte e Museus",
      city: "Paris",
      description:
        "Acervo impressionista de Monet, Van Gogh e Renoir em uma antiga estação ferroviária do século XIX.",
      latitude: 48.86,
      longitude: 2.32656,
      wikipediaTitle: "Musée d'Orsay",
      url: "https://pt.wikipedia.org/wiki/Museu_de_Orsay",
    },
  },
  {
    cityKey: "paris",
    interestPattern: /psico|filosof|literat|cafe/i,
    place: {
      name: "Musée de l'Histoire de la Médecine & Quartier Latin",
      interest: "Psicologia e História",
      city: "Paris",
      description:
        "Coleção histórica ligada à Université Paris Cité e aos círculos intelectuais de Saint-Germain-des-Prés.",
      latitude: 48.85139,
      longitude: 2.34083,
      wikipediaTitle: "Musée d'Histoire de la Médecine",
      url: "https://en.wikipedia.org/wiki/Mus%C3%A9e_d%27Histoire_de_la_M%C3%A9decine",
    },
  },
  {
    cityKey: "montevideu",
    interestPattern: /literat|livro|cafe|arquitet|historia/i,
    place: {
      name: "Librería Más Puro Verso",
      interest: "Literatura e Arquitetura",
      city: "Montevidéu",
      description:
        "Livraria histórica instalada no edifício Art Nouveau da antiga óptica Pablo Ferrando na Peatonal Sarandí.",
      latitude: -34.90683,
      longitude: -56.20445,
      wikipediaTitle: "Ciudad Vieja, Montevideo",
      url: "https://es.wikipedia.org/wiki/Ciudad_Vieja_(Montevideo)",
    },
  },
  {
    cityKey: "lisboa",
    interestPattern: /literat|livro|historia|cafe/i,
    place: {
      name: "Livraria Bertrand do Chiado",
      interest: "Literatura e História",
      city: "Lisboa",
      description:
        "Livraria em atividade mais antiga do mundo (fundada em 1732), no coração do Chiado.",
      latitude: 38.71071,
      longitude: -9.14228,
      wikipediaTitle: "Bertrand (bookstore)",
      url: "https://pt.wikipedia.org/wiki/Livraria_Bertrand",
    },
  },
];

const INTEREST_EN_TRANSLATIONS: Record<string, string> = {
  psicologia: "psychology museum Freud",
  psicanalise: "psychoanalysis Freud museum",
  literatura: "literature museum historic bookshop",
  arquitetura: "architecture landmark museum",
  arte: "art museum gallery",
  "arte e museus": "art museum gallery",
  historia: "history museum monument",
  gastronomia: "historic food market culinary",
  cafes: "historic cafe coffeehouse",
  ciencia: "science museum observatory",
  musica: "music museum concert hall",
  cinema: "cinema museum film",
  fotografia: "photography museum gallery",
  natureza: "botanical garden park",
};

function resolveCanonicalCityKey(city: string): string {
  const folded = foldKey(city);
  return CITY_ALIASES[folded] ?? folded;
}

export function getSeededClassicsForCity(city: string): ClassicLandmarkRef[] {
  const canonical = resolveCanonicalCityKey(city);
  return (CURATED_CITY_CLASSICS[canonical] ?? []).map((item) => ({ ...item }));
}

async function fetchCityWikidataCoords(
  city: string,
  country: string,
  fetchImpl: typeof fetch
): Promise<{ lat: number; lng: number } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("titles", city);
    url.searchParams.set("redirects", "1");
    url.searchParams.set("prop", "coordinates");
    url.searchParams.set("format", "json");

    const res = await fetchImpl(url.toString(), {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          { coordinates?: Array<{ lat?: number; lon?: number }> }
        >;
      };
    };
    const coord = Object.values(json.query?.pages ?? {})[0]?.coordinates?.[0];
    if (
      coord &&
      typeof coord.lat === "number" &&
      typeof coord.lon === "number"
    ) {
      return { lat: coord.lat, lng: coord.lon };
    }

    // Fallback to Photon for city center if Wikipedia page lacked coordinates
    const photonUrl = new URL("https://photon.komoot.io/api/");
    photonUrl.searchParams.set(
      "q",
      [city, country].filter(Boolean).join(", ")
    );
    photonUrl.searchParams.set("limit", "1");
    const pRes = await fetchImpl(photonUrl.toString(), {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
    if (!pRes.ok) return null;
    const pJson = (await pRes.json()) as {
      features?: Array<{ geometry?: { coordinates?: [number, number] } }>;
    };
    const pt = pJson.features?.[0]?.geometry?.coordinates;
    if (!pt || pt.length < 2) return null;
    return { lat: pt[1], lng: pt[0] };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function queryWikidataClassicsAroundPoint(
  city: string,
  lat: number,
  lng: number,
  fetchImpl: typeof fetch
): Promise<ClassicLandmarkRef[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    // Query notable landmarks/museums/monuments/parks/theatres within 18 km ranked by global sitelinks
    const sparql = `
SELECT ?item ?itemLabel ?itemDescription ?sitelinks ?coord ?article WHERE {
  SERVICE wikibase:around {
    ?item wdt:P625 ?coord .
    bd:serviceParam wikibase:center "Point(${lng.toFixed(4)} ${lat.toFixed(4)})"^^geo:wktLiteral .
    bd:serviceParam wikibase:radius "18" .
  }
  ?item wikibase:sitelinks ?sitelinks .
  FILTER(?sitelinks >= 12)
  VALUES ?type { wd:Q33506 wd:Q4989906 wd:Q570116 wd:Q22698 wd:Q16970 wd:Q24354 wd:Q174782 wd:Q16560 wd:Q23413 }
  ?item wdt:P31/wdt:P279* ?type .
  OPTIONAL {
    ?article schema:about ?item ;
             schema:isPartOf <https://en.wikipedia.org/> .
  }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "pt,en". }
}
ORDER BY DESC(?sitelinks)
LIMIT 12
`.trim();

    const url = new URL("https://query.wikidata.org/sparql");
    url.searchParams.set("format", "json");
    url.searchParams.set("query", sparql);

    const res = await fetchImpl(url.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/sparql-results+json",
      },
    });
    if (!res.ok) return [];

    const json = (await res.json()) as {
      results?: {
        bindings?: Array<{
          item?: { value?: string };
          itemLabel?: { value?: string };
          itemDescription?: { value?: string };
          sitelinks?: { value?: string };
          coord?: { value?: string };
          article?: { value?: string };
        }>;
      };
    };

    const seen = new Set<string>();
    const results: ClassicLandmarkRef[] = [];

    for (const row of json.results?.bindings ?? []) {
      const name = row.itemLabel?.value?.trim();
      if (!name || /^Q\d+$/.test(name)) continue;
      const key = foldKey(name);
      if (!key || seen.has(key)) continue;
      seen.add(key);

      const coordMatch = row.coord?.value?.match(
        /Point\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/i
      );
      const lonNum = coordMatch ? Number(coordMatch[1]) : null;
      const latNum = coordMatch ? Number(coordMatch[2]) : null;
      const sitelinks = Number(row.sitelinks?.value ?? 0);
      const wikidataId = row.item?.value?.split("/").pop();
      const articleUrl = row.article?.value;
      const wikiTitle = articleUrl
        ? decodeURIComponent(articleUrl.split("/wiki/")[1] ?? "").replace(
            /_/g,
            " "
          )
        : null;

      results.push({
        name,
        city,
        wikidataId,
        sitelinks: Number.isFinite(sitelinks) ? sitelinks : 0,
        description: row.itemDescription?.value?.trim() || "",
        latitude: latNum !== null && Number.isFinite(latNum) ? Number(latNum.toFixed(5)) : null,
        longitude: lonNum !== null && Number.isFinite(lonNum) ? Number(lonNum.toFixed(5)) : null,
        wikipediaTitle: wikiTitle || name,
        url: articleUrl || row.item?.value,
      });
    }

    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function mergeClassics(
  primary: readonly ClassicLandmarkRef[],
  secondary: readonly ClassicLandmarkRef[],
  maxCount = 10
): ClassicLandmarkRef[] {
  const merged: ClassicLandmarkRef[] = [];
  const seen = new Set<string>();

  for (const item of [...primary, ...secondary]) {
    const keys = [item.name, ...(item.aliases ?? [])]
      .map(foldKey)
      .filter(Boolean);
    if (keys.some((k) => seen.has(k))) continue;
    for (const k of keys) seen.add(k);
    merged.push(item);
  }

  return merged
    .sort((a, b) => (b.sitelinks ?? 0) - (a.sitelinks ?? 0))
    .slice(0, maxCount);
}

/**
 * Fetches mandatory classic landmarks for one or more cities ordered by global `sitelinks`,
 * backed by `destination_guides_cache` (90-day TTL) + in-memory fallback.
 */
export async function fetchDestinationClassics(params: {
  destinations: Array<{ city: string; country: string }>;
  cache?: DestinationGuidesCachePort;
  isMock?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<{ classics: ClassicLandmarkRef[]; sources: AlertSource[] }> {
  const cache = params.cache ?? new InMemoryDestinationGuidesCache();
  const fetchImpl = params.fetchImpl ?? fetch;
  const allClassics: ClassicLandmarkRef[] = [];
  const sources: AlertSource[] = [];
  const seenSources = new Set<string>();

  const uniqueTargets = params.destinations
    .filter((d) => Boolean(d.city.trim()))
    .slice(0, 3);

  for (const target of uniqueTargets) {
    const cacheKey = buildDestinationCacheKey(target.city, target.country);
    const seeded = getSeededClassicsForCity(target.city);

    if (params.isMock) {
      allClassics.push(...seeded);
      for (const s of seeded) {
        if (s.url && !seenSources.has(s.url)) {
          seenSources.add(s.url);
          sources.push({ title: `Wikipedia · ${s.name}`, url: s.url });
        }
      }
      continue;
    }

    const cached = await cache.get(cacheKey).catch(() => null);
    if (cached && cached.classics.length > 0) {
      const merged = mergeClassics(cached.classics, seeded, 10);
      allClassics.push(...merged);
      for (const src of cached.sources) {
        if (!seenSources.has(src.url)) {
          seenSources.add(src.url);
          sources.push(src);
        }
      }
      continue;
    }

    const cityCenter = await fetchCityWikidataCoords(
      target.city,
      target.country,
      fetchImpl
    );
    const liveClassics = cityCenter
      ? await queryWikidataClassicsAroundPoint(
          target.city,
          cityCenter.lat,
          cityCenter.lng,
          fetchImpl
        )
      : [];

    const merged = mergeClassics(seeded, liveClassics, 10);
    allClassics.push(...merged);

    const citySources: AlertSource[] = [];
    for (const item of merged.slice(0, 4)) {
      if (item.url && /^https?:\/\//i.test(item.url)) {
        const src = { title: `Wikidata · ${item.name}`, url: item.url };
        citySources.push(src);
        if (!seenSources.has(src.url)) {
          seenSources.add(src.url);
          sources.push(src);
        }
      }
    }

    if (merged.length > 0) {
      const now = new Date();
      const expires = new Date(
        now.getTime() + CACHE_TTL_DAYS * 86_400_000
      );
      await cache
        .upsert({
          destinationKey: cacheKey,
          city: target.city,
          country: target.country,
          classics: merged,
          eatGuide: null,
          seeGuide: null,
          sources: citySources,
          fetchedAt: now.toISOString(),
          expiresAt: expires.toISOString(),
        })
        .catch(() => {});
    }
  }

  return {
    classics: mergeClassics(allClassics, [], 14),
    sources: sources.slice(0, 8),
  };
}

/**
 * Real interest-based place discovery BEFORE calling the AI.
 * Combines destination + `tripProfile` interests via Wikipedia/Wikidata Search API
 * (e.g. `Londres + Psicologia` -> `Freud Museum London` with real coords and URL).
 */
export async function searchInterestPlaces(params: {
  destinations: readonly string[];
  country?: string;
  interests: readonly string[];
  isMock?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<{ places: InterestPlaceRef[]; sources: AlertSource[] }> {
  const cleanInterests = params.interests
    .map((s) => s.trim())
    .filter((s) => s.length >= 3)
    .slice(0, 4);
  const cleanDestinations = params.destinations
    .map((d) => d.trim())
    .filter(Boolean)
    .slice(0, 2);

  if (cleanInterests.length === 0 || cleanDestinations.length === 0) {
    return { places: [], sources: [] };
  }

  const found: InterestPlaceRef[] = [];
  const seenNames = new Set<string>();
  const sources: AlertSource[] = [];

  // 1. Check high-precision curated real interest gems first (0 latency, works in mock & live)
  for (const dest of cleanDestinations) {
    const cityKey = resolveCanonicalCityKey(dest);
    for (const gem of CURATED_INTEREST_GEMS) {
      if (gem.cityKey !== cityKey) continue;
      const matchedInterest = cleanInterests.find((int) =>
        gem.interestPattern.test(foldKey(int))
      );
      if (!matchedInterest) continue;
      const key = foldKey(gem.place.name);
      if (seenNames.has(key)) continue;
      seenNames.add(key);
      found.push({ ...gem.place, interest: matchedInterest });
      if (gem.place.url) {
        sources.push({
          title: `Wikipedia · ${gem.place.name}`,
          url: gem.place.url,
        });
      }
    }
  }

  if (params.isMock) {
    return { places: found, sources };
  }

  const fetchImpl = params.fetchImpl ?? fetch;

  // 2. Live Wikipedia Search API combining city + interest (with real coordinates & URL)
  for (const dest of cleanDestinations) {
    const center = await fetchCityWikidataCoords(
      dest,
      params.country ?? "",
      fetchImpl
    );

    for (const interest of cleanInterests.slice(0, 3)) {
      const interestFold = foldKey(interest);
      const translated = INTEREST_EN_TRANSLATIONS[interestFold] ?? interest;
      const query = `${dest} ${translated}`;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const url = new URL("https://en.wikipedia.org/w/api.php");
        url.searchParams.set("action", "query");
        url.searchParams.set("generator", "search");
        url.searchParams.set("gsrsearch", query);
        url.searchParams.set("gsrlimit", "5");
        url.searchParams.set("prop", "coordinates|info|extracts");
        url.searchParams.set("exintro", "1");
        url.searchParams.set("explaintext", "1");
        url.searchParams.set("exsentences", "2");
        url.searchParams.set("inprop", "url");
        url.searchParams.set("format", "json");

        const res = await fetchImpl(url.toString(), {
          signal: controller.signal,
          headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
        });
        if (!res.ok) continue;

        const json = (await res.json()) as {
          query?: {
            pages?: Record<
              string,
              {
                title?: string;
                extract?: string;
                fullurl?: string;
                coordinates?: Array<{ lat?: number; lon?: number }>;
              }
            >;
          };
        };

        const pages = Object.values(json.query?.pages ?? {});
        for (const page of pages) {
          const title = page.title?.trim();
          const coord = page.coordinates?.[0];
          if (
            !title ||
            !coord ||
            typeof coord.lat !== "number" ||
            typeof coord.lon !== "number"
          ) {
            continue;
          }

          // Skip generic city/country pages
          if (foldKey(title) === foldKey(dest)) continue;

          // Ensure place is actually inside/near the target destination (<= 35 km)
          if (center) {
            const dist = haversineDistanceKm(
              center.lat,
              center.lng,
              coord.lat,
              coord.lon
            );
            if (dist > 35) continue;
          }

          const key = foldKey(title);
          if (seenNames.has(key)) continue;
          seenNames.add(key);

          const pageUrl =
            page.fullurl ||
            `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;

          found.push({
            name: title,
            interest,
            city: dest,
            description: (page.extract ?? "").trim().slice(0, 220),
            latitude: Number(coord.lat.toFixed(5)),
            longitude: Number(coord.lon.toFixed(5)),
            wikipediaTitle: title,
            url: pageUrl,
          });
          sources.push({ title: `Wikipedia · ${title}`, url: pageUrl });
          break; // max 1 live gem per interest per city
        }
      } catch {
        // fail-safe
      } finally {
        clearTimeout(timer);
      }
    }
  }

  return { places: found.slice(0, 6), sources: sources.slice(0, 6) };
}

/**
 * Verifies real tourist vocation for a Next Trip destination using Wikivoyage & Wikipedia sitelinks.
 */
export async function verifyDestinationTouristVocation(params: {
  destination: string;
  country: string;
  isMock?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<TouristVocationEvidence> {
  if (params.isMock) {
    return {};
  }

  const primaryCity = params.destination.split(/[&,/·]/)[0]?.trim();
  if (!primaryCity) return { hasWikivoyageGuide: false, wikidataSitelinks: 0 };

  const fetchImpl = params.fetchImpl ?? fetch;

  const checkWikivoyage = async (lang: "pt" | "en"): Promise<boolean> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const url = new URL(`https://${lang}.wikivoyage.org/w/api.php`);
      url.searchParams.set("action", "query");
      url.searchParams.set("titles", primaryCity);
      url.searchParams.set("redirects", "1");
      url.searchParams.set("prop", "extracts");
      url.searchParams.set("explaintext", "1");
      url.searchParams.set("exchars", "500");
      url.searchParams.set("format", "json");
      const res = await fetchImpl(url.toString(), {
        signal: controller.signal,
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      });
      if (!res.ok) return false;
      const json = (await res.json()) as {
        query?: { pages?: Record<string, { missing?: unknown; extract?: string }> };
      };
      const page = Object.values(json.query?.pages ?? {})[0];
      return Boolean(
        page && page.missing === undefined && (page.extract?.trim().length ?? 0) >= 240
      );
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  };

  const checkSitelinks = async (): Promise<number> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const url = new URL("https://en.wikipedia.org/w/api.php");
      url.searchParams.set("action", "query");
      url.searchParams.set("titles", primaryCity);
      url.searchParams.set("redirects", "1");
      url.searchParams.set("prop", "langlinks");
      url.searchParams.set("lllimit", "50");
      url.searchParams.set("format", "json");
      const res = await fetchImpl(url.toString(), {
        signal: controller.signal,
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      });
      if (!res.ok) return 0;
      const json = (await res.json()) as {
        query?: { pages?: Record<string, { langlinks?: unknown[] }> };
      };
      const page = Object.values(json.query?.pages ?? {})[0];
      return Array.isArray(page?.langlinks) ? page.langlinks.length : 0;
    } catch {
      return 0;
    } finally {
      clearTimeout(timer);
    }
  };

  const [ptGuide, enGuide, sitelinks] = await Promise.all([
    checkWikivoyage("pt"),
    checkWikivoyage("en"),
    checkSitelinks(),
  ]);

  return {
    hasWikivoyageGuide: ptGuide || enGuide,
    wikidataSitelinks: sitelinks,
  };
}
