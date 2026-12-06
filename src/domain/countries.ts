export interface CountryEntry {
  code: string;
  name: string;
  aliases?: readonly string[];
}

/**
 * Complete Portuguese (PT-BR) list of sovereign countries & major travel territories
 * for instant zero-latency local autocomplete.
 */
export const COUNTRIES_PT: readonly CountryEntry[] = [
  { code: "AF", name: "Afeganistão", aliases: ["Afghanistan"] },
  { code: "ZA", name: "África do Sul", aliases: ["South Africa"] },
  { code: "AL", name: "Albânia", aliases: ["Albania"] },
  { code: "DE", name: "Alemanha", aliases: ["Germany", "Deutschland"] },
  { code: "AD", name: "Andorra" },
  { code: "AO", name: "Angola" },
  { code: "AG", name: "Antígua e Barbuda", aliases: ["Antigua and Barbuda"] },
  { code: "SA", name: "Arábia Saudita", aliases: ["Saudi Arabia"] },
  { code: "DZ", name: "Argélia", aliases: ["Algeria"] },
  { code: "AR", name: "Argentina" },
  { code: "AM", name: "Armênia", aliases: ["Armenia"] },
  { code: "AW", name: "Aruba" },
  { code: "AU", name: "Austrália", aliases: ["Australia"] },
  { code: "AT", name: "Áustria", aliases: ["Austria", "Österreich"] },
  { code: "AZ", name: "Azerbaijão", aliases: ["Azerbaijan"] },
  { code: "BS", name: "Bahamas" },
  { code: "BH", name: "Bahrein", aliases: ["Bahrain"] },
  { code: "BD", name: "Bangladesh" },
  { code: "BB", name: "Barbados" },
  { code: "BE", name: "Bélgica", aliases: ["Belgium", "Belgie", "Belgique"] },
  { code: "BZ", name: "Belize" },
  { code: "BJ", name: "Benin" },
  { code: "BY", name: "Bielorrússia", aliases: ["Belarus"] },
  { code: "BO", name: "Bolívia", aliases: ["Bolivia"] },
  { code: "BA", name: "Bósnia e Herzegovina", aliases: ["Bosnia and Herzegovina"] },
  { code: "BW", name: "Botsuana", aliases: ["Botswana"] },
  { code: "BR", name: "Brasil", aliases: ["Brazil"] },
  { code: "BN", name: "Brunei" },
  { code: "BG", name: "Bulgária", aliases: ["Bulgaria"] },
  { code: "BF", name: "Burkina Faso" },
  { code: "BI", name: "Burundi" },
  { code: "BT", name: "Butão", aliases: ["Bhutan"] },
  { code: "CV", name: "Cabo Verde", aliases: ["Cape Verde"] },
  { code: "CM", name: "Camarões", aliases: ["Cameroon"] },
  { code: "KH", name: "Camboja", aliases: ["Cambodia"] },
  { code: "CA", name: "Canadá", aliases: ["Canada"] },
  { code: "QA", name: "Catar", aliases: ["Qatar"] },
  { code: "KZ", name: "Cazaquistão", aliases: ["Kazakhstan"] },
  { code: "TD", name: "Chade", aliases: ["Chad"] },
  { code: "CL", name: "Chile" },
  { code: "CN", name: "China" },
  { code: "CY", name: "Chipre", aliases: ["Cyprus"] },
  { code: "CO", name: "Colômbia", aliases: ["Colombia"] },
  { code: "KM", name: "Comores", aliases: ["Comoros"] },
  { code: "CG", name: "Congo" },
  { code: "KP", name: "Coreia do Norte", aliases: ["North Korea"] },
  { code: "KR", name: "Coreia do Sul", aliases: ["South Korea", "Korea"] },
  { code: "CI", name: "Costa do Marfim", aliases: ["Ivory Coast", "Cote d'Ivoire"] },
  { code: "CR", name: "Costa Rica" },
  { code: "HR", name: "Croácia", aliases: ["Croatia", "Hrvatska"] },
  { code: "CU", name: "Cuba" },
  { code: "CW", name: "Curaçao", aliases: ["Curacao"] },
  { code: "DK", name: "Dinamarca", aliases: ["Denmark", "Danmark"] },
  { code: "DJ", name: "Djibuti", aliases: ["Djibouti"] },
  { code: "DM", name: "Dominica" },
  { code: "EG", name: "Egito", aliases: ["Egypt"] },
  { code: "SV", name: "El Salvador" },
  { code: "AE", name: "Emirados Árabes Unidos", aliases: ["UAE", "Dubai", "United Arab Emirates"] },
  { code: "EC", name: "Equador", aliases: ["Ecuador"] },
  { code: "ER", name: "Eritreia", aliases: ["Eritrea"] },
  { code: "SK", name: "Eslováquia", aliases: ["Slovakia"] },
  { code: "SI", name: "Eslovênia", aliases: ["Slovenia"] },
  { code: "ES", name: "Espanha", aliases: ["Spain", "España"] },
  { code: "US", name: "Estados Unidos", aliases: ["EUA", "USA", "United States", "United States of America"] },
  { code: "EE", name: "Estônia", aliases: ["Estonia"] },
  { code: "SZ", name: "Essuatíni", aliases: ["Eswatini", "Suazilândia"] },
  { code: "ET", name: "Etiópia", aliases: ["Ethiopia"] },
  { code: "FJ", name: "Fiji" },
  { code: "PH", name: "Filipinas", aliases: ["Philippines"] },
  { code: "FI", name: "Finlândia", aliases: ["Finland", "Suomi"] },
  { code: "FR", name: "França", aliases: ["France"] },
  { code: "GA", name: "Gabão", aliases: ["Gabon"] },
  { code: "GM", name: "Gâmbia", aliases: ["Gambia"] },
  { code: "GH", name: "Gana", aliases: ["Ghana"] },
  { code: "GE", name: "Geórgia", aliases: ["Georgia"] },
  { code: "GD", name: "Granada", aliases: ["Grenada"] },
  { code: "GR", name: "Grécia", aliases: ["Greece", "Hellas"] },
  { code: "GT", name: "Guatemala" },
  { code: "GY", name: "Guiana", aliases: ["Guyana"] },
  { code: "GN", name: "Guiné", aliases: ["Guinea"] },
  { code: "GQ", name: "Guiné Equatorial", aliases: ["Equatorial Guinea"] },
  { code: "GW", name: "Guiné-Bissau", aliases: ["Guinea-Bissau"] },
  { code: "HT", name: "Haiti" },
  { code: "HN", name: "Honduras" },
  { code: "HK", name: "Hong Kong" },
  { code: "HU", name: "Hungria", aliases: ["Hungary", "Magyarország"] },
  { code: "YE", name: "Iêmen", aliases: ["Yemen"] },
  { code: "IN", name: "Índia", aliases: ["India"] },
  { code: "ID", name: "Indonésia", aliases: ["Indonesia", "Bali"] },
  { code: "IR", name: "Irã", aliases: ["Iran"] },
  { code: "IQ", name: "Iraque", aliases: ["Iraq"] },
  { code: "IE", name: "Irlanda", aliases: ["Ireland"] },
  { code: "IS", name: "Islândia", aliases: ["Iceland", "Ísland"] },
  { code: "IL", name: "Israel" },
  { code: "IT", name: "Itália", aliases: ["Italy", "Italia"] },
  { code: "JM", name: "Jamaica" },
  { code: "JP", name: "Japão", aliases: ["Japan", "Nippon"] },
  { code: "JO", name: "Jordânia", aliases: ["Jordan"] },
  { code: "KW", name: "Kuwait" },
  { code: "LA", name: "Laos" },
  { code: "LS", name: "Lesoto", aliases: ["Lesotho"] },
  { code: "LV", name: "Letônia", aliases: ["Latvia"] },
  { code: "LB", name: "Líbano", aliases: ["Lebanon"] },
  { code: "LR", name: "Libéria", aliases: ["Liberia"] },
  { code: "LY", name: "Líbia", aliases: ["Libya"] },
  { code: "LI", name: "Liechtenstein" },
  { code: "LT", name: "Lituânia", aliases: ["Lithuania"] },
  { code: "LU", name: "Luxemburgo", aliases: ["Luxembourg"] },
  { code: "MK", name: "Macedônia do Norte", aliases: ["North Macedonia"] },
  { code: "MG", name: "Madagascar" },
  { code: "MY", name: "Malásia", aliases: ["Malaysia"] },
  { code: "MW", name: "Malawi" },
  { code: "MV", name: "Maldivas", aliases: ["Maldives"] },
  { code: "ML", name: "Mali" },
  { code: "MT", name: "Malta" },
  { code: "MA", name: "Marrocos", aliases: ["Morocco", "Maroc"] },
  { code: "MU", name: "Maurício", aliases: ["Mauritius"] },
  { code: "MR", name: "Mauritânia", aliases: ["Mauritania"] },
  { code: "MX", name: "México", aliases: ["Mexico"] },
  { code: "MM", name: "Mianmar", aliases: ["Myanmar"] },
  { code: "FM", name: "Micronésia", aliases: ["Micronesia"] },
  { code: "MZ", name: "Moçambique", aliases: ["Mozambique"] },
  { code: "MD", name: "Moldávia", aliases: ["Moldova"] },
  { code: "MC", name: "Mônaco", aliases: ["Monaco"] },
  { code: "MN", name: "Mongólia", aliases: ["Mongolia"] },
  { code: "ME", name: "Montenegro" },
  { code: "NA", name: "Namíbia", aliases: ["Namibia"] },
  { code: "NR", name: "Nauru" },
  { code: "NP", name: "Nepal" },
  { code: "NI", name: "Nicarágua", aliases: ["Nicaragua"] },
  { code: "NE", name: "Níger", aliases: ["Niger"] },
  { code: "NG", name: "Nigéria", aliases: ["Nigeria"] },
  { code: "NO", name: "Noruega", aliases: ["Norway", "Norge"] },
  { code: "NZ", name: "Nova Zelândia", aliases: ["New Zealand"] },
  { code: "OM", name: "Omã", aliases: ["Oman"] },
  { code: "NL", name: "Países Baixos", aliases: ["Holanda", "Netherlands", "Holland", "Nederland"] },
  { code: "PW", name: "Palau" },
  { code: "PA", name: "Panamá", aliases: ["Panama"] },
  { code: "PG", name: "Papua-Nova Guiné", aliases: ["Papua New Guinea"] },
  { code: "PK", name: "Paquistão", aliases: ["Pakistan"] },
  { code: "PY", name: "Paraguai", aliases: ["Paraguay"] },
  { code: "PE", name: "Peru" },
  { code: "PL", name: "Polônia", aliases: ["Poland", "Polska"] },
  { code: "PR", name: "Porto Rico", aliases: ["Puerto Rico"] },
  { code: "PT", name: "Portugal" },
  { code: "KE", name: "Quênia", aliases: ["Kenya"] },
  { code: "KG", name: "Quirguistão", aliases: ["Kyrgyzstan"] },
  { code: "KI", name: "Quiribati", aliases: ["Kiribati"] },
  { code: "GB", name: "Reino Unido", aliases: ["UK", "Inglaterra", "Escócia", "United Kingdom", "England", "Great Britain"] },
  { code: "CF", name: "República Centro-Africana", aliases: ["Central African Republic"] },
  { code: "CD", name: "República Democrática do Congo", aliases: ["DR Congo"] },
  { code: "DO", name: "República Dominicana", aliases: ["Dominican Republic", "Punta Cana"] },
  { code: "CZ", name: "República Tcheca", aliases: ["Tchéquia", "Czechia", "Czech Republic"] },
  { code: "RO", name: "Romênia", aliases: ["Romania"] },
  { code: "RW", name: "Ruanda", aliases: ["Rwanda"] },
  { code: "RU", name: "Rússia", aliases: ["Russia"] },
  { code: "WS", name: "Samoa" },
  { code: "SM", name: "San Marino" },
  { code: "LC", name: "Santa Lúcia", aliases: ["Saint Lucia"] },
  { code: "KN", name: "São Cristóvão e Névis", aliases: ["Saint Kitts and Nevis"] },
  { code: "ST", name: "São Tomé e Príncipe", aliases: ["Sao Tome and Principe"] },
  { code: "VC", name: "São Vicente e Granadinas", aliases: ["Saint Vincent"] },
  { code: "SC", name: "Seicheles", aliases: ["Seychelles"] },
  { code: "SN", name: "Senegal" },
  { code: "SL", name: "Serra Leoa", aliases: ["Sierra Leone"] },
  { code: "RS", name: "Sérvia", aliases: ["Serbia"] },
  { code: "SG", name: "Singapura", aliases: ["Cingapura", "Singapore"] },
  { code: "SY", name: "Síria", aliases: ["Syria"] },
  { code: "SO", name: "Somália", aliases: ["Somalia"] },
  { code: "LK", name: "Sri Lanka" },
  { code: "SD", name: "Sudão", aliases: ["Sudan"] },
  { code: "SS", name: "Sudão do Sul", aliases: ["South Sudan"] },
  { code: "SE", name: "Suécia", aliases: ["Sweden", "Sverige"] },
  { code: "CH", name: "Suíça", aliases: ["Switzerland", "Schweiz", "Suisse"] },
  { code: "SR", name: "Suriname" },
  { code: "TH", name: "Tailândia", aliases: ["Thailand"] },
  { code: "TW", name: "Taiwan" },
  { code: "TJ", name: "Tajiquistão", aliases: ["Tajikistan"] },
  { code: "TZ", name: "Tanzânia", aliases: ["Tanzania"] },
  { code: "TL", name: "Timor-Leste", aliases: ["East Timor"] },
  { code: "TG", name: "Togo" },
  { code: "TO", name: "Tonga" },
  { code: "TT", name: "Trinidad e Tobago", aliases: ["Trinidad and Tobago"] },
  { code: "TN", name: "Tunísia", aliases: ["Tunisia"] },
  { code: "TM", name: "Turcomenistão", aliases: ["Turkmenistan"] },
  { code: "TR", name: "Turquia", aliases: ["Turkey", "Türkiye"] },
  { code: "TV", name: "Tuvalu" },
  { code: "UA", name: "Ucrânia", aliases: ["Ukraine"] },
  { code: "UG", name: "Uganda" },
  { code: "UY", name: "Uruguai", aliases: ["Uruguay"] },
  { code: "UZ", name: "Uzbequistão", aliases: ["Uzbekistan"] },
  { code: "VU", name: "Vanuatu" },
  { code: "VA", name: "Vaticano", aliases: ["Vatican City"] },
  { code: "VE", name: "Venezuela" },
  { code: "VN", name: "Vietnã", aliases: ["Vietnam"] },
  { code: "ZM", name: "Zâmbia", aliases: ["Zambia"] },
  { code: "ZW", name: "Zimbábue", aliases: ["Zimbabwe"] },
];

