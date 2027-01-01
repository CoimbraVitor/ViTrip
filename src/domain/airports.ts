export interface AirportEntry {
  iata: string;
  name: string;
  city: string;
  country: string;
  countryCode: string;
  aliases?: readonly string[];
}

/**
 * Curated lightweight local catalog of major Brazilian and international airports
 * for zero-latency autocomplete in flight forms.
 */
export const AIRPORTS_CATALOG: readonly AirportEntry[] = [
  // Brasil
  { iata: "GRU", name: "Guarulhos", city: "São Paulo", country: "Brasil", countryCode: "BR", aliases: ["Cumbica", "Sao Paulo"] },
  { iata: "CGH", name: "Congonhas", city: "São Paulo", country: "Brasil", countryCode: "BR", aliases: ["Sao Paulo"] },
  { iata: "VCP", name: "Viracopos", city: "Campinas", country: "Brasil", countryCode: "BR", aliases: ["Sao Paulo"] },
  { iata: "GIG", name: "Galeão", city: "Rio de Janeiro", country: "Brasil", countryCode: "BR", aliases: ["Tom Jobim", "Galeao"] },
  { iata: "SDU", name: "Santos Dumont", city: "Rio de Janeiro", country: "Brasil", countryCode: "BR" },
  { iata: "BSB", name: "Presidente Juscelino Kubitschek", city: "Brasília", country: "Brasil", countryCode: "BR" },
  { iata: "CNF", name: "Confins", city: "Belo Horizonte", country: "Brasil", countryCode: "BR", aliases: ["Tancredo Neves", "BH"] },
  { iata: "IZA", name: "Zona da Mata", city: "Juiz de Fora", country: "Brasil", countryCode: "BR", aliases: ["Goiana"] },
  { iata: "POA", name: "Salgado Filho", city: "Porto Alegre", country: "Brasil", countryCode: "BR" },
  { iata: "CWB", name: "Afonso Pena", city: "Curitiba", country: "Brasil", countryCode: "BR" },
  { iata: "FLN", name: "Hercílio Luz", city: "Florianópolis", country: "Brasil", countryCode: "BR", aliases: ["Floripa"] },
  { iata: "NVT", name: "Ministro Victor Konder", city: "Navegantes", country: "Brasil", countryCode: "BR", aliases: ["Balneario Camboriu", "Blumenau"] },
  { iata: "SSA", name: "Deputado Luís Eduardo Magalhães", city: "Salvador", country: "Brasil", countryCode: "BR" },
  { iata: "REC", name: "Guararapes", city: "Recife", country: "Brasil", countryCode: "BR" },
  { iata: "FOR", name: "Pinto Martins", city: "Fortaleza", country: "Brasil", countryCode: "BR" },
  { iata: "NAT", name: "São Gonçalo do Amarante", city: "Natal", country: "Brasil", countryCode: "BR" },
  { iata: "MCZ", name: "Zumbi dos Palmares", city: "Maceió", country: "Brasil", countryCode: "BR" },
  { iata: "BEL", name: "Val-de-Cans", city: "Belém", country: "Brasil", countryCode: "BR" },
  { iata: "MAO", name: "Eduardo Gomes", city: "Manaus", country: "Brasil", countryCode: "BR" },
  { iata: "GYN", name: "Santa Genoveva", city: "Goiânia", country: "Brasil", countryCode: "BR" },
  { iata: "CGB", name: "Marechal Rondon", city: "Cuiabá", country: "Brasil", countryCode: "BR" },
  { iata: "VIX", name: "Eurico de Aguiar Salles", city: "Vitória", country: "Brasil", countryCode: "BR" },
  { iata: "BPS", name: "Porto Seguro", city: "Porto Seguro", country: "Brasil", countryCode: "BR" },
  { iata: "IGU", name: "Cataratas", city: "Foz do Iguaçu", country: "Brasil", countryCode: "BR" },
  { iata: "SLZ", name: "Marechal Cunha Machado", city: "São Luís", country: "Brasil", countryCode: "BR" },

  // América do Sul
  { iata: "MVD", name: "Carrasco", city: "Montevidéu", country: "Uruguai", countryCode: "UY", aliases: ["Montevideo"] },
  { iata: "PDP", name: "Cap. de Corbeta Carlos A. Curbelo", city: "Punta del Este", country: "Uruguai", countryCode: "UY" },
  { iata: "EZE", name: "Ministro Pistarini (Ezeiza)", city: "Buenos Aires", country: "Argentina", countryCode: "AR" },
  { iata: "AEP", name: "Aeroparque Jorge Newbery", city: "Buenos Aires", country: "Argentina", countryCode: "AR" },
  { iata: "BRC", name: "Teniente Luis Candelaria", city: "Bariloche", country: "Argentina", countryCode: "AR" },
  { iata: "MDZ", name: "El Plumerillo", city: "Mendoza", country: "Argentina", countryCode: "AR" },
  { iata: "SCL", name: "Arturo Merino Benítez", city: "Santiago", country: "Chile", countryCode: "CL" },
  { iata: "LIM", name: "Jorge Chávez", city: "Lima", country: "Peru", countryCode: "PE" },
  { iata: "CUZ", name: "Alejandro Velasco Astete", city: "Cusco", country: "Peru", countryCode: "PE" },
  { iata: "BOG", name: "El Dorado", city: "Bogotá", country: "Colômbia", countryCode: "CO" },
  { iata: "CTG", name: "Rafael Núñez", city: "Cartagena", country: "Colômbia", countryCode: "CO" },
  { iata: "MDE", name: "José María Córdova", city: "Medellín", country: "Colômbia", countryCode: "CO" },
  { iata: "UIO", name: "Mariscal Sucre", city: "Quito", country: "Equador", countryCode: "EC" },
  { iata: "ASU", name: "Silvio Pettirossi", city: "Assunção", country: "Paraguai", countryCode: "PY", aliases: ["Asuncion"] },

  // Europa
  { iata: "LIS", name: "Humberto Delgado", city: "Lisboa", country: "Portugal", countryCode: "PT", aliases: ["Lisbon", "Portela"] },
  { iata: "OPO", name: "Francisco Sá Carneiro", city: "Porto", country: "Portugal", countryCode: "PT" },
  { iata: "FAO", name: "Faro", city: "Faro", country: "Portugal", countryCode: "PT", aliases: ["Algarve"] },
  { iata: "FNC", name: "Cristiano Ronaldo", city: "Funchal", country: "Portugal", countryCode: "PT", aliases: ["Madeira"] },
  { iata: "MAD", name: "Adolfo Suárez Madrid-Barajas", city: "Madri", country: "Espanha", countryCode: "ES", aliases: ["Madrid", "Barajas"] },
  { iata: "BCN", name: "Josep Tarradellas Barcelona-El Prat", city: "Barcelona", country: "Espanha", countryCode: "ES", aliases: ["El Prat"] },
  { iata: "CDG", name: "Charles de Gaulle", city: "Paris", country: "França", countryCode: "FR", aliases: ["Roissy"] },
  { iata: "ORY", name: "Orly", city: "Paris", country: "França", countryCode: "FR" },
  { iata: "NCE", name: "Côte d'Azur", city: "Nice", country: "França", countryCode: "FR" },
  { iata: "FCO", name: "Leonardo da Vinci (Fiumicino)", city: "Roma", country: "Itália", countryCode: "IT", aliases: ["Rome"] },
  { iata: "MXP", name: "Malpensa", city: "Milão", country: "Itália", countryCode: "IT", aliases: ["Milan", "Milano"] },
  { iata: "VCE", name: "Marco Polo", city: "Veneza", country: "Itália", countryCode: "IT", aliases: ["Venice", "Venezia"] },
  { iata: "FLR", name: "Peretola", city: "Florença", country: "Itália", countryCode: "IT", aliases: ["Florence", "Firenze"] },
  { iata: "NAP", name: "Capodichino", city: "Nápoles", country: "Itália", countryCode: "IT", aliases: ["Naples", "Napoli"] },
  { iata: "LHR", name: "Heathrow", city: "Londres", country: "Reino Unido", countryCode: "GB", aliases: ["London"] },
  { iata: "LGW", name: "Gatwick", city: "Londres", country: "Reino Unido", countryCode: "GB", aliases: ["London"] },
  { iata: "STN", name: "Stansted", city: "Londres", country: "Reino Unido", countryCode: "GB", aliases: ["London"] },
  { iata: "EDI", name: "Edinburgh", city: "Edimburgo", country: "Reino Unido", countryCode: "GB" },
  { iata: "AMS", name: "Schiphol", city: "Amsterdã", country: "Países Baixos", countryCode: "NL", aliases: ["Amsterdam", "Holanda"] },
  { iata: "FRA", name: "Frankfurt", city: "Frankfurt", country: "Alemanha", countryCode: "DE" },
  { iata: "MUC", name: "Franz Josef Strauss", city: "Munique", country: "Alemanha", countryCode: "DE", aliases: ["Munich", "Munchen"] },
  { iata: "BER", name: "Brandenburg", city: "Berlim", country: "Alemanha", countryCode: "DE", aliases: ["Berlin"] },
  { iata: "ZRH", name: "Zurich", city: "Zurique", country: "Suíça", countryCode: "CH" },
  { iata: "GVA", name: "Genebra", city: "Genebra", country: "Suíça", countryCode: "CH", aliases: ["Geneva"] },
  { iata: "VIE", name: "Schwechat", city: "Viena", country: "Áustria", countryCode: "AT", aliases: ["Vienna", "Wien"] },
  { iata: "PRG", name: "Václav Havel", city: "Praga", country: "República Tcheca", countryCode: "CZ", aliases: ["Prague"] },
  { iata: "BRU", name: "Zaventem", city: "Bruxelas", country: "Bélgica", countryCode: "BE", aliases: ["Brussels"] },
  { iata: "DUB", name: "Dublin", city: "Dublin", country: "Irlanda", countryCode: "IE" },
  { iata: "ATH", name: "Eleftherios Venizelos", city: "Atenas", country: "Grécia", countryCode: "GR", aliases: ["Athens"] },
  { iata: "IST", name: "Istanbul Airport", city: "Istambul", country: "Turquia", countryCode: "TR", aliases: ["Istanbul"] },
  { iata: "CPH", name: "Kastrup", city: "Copenhague", country: "Dinamarca", countryCode: "DK", aliases: ["Copenhagen"] },
  { iata: "ARN", name: "Arlanda", city: "Estocolmo", country: "Suécia", countryCode: "SE", aliases: ["Stockholm"] },
  { iata: "KEF", name: "Keflavík", city: "Reykjavik", country: "Islândia", countryCode: "IS" },

  // América do Norte, Central e Caribe
  { iata: "JFK", name: "John F. Kennedy", city: "Nova York", country: "Estados Unidos", countryCode: "US", aliases: ["New York", "NYC"] },
  { iata: "EWR", name: "Newark Liberty", city: "Nova York", country: "Estados Unidos", countryCode: "US", aliases: ["New York", "Newark"] },
  { iata: "MIA", name: "Miami International", city: "Miami", country: "Estados Unidos", countryCode: "US" },
  { iata: "MCO", name: "Orlando International", city: "Orlando", country: "Estados Unidos", countryCode: "US" },
  { iata: "FLL", name: "Fort Lauderdale", city: "Fort Lauderdale", country: "Estados Unidos", countryCode: "US", aliases: ["Miami"] },
  { iata: "LAX", name: "Los Angeles International", city: "Los Angeles", country: "Estados Unidos", countryCode: "US" },
  { iata: "SFO", name: "San Francisco International", city: "São Francisco", country: "Estados Unidos", countryCode: "US", aliases: ["San Francisco"] },
  { iata: "ORD", name: "O'Hare", city: "Chicago", country: "Estados Unidos", countryCode: "US" },
  { iata: "ATL", name: "Hartsfield-Jackson", city: "Atlanta", country: "Estados Unidos", countryCode: "US" },
  { iata: "BOS", name: "Logan", city: "Boston", country: "Estados Unidos", countryCode: "US" },
  { iata: "LAS", name: "Harry Reid", city: "Las Vegas", country: "Estados Unidos", countryCode: "US" },
  { iata: "YYZ", name: "Pearson", city: "Toronto", country: "Canadá", countryCode: "CA" },
  { iata: "YUL", name: "Pierre Elliott Trudeau", city: "Montreal", country: "Canadá", countryCode: "CA" },
  { iata: "YVR", name: "Vancouver International", city: "Vancouver", country: "Canadá", countryCode: "CA" },
  { iata: "MEX", name: "Benito Juárez", city: "Cidade do México", country: "México", countryCode: "MX", aliases: ["Mexico City"] },
  { iata: "CUN", name: "Cancún International", city: "Cancún", country: "México", countryCode: "MX" },
  { iata: "PTY", name: "Tocumen", city: "Cidade do Panamá", country: "Panamá", countryCode: "PA", aliases: ["Panama City"] },
  { iata: "PUJ", name: "Punta Cana", city: "Punta Cana", country: "República Dominicana", countryCode: "DO" },

  // Ásia, Oriente Médio, Oceania e África
  { iata: "HND", name: "Haneda", city: "Tóquio", country: "Japão", countryCode: "JP", aliases: ["Tokyo"] },
  { iata: "NRT", name: "Narita", city: "Tóquio", country: "Japão", countryCode: "JP", aliases: ["Tokyo"] },
  { iata: "KIX", name: "Kansai", city: "Osaka", country: "Japão", countryCode: "JP", aliases: ["Kyoto", "Quioto"] },
  { iata: "ICN", name: "Incheon", city: "Seul", country: "Coreia do Sul", countryCode: "KR", aliases: ["Seoul"] },
  { iata: "SIN", name: "Changi", city: "Singapura", country: "Singapura", countryCode: "SG", aliases: ["Singapore"] },
  { iata: "BKK", name: "Suvarnabhumi", city: "Bangkok", country: "Tailândia", countryCode: "TH" },
  { iata: "DXB", name: "Dubai International", city: "Dubai", country: "Emirados Árabes Unidos", countryCode: "AE" },
  { iata: "DOH", name: "Hamad International", city: "Doha", country: "Catar", countryCode: "QA" },
  { iata: "SYD", name: "Kingsford Smith", city: "Sydney", country: "Austrália", countryCode: "AU" },
  { iata: "AKL", name: "Auckland", city: "Auckland", country: "Nova Zelândia", countryCode: "NZ" },
  { iata: "JNB", name: "O. R. Tambo", city: "Joanesburgo", country: "África do Sul", countryCode: "ZA", aliases: ["Johannesburg"] },
  { iata: "CPT", name: "Cape Town International", city: "Cidade do Cabo", country: "África do Sul", countryCode: "ZA", aliases: ["Cape Town"] },
  { iata: "CMN", name: "Mohammed V", city: "Casablanca", country: "Marrocos", countryCode: "MA" },
];