function foldText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function searchCountries(query: string, limit = 12): CountryEntry[] {
  const needle = foldText(query);
  if (!needle) {
    return COUNTRIES_PT.slice(0, limit);
  }

  const startsWith: CountryEntry[] = [];
  const includes: CountryEntry[] = [];

  for (const country of COUNTRIES_PT) {
    const foldedName = foldText(country.name);
    const foldedCode = country.code.toLowerCase();
    const aliases = (country.aliases ?? []).map(foldText);

    if (
      foldedName.startsWith(needle) ||
      foldedCode === needle ||
      aliases.some((a) => a.startsWith(needle))
    ) {
      startsWith.push(country);
    } else if (
      foldedName.includes(needle) ||
      aliases.some((a) => a.includes(needle))
    ) {
      includes.push(country);
    }
  }

  return [...startsWith, ...includes].slice(0, limit);
}

/**
 * Translates an external API country name (e.g. "Spain", "United States", "Italia")
 * into the canonical Portuguese name from COUNTRIES_PT when matched.
 */
export function resolvePortugueseCountryName(raw: string | null | undefined): string {
  const folded = foldText(raw ?? "");
  if (!folded) return "";
  for (const country of COUNTRIES_PT) {
    if (foldText(country.name) === folded || country.code.toLowerCase() === folded) {
      return country.name;
    }
    if ((country.aliases ?? []).some((a) => foldText(a) === folded)) {
      return country.name;
    }
  }
  return (raw ?? "").trim();
}