function foldText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function findAirportByCode(code: string | null | undefined): AirportEntry | null {
  const clean = (code ?? "").trim().toUpperCase();
  if (clean.length !== 3) return null;
  return AIRPORTS_CATALOG.find((airport) => airport.iata === clean) ?? null;
}

/**
 * Extracts a clean uppercase 3-letter IATA code fallback from user input when no catalog airport matches.
 */
export function normalizeIataFallback(raw: string): string {
  return raw
    .replace(/[^a-zA-Z]/g, "")
    .toUpperCase()
    .slice(0, 3);
}

/**
 * Searches airports by IATA code, city, airport name, country, or alias (accent-insensitive).
 */
export function searchAirports(query: string, limit = 10): AirportEntry[] {
  const needle = foldText(query);
  if (!needle) {
    return AIRPORTS_CATALOG.slice(0, limit);
  }

  const exactIata: AirportEntry[] = [];
  const startsWith: AirportEntry[] = [];
  const includes: AirportEntry[] = [];

  for (const airport of AIRPORTS_CATALOG) {
    const code = airport.iata.toLowerCase();
    const city = foldText(airport.city);
    const name = foldText(airport.name);
    const country = foldText(airport.country);
    const aliases = (airport.aliases ?? []).map(foldText);

    if (code === needle) {
      exactIata.push(airport);
    } else if (
      code.startsWith(needle) ||
      city.startsWith(needle) ||
      name.startsWith(needle) ||
      aliases.some((alias) => alias.startsWith(needle))
    ) {
      startsWith.push(airport);
    } else if (
      city.includes(needle) ||
      name.includes(needle) ||
      country.includes(needle) ||
      aliases.some((alias) => alias.includes(needle))
    ) {
      includes.push(airport);
    }
  }

  return [...exactIata, ...startsWith, ...includes].slice(0, limit);
}
