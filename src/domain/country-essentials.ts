export type CountryDocumentCategory =
  | "domestic"
  | "mercosul"
  | "passport_schengen"
  | "passport_eta_or_visa"
  | "passport_visa_free";

export interface CountryEssentialInfo {
  code: string;
  name: string;
  aliases: readonly string[];
  voltage: string;
  plugTypes: readonly string[];
  plugSummary: string;
  adapterRequired: boolean;
  adapterNote: string;
  documentCategory: CountryDocumentCategory;
  documentRequirement: string;
  requiresSchengenInsurance: boolean;
  currencyCode: string;
  currencyName: string;
  timezoneFromBrasilia: string;
}

export interface AggregatedCountryEssentials {
  countries: CountryEssentialInfo[];
  voltages: string[];
  plugTypes: string[];
  currencies: Array<{ code: string; name: string }>;
  requiresPassport: boolean;
  allowsMercosulRgOnly: boolean;
  requiresSchengenInsurance: boolean;
  requiresVisaOrEta: boolean;
  needsAdapter: boolean;
  hasBrazilianPlugOnly: boolean;
  documentSummary: string;
  powerSummary: string;
  currencySummary: string;
  timezoneSummary: string;
}

/**
 * Verified static catalog (0% AI) of practical travel essentials for Brazilian travelers.
 * Covers major destinations in South America, Europe, North/Central America, Asia, Oceania, and Africa.
 */
export const COUNTRY_ESSENTIALS_CATALOG: readonly CountryEssentialInfo[] = [
  // América do Sul
  {
    code: "BR",
    name: "Brasil",
    aliases: ["Brazil"],
    voltage: "127V ou 220V (varia por cidade)",
    plugTypes: ["C", "N"],
    plugSummary: "C e N (padrão brasileiro)",
    adapterRequired: false,
    adapterNote: "Tomadas no padrão brasileiro. Confira apenas a voltagem local antes de ligar secadores.",
    documentCategory: "domestic",
    documentRequirement: "RG, CNH ou documento oficial com foto para voos nacionais.",
    requiresSchengenInsurance: false,
    currencyCode: "BRL",
    currencyName: "Real",
    timezoneFromBrasilia: "Horário de Brasília (ou -1h/-2h no Norte e Centro-Oeste)",
  },
  {
    code: "UY",
    name: "Uruguai",
    aliases: ["Uruguay"],
    voltage: "220V",
    plugTypes: ["C", "F", "I", "L"],
    plugSummary: "C, I e L",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa na maioria das tomadas; leve adaptador para 3 pinos ou tipo I.",
    documentCategory: "mercosul",
    documentRequirement: "RG físico (menos de 10 anos, em bom estado) ou passaporte válido. CNH não vale para imigração.",
    requiresSchengenInsurance: false,
    currencyCode: "UYU",
    currencyName: "Peso Uruguaio",
    timezoneFromBrasilia: "Mesmo fuso de Brasília",
  },
  {
    code: "AR",
    name: "Argentina",
    aliases: [],
    voltage: "220V",
    plugTypes: ["C", "I"],
    plugSummary: "C e I",
    adapterRequired: true,
    adapterNote: "Muitas tomadas são do tipo I (pinos chatos inclinados). Leve adaptador.",
    documentCategory: "mercosul",
    documentRequirement: "RG físico (menos de 10 anos, em bom estado) ou passaporte válido. CNH não vale para imigração.",
    requiresSchengenInsurance: false,
    currencyCode: "ARS",
    currencyName: "Peso Argentino",
    timezoneFromBrasilia: "Mesmo fuso de Brasília",
  },
  {
    code: "CL",
    name: "Chile",
    aliases: [],
    voltage: "220V",
    plugTypes: ["C", "L"],
    plugSummary: "C e L",
    adapterRequired: true,
    adapterNote: "Plugue brasileiro de 2 pinos finos encaixa; para 3 pinos (tipo N), leve adaptador.",
    documentCategory: "mercosul",
    documentRequirement: "RG físico (menos de 10 anos, em bom estado) ou passaporte válido. CNH não vale para imigração.",
    requiresSchengenInsurance: false,
    currencyCode: "CLP",
    currencyName: "Peso Chileno",
    timezoneFromBrasilia: "-1h a 0h em relação a Brasília",
  },
  {
    code: "PY",
    name: "Paraguai",
    aliases: ["Paraguay"],
    voltage: "220V",
    plugTypes: ["C"],
    plugSummary: "C",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; leve adaptador para aparelhos de 3 pinos.",
    documentCategory: "mercosul",
    documentRequirement: "RG físico (menos de 10 anos, em bom estado) ou passaporte válido. CNH não vale para imigração.",
    requiresSchengenInsurance: false,
    currencyCode: "PYG",
    currencyName: "Guarani",
    timezoneFromBrasilia: "-1h a 0h em relação a Brasília",
  },
  {
    code: "PE",
    name: "Peru",
    aliases: [],
    voltage: "220V",
    plugTypes: ["A", "B", "C"],
    plugSummary: "A, B e C",
    adapterRequired: true,
    adapterNote: "Tomadas mistas com pinos chatos e redondos. Leve adaptador universal.",
    documentCategory: "mercosul",
    documentRequirement: "RG físico (menos de 10 anos, em bom estado) ou passaporte válido. CNH não vale para imigração.",
    requiresSchengenInsurance: false,
    currencyCode: "PEN",
    currencyName: "Sol Peruano",
    timezoneFromBrasilia: "-2h em relação a Brasília",
  },
  {
    code: "CO",
    name: "Colômbia",
    aliases: ["Colombia"],
    voltage: "110V",
    plugTypes: ["A", "B"],
    plugSummary: "A e B (pinos chatos)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomadas de pinos chatos).",
    documentCategory: "mercosul",
    documentRequirement: "RG físico (menos de 10 anos) ou passaporte válido + formulário Check-Mig. CNH não vale.",
    requiresSchengenInsurance: false,
    currencyCode: "COP",
    currencyName: "Peso Colombiano",
    timezoneFromBrasilia: "-2h em relação a Brasília",
  },
  {
    code: "EC",
    name: "Equador",
    aliases: ["Ecuador"],
    voltage: "120V",
    plugTypes: ["A", "B"],
    plugSummary: "A e B (pinos chatos)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomadas de pinos chatos).",
    documentCategory: "mercosul",
    documentRequirement: "RG físico (menos de 10 anos) ou passaporte válido. CNH não vale.",
    requiresSchengenInsurance: false,
    currencyCode: "USD",
    currencyName: "Dólar Americano",
    timezoneFromBrasilia: "-2h em relação a Brasília",
  },
  {
    code: "BO",
    name: "Bolívia",
    aliases: ["Bolivia"],
    voltage: "230V",
    plugTypes: ["A", "C"],
    plugSummary: "A e C",
    adapterRequired: true,
    adapterNote: "Tomadas mistas A e C. Leve adaptador universal e confira a vacina de febre amarela (CIVP).",
    documentCategory: "mercosul",
    documentRequirement: "RG físico (menos de 10 anos) ou passaporte válido + certificado de febre amarela (CIVP). CNH não vale.",
    requiresSchengenInsurance: false,
    currencyCode: "BOB",
    currencyName: "Boliviano",
    timezoneFromBrasilia: "-1h em relação a Brasília",
  },

  // Europa — Espaço Schengen
  {
    code: "PT",
    name: "Portugal",
    aliases: [],
    voltage: "230V",
    plugTypes: ["C", "F"],
    plugSummary: "C e F",
    adapterRequired: true,
    adapterNote: "Plugue brasileiro fino de 2 pinos encaixa; para 3 pinos (tipo N), leve adaptador.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "EUR",
    currencyName: "Euro",
    timezoneFromBrasilia: "+3h a +4h em relação a Brasília",
  },
  {
    code: "ES",
    name: "Espanha",
    aliases: ["Spain", "Espana"],
    voltage: "230V",
    plugTypes: ["C", "F"],
    plugSummary: "C e F",
    adapterRequired: true,
    adapterNote: "Plugue brasileiro fino de 2 pinos encaixa; para 3 pinos (tipo N), leve adaptador.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "EUR",
    currencyName: "Euro",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "FR",
    name: "França",
    aliases: ["France", "Franca"],
    voltage: "230V",
    plugTypes: ["C", "E"],
    plugSummary: "C e E",
    adapterRequired: true,
    adapterNote: "Plugue brasileiro fino de 2 pinos encaixa; para 3 pinos (tipo N), leve adaptador.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "EUR",
    currencyName: "Euro",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "IT",
    name: "Itália",
    aliases: ["Italy", "Italia"],
    voltage: "230V",
    plugTypes: ["C", "F", "L"],
    plugSummary: "C, F e L",
    adapterRequired: true,
    adapterNote: "Plugue brasileiro fino de 2 pinos encaixa na maioria das tomadas; leve adaptador para 3 pinos.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "EUR",
    currencyName: "Euro",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "DE",
    name: "Alemanha",
    aliases: ["Germany", "Deutschland"],
    voltage: "230V",
    plugTypes: ["C", "F"],
    plugSummary: "C e F",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; para 3 pinos (tipo N), leve adaptador.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "EUR",
    currencyName: "Euro",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "NL",
    name: "Países Baixos",
    aliases: ["Holanda", "Netherlands", "Holland", "Nederland"],
    voltage: "230V",
    plugTypes: ["C", "F"],
    plugSummary: "C e F",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; para 3 pinos (tipo N), leve adaptador.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "EUR",
    currencyName: "Euro",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "BE",
    name: "Bélgica",
    aliases: ["Belgium", "Belgica", "Belgie", "Belgique"],
    voltage: "230V",
    plugTypes: ["C", "E"],
    plugSummary: "C e E",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; para 3 pinos (tipo N), leve adaptador.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "EUR",
    currencyName: "Euro",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "CH",
    name: "Suíça",
    aliases: ["Switzerland", "Suica", "Schweiz", "Suisse"],
    voltage: "230V",
    plugTypes: ["C", "J"],
    plugSummary: "C e J",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; tomadas tipo J não aceitam plugue brasileiro de 3 pinos.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "CHF",
    currencyName: "Franco Suíço",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "AT",
    name: "Áustria",
    aliases: ["Austria", "Osterreich"],
    voltage: "230V",
    plugTypes: ["C", "F"],
    plugSummary: "C e F",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; para 3 pinos (tipo N), leve adaptador.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "EUR",
    currencyName: "Euro",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "GR",
    name: "Grécia",
    aliases: ["Greece", "Grecia", "Hellas"],
    voltage: "230V",
    plugTypes: ["C", "F"],
    plugSummary: "C e F",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; para 3 pinos (tipo N), leve adaptador.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "EUR",
    currencyName: "Euro",
    timezoneFromBrasilia: "+5h a +6h em relação a Brasília",
  },
  {
    code: "CZ",
    name: "República Tcheca",
    aliases: ["Czechia", "Czech Republic", "Tchequia"],
    voltage: "230V",
    plugTypes: ["C", "E"],
    plugSummary: "C e E",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; para 3 pinos (tipo N), leve adaptador.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "CZK",
    currencyName: "Coroa Tcheca",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "HU",
    name: "Hungria",
    aliases: ["Hungary"],
    voltage: "230V",
    plugTypes: ["C", "F"],
    plugSummary: "C e F",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; para 3 pinos (tipo N), leve adaptador.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "HUF",
    currencyName: "Florim Húngaro",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "PL",
    name: "Polônia",
    aliases: ["Poland", "Polonia"],
    voltage: "230V",
    plugTypes: ["C", "E"],
    plugSummary: "C e E",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; para 3 pinos (tipo N), leve adaptador.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "PLN",
    currencyName: "Zloty Polonês",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "HR",
    name: "Croácia",
    aliases: ["Croatia", "Croacia"],
    voltage: "230V",
    plugTypes: ["C", "F"],
    plugSummary: "C e F",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; para 3 pinos (tipo N), leve adaptador.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "EUR",
    currencyName: "Euro",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "DK",
    name: "Dinamarca",
    aliases: ["Denmark"],
    voltage: "230V",
    plugTypes: ["C", "E", "F", "K"],
    plugSummary: "C, F e K",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; leve adaptador para 3 pinos.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "DKK",
    currencyName: "Coroa Dinamarquesa",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "SE",
    name: "Suécia",
    aliases: ["Sweden", "Suecia"],
    voltage: "230V",
    plugTypes: ["C", "F"],
    plugSummary: "C e F",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; leve adaptador para 3 pinos.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "SEK",
    currencyName: "Coroa Sueca",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "NO",
    name: "Noruega",
    aliases: ["Norway"],
    voltage: "230V",
    plugTypes: ["C", "F"],
    plugSummary: "C e F",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; leve adaptador para 3 pinos.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "NOK",
    currencyName: "Coroa Norueguesa",
    timezoneFromBrasilia: "+4h a +5h em relação a Brasília",
  },
  {
    code: "IS",
    name: "Islândia",
    aliases: ["Iceland", "Islandia"],
    voltage: "230V",
    plugTypes: ["C", "F"],
    plugSummary: "C e F",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; leve adaptador para 3 pinos.",
    documentCategory: "passport_schengen",
    documentRequirement: "Passaporte válido (mín. 3 meses após o retorno) e seguro viagem com cobertura mínima de EUR 30.000 (Espaço Schengen).",
    requiresSchengenInsurance: true,
    currencyCode: "ISK",
    currencyName: "Coroa Islandesa",
    timezoneFromBrasilia: "+3h em relação a Brasília",
  },

  // Europa — Fora de Schengen
  {
    code: "GB",
    name: "Reino Unido",
    aliases: ["UK", "Inglaterra", "Escocia", "Escócia", "United Kingdom", "England", "Great Britain"],
    voltage: "230V",
    plugTypes: ["G"],
    plugSummary: "G (3 pinos retangulares)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomada britânica tipo G de 3 pinos retangulares).",
    documentCategory: "passport_eta_or_visa",
    documentRequirement: "Passaporte válido e autorização eletrônica ETA (obrigatória para brasileiros antes do embarque).",
    requiresSchengenInsurance: false,
    currencyCode: "GBP",
    currencyName: "Libra Esterlina",
    timezoneFromBrasilia: "+3h a +4h em relação a Brasília",
  },
  {
    code: "IE",
    name: "Irlanda",
    aliases: ["Ireland"],
    voltage: "230V",
    plugTypes: ["G"],
    plugSummary: "G (3 pinos retangulares)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomada tipo G de 3 pinos retangulares).",
    documentCategory: "passport_visa_free",
    documentRequirement: "Passaporte válido, comprovante de hospedagem, passagem de retorno e seguro viagem.",
    requiresSchengenInsurance: false,
    currencyCode: "EUR",
    currencyName: "Euro",
    timezoneFromBrasilia: "+3h a +4h em relação a Brasília",
  },
  {
    code: "TR",
    name: "Turquia",
    aliases: ["Turkey", "Turkiye"],
    voltage: "230V",
    plugTypes: ["C", "F"],
    plugSummary: "C e F",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; para 3 pinos, leve adaptador.",
    documentCategory: "passport_visa_free",
    documentRequirement: "Passaporte válido (isenção de visto de turismo para brasileiros por até 90 dias).",
    requiresSchengenInsurance: false,
    currencyCode: "TRY",
    currencyName: "Lira Turca",
    timezoneFromBrasilia: "+6h em relação a Brasília",
  },

  // América do Norte, Central e Caribe
  {
    code: "US",
    name: "Estados Unidos",
    aliases: ["EUA", "USA", "United States", "United States of America"],
    voltage: "120V",
    plugTypes: ["A", "B"],
    plugSummary: "A e B (pinos chatos)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomadas de pinos chatos, padrão americano).",
    documentCategory: "passport_eta_or_visa",
    documentRequirement: "Passaporte válido e visto americano B1/B2 vigente.",
    requiresSchengenInsurance: false,
    currencyCode: "USD",
    currencyName: "Dólar Americano",
    timezoneFromBrasilia: "-1h a -5h em relação a Brasília (conforme o estado)",
  },
  {
    code: "CA",
    name: "Canadá",
    aliases: ["Canada"],
    voltage: "120V",
    plugTypes: ["A", "B"],
    plugSummary: "A e B (pinos chatos)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomadas de pinos chatos).",
    documentCategory: "passport_eta_or_visa",
    documentRequirement: "Passaporte válido e visto canadense ou eTA (para quem possui visto americano válido ou teve visto canadense nos últimos 10 anos).",
    requiresSchengenInsurance: false,
    currencyCode: "CAD",
    currencyName: "Dólar Canadense",
    timezoneFromBrasilia: "-1h a -5h em relação a Brasília (conforme a província)",
  },
  {
    code: "MX",
    name: "México",
    aliases: ["Mexico"],
    voltage: "127V",
    plugTypes: ["A", "B"],
    plugSummary: "A e B (pinos chatos)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomadas de pinos chatos).",
    documentCategory: "passport_eta_or_visa",
    documentRequirement: "Passaporte válido e visto mexicano (dispensado para portadores de visto válido dos EUA, Canadá, Japão, Reino Unido ou Espaço Schengen).",
    requiresSchengenInsurance: false,
    currencyCode: "MXN",
    currencyName: "Peso Mexicano",
    timezoneFromBrasilia: "-3h em relação a Brasília",
  },
  {
    code: "PA",
    name: "Panamá",
    aliases: ["Panama"],
    voltage: "120V",
    plugTypes: ["A", "B"],
    plugSummary: "A e B (pinos chatos)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomadas de pinos chatos).",
    documentCategory: "passport_visa_free",
    documentRequirement: "Passaporte válido (isenção de visto de turismo para brasileiros).",
    requiresSchengenInsurance: false,
    currencyCode: "USD",
    currencyName: "Dólar Americano / Balboa",
    timezoneFromBrasilia: "-2h em relação a Brasília",
  },
  {
    code: "DO",
    name: "República Dominicana",
    aliases: ["Dominican Republic", "Punta Cana"],
    voltage: "120V",
    plugTypes: ["A", "B"],
    plugSummary: "A e B (pinos chatos)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomadas de pinos chatos).",
    documentCategory: "passport_visa_free",
    documentRequirement: "Passaporte válido e preenchimento prévio do formulário eletrônico E-Ticket.",
    requiresSchengenInsurance: false,
    currencyCode: "DOP",
    currencyName: "Peso Dominicano",
    timezoneFromBrasilia: "-1h em relação a Brasília",
  },
  {
    code: "CR",
    name: "Costa Rica",
    aliases: [],
    voltage: "120V",
    plugTypes: ["A", "B"],
    plugSummary: "A e B (pinos chatos)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomadas de pinos chatos).",
    documentCategory: "passport_visa_free",
    documentRequirement: "Passaporte válido e certificado internacional de vacina contra febre amarela (CIVP).",
    requiresSchengenInsurance: false,
    currencyCode: "CRC",
    currencyName: "Colón Costarriquenho",
    timezoneFromBrasilia: "-3h em relação a Brasília",
  },
  {
    code: "AW",
    name: "Aruba",
    aliases: [],
    voltage: "127V",
    plugTypes: ["A", "B", "F"],
    plugSummary: "A, B e F",
    adapterRequired: true,
    adapterNote: "Leve adaptador para pinos chatos (A/B).",
    documentCategory: "passport_visa_free",
    documentRequirement: "Passaporte válido, cartão ED preenchido online e certificado de febre amarela (CIVP).",
    requiresSchengenInsurance: false,
    currencyCode: "AWG",
    currencyName: "Florim Arubano",
    timezoneFromBrasilia: "-1h em relação a Brasília",
  },
  {
    code: "CW",
    name: "Curaçao",
    aliases: ["Curacao"],
    voltage: "127V",
    plugTypes: ["A", "B"],
    plugSummary: "A e B (pinos chatos)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomadas de pinos chatos).",
    documentCategory: "passport_visa_free",
    documentRequirement: "Passaporte válido, Cartão de Imigração Digital e certificado de febre amarela (CIVP).",
    requiresSchengenInsurance: false,
    currencyCode: "XCG",
    currencyName: "Florim Caribenho",
    timezoneFromBrasilia: "-1h em relação a Brasília",
  },

  // Ásia, Oriente Médio, Oceania e África
  {
    code: "JP",
    name: "Japão",
    aliases: ["Japan", "Japao", "Nippon"],
    voltage: "100V",
    plugTypes: ["A", "B"],
    plugSummary: "A e B (pinos chatos)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomadas de pinos chatos). Confira se aparelhos aceitam 100V.",
    documentCategory: "passport_visa_free",
    documentRequirement: "Passaporte válido (isenção de visto de turismo para brasileiros por até 90 dias).",
    requiresSchengenInsurance: false,
    currencyCode: "JPY",
    currencyName: "Iene Japonês",
    timezoneFromBrasilia: "+12h em relação a Brasília",
  },
  {
    code: "KR",
    name: "Coreia do Sul",
    aliases: ["South Korea", "Korea"],
    voltage: "220V",
    plugTypes: ["C", "F"],
    plugSummary: "C e F",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; para 3 pinos, leve adaptador.",
    documentCategory: "passport_visa_free",
    documentRequirement: "Passaporte válido (verifique a exigência vigente do K-ETA antes do embarque).",
    requiresSchengenInsurance: false,
    currencyCode: "KRW",
    currencyName: "Won Sul-Coreano",
    timezoneFromBrasilia: "+12h em relação a Brasília",
  },
  {
    code: "AE",
    name: "Emirados Árabes Unidos",
    aliases: ["UAE", "Dubai", "United Arab Emirates"],
    voltage: "230V",
    plugTypes: ["G"],
    plugSummary: "G (3 pinos retangulares)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomada tipo G de 3 pinos retangulares).",
    documentCategory: "passport_visa_free",
    documentRequirement: "Passaporte válido com mín. 6 meses (isenção de visto de turismo para brasileiros por até 90 dias).",
    requiresSchengenInsurance: false,
    currencyCode: "AED",
    currencyName: "Dirham",
    timezoneFromBrasilia: "+7h em relação a Brasília",
  },
  {
    code: "TH",
    name: "Tailândia",
    aliases: ["Thailand", "Tailandia"],
    voltage: "230V",
    plugTypes: ["A", "B", "C", "O"],
    plugSummary: "A, B, C e O",
    adapterRequired: true,
    adapterNote: "Tomadas mistas; leve adaptador universal.",
    documentCategory: "passport_visa_free",
    documentRequirement: "Passaporte válido e certificado internacional de vacina contra febre amarela (CIVP).",
    requiresSchengenInsurance: false,
    currencyCode: "THB",
    currencyName: "Baht Tailandês",
    timezoneFromBrasilia: "+10h em relação a Brasília",
  },
  {
    code: "SG",
    name: "Singapura",
    aliases: ["Cingapura", "Singapore"],
    voltage: "230V",
    plugTypes: ["G"],
    plugSummary: "G (3 pinos retangulares)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomada tipo G).",
    documentCategory: "passport_visa_free",
    documentRequirement: "Passaporte válido, formulário SG Arrival Card e certificado de febre amarela (CIVP).",
    requiresSchengenInsurance: false,
    currencyCode: "SGD",
    currencyName: "Dólar de Singapura",
    timezoneFromBrasilia: "+11h em relação a Brasília",
  },
  {
    code: "AU",
    name: "Austrália",
    aliases: ["Australia"],
    voltage: "230V",
    plugTypes: ["I"],
    plugSummary: "I (pinos chatos inclinados)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomada tipo I).",
    documentCategory: "passport_eta_or_visa",
    documentRequirement: "Passaporte válido e visto eletrônico australiano prévio.",
    requiresSchengenInsurance: false,
    currencyCode: "AUD",
    currencyName: "Dólar Australiano",
    timezoneFromBrasilia: "+13h a +14h em relação a Brasília",
  },
  {
    code: "NZ",
    name: "Nova Zelândia",
    aliases: ["New Zealand"],
    voltage: "230V",
    plugTypes: ["I"],
    plugSummary: "I (pinos chatos inclinados)",
    adapterRequired: true,
    adapterNote: "Adaptador obrigatório (tomada tipo I).",
    documentCategory: "passport_eta_or_visa",
    documentRequirement: "Passaporte válido e autorização eletrônica NZeTA prévia.",
    requiresSchengenInsurance: false,
    currencyCode: "NZD",
    currencyName: "Dólar Neozelandês",
    timezoneFromBrasilia: "+15h a +16h em relação a Brasília",
  },
  {
    code: "ZA",
    name: "África do Sul",
    aliases: ["South Africa", "Africa do Sul"],
    voltage: "230V",
    plugTypes: ["D", "M", "N"],
    plugSummary: "M e N",
    adapterRequired: true,
    adapterNote: "Tomada N é compatível com o Brasil, mas muitos hotéis usam o padrão M (3 pinos grossos). Leve adaptador.",
    documentCategory: "passport_visa_free",
    documentRequirement: "Passaporte válido (mín. 2 páginas em branco) e certificado internacional de febre amarela (CIVP).",
    requiresSchengenInsurance: false,
    currencyCode: "ZAR",
    currencyName: "Rand Sul-Africano",
    timezoneFromBrasilia: "+5h em relação a Brasília",
  },
  {
    code: "MA",
    name: "Marrocos",
    aliases: ["Morocco", "Maroc"],
    voltage: "220V",
    plugTypes: ["C", "E"],
    plugSummary: "C e E",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; para 3 pinos, leve adaptador.",
    documentCategory: "passport_visa_free",
    documentRequirement: "Passaporte válido (isenção de visto de turismo para brasileiros por até 90 dias).",
    requiresSchengenInsurance: false,
    currencyCode: "MAD",
    currencyName: "Dirham Marroquino",
    timezoneFromBrasilia: "+3h a +4h em relação a Brasília",
  },
  {
    code: "EG",
    name: "Egito",
    aliases: ["Egypt"],
    voltage: "220V",
    plugTypes: ["C", "F"],
    plugSummary: "C e F",
    adapterRequired: true,
    adapterNote: "Plugue fino de 2 pinos encaixa; para 3 pinos, leve adaptador.",
    documentCategory: "passport_eta_or_visa",
    documentRequirement: "Passaporte válido, visto egípcio (e-Visa ou na chegada) e certificado de febre amarela (CIVP).",
    requiresSchengenInsurance: false,
    currencyCode: "EGP",
    currencyName: "Libra Egípcia",
    timezoneFromBrasilia: "+5h a +6h em relação a Brasília",
  },
];

function foldCountryKey(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Finds verified country essentials by ISO-2 code or country name (pt-BR / EN / alias).
 */
export function findCountryEssentials(
  codeOrName: string | null | undefined
): CountryEssentialInfo | null {
  const raw = (codeOrName ?? "").trim();
  if (!raw) return null;

  const upper = raw.toUpperCase();
  if (upper.length === 2) {
    const byCode = COUNTRY_ESSENTIALS_CATALOG.find((c) => c.code === upper);
    if (byCode) return byCode;
  }

  const folded = foldCountryKey(raw);
  if (!folded) return null;

  for (const country of COUNTRY_ESSENTIALS_CATALOG) {
    if (
      country.code.toLowerCase() === folded ||
      foldCountryKey(country.name) === folded ||
      country.aliases.some((alias) => foldCountryKey(alias) === folded)
    ) {
      return country;
    }
  }

  return null;
}

/**
 * Splits composite country strings like "Portugal · Espanha · França" or "Brasil / Uruguai"
 * and resolves every recognized country without duplicates.
 */
export function extractTripCountries(params: {
  country?: string | null;
  tripLegs?: ReadonlyArray<{
    country?: string | null;
    countryCode?: string | null;
  }> | null;
}): CountryEssentialInfo[] {
  const seen = new Set<string>();
  const resolved: CountryEssentialInfo[] = [];

  const pushMatch = (match: CountryEssentialInfo | null) => {
    if (!match || seen.has(match.code)) return;
    seen.add(match.code);
    resolved.push(match);
  };

  if (params.tripLegs && params.tripLegs.length > 0) {
    for (const leg of params.tripLegs) {
      const match =
        findCountryEssentials(leg.countryCode) ??
        findCountryEssentials(leg.country);
      pushMatch(match);
    }
  }

  const rawCountry = (params.country ?? "").trim();
  if (rawCountry) {
    const direct = findCountryEssentials(rawCountry);
    if (direct) {
      pushMatch(direct);
    } else {
      const tokens = rawCountry
        .split(/\s*(?:·|\/|,|&|\+|;|\||–|—)\s*|\s+(?:e|and)\s+/i)
        .map((t) => t.trim())
        .filter(Boolean);
      for (const token of tokens) {
        pushMatch(findCountryEssentials(token));
      }
    }
  }

  return resolved;
}

function uniqueStrings(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const clean = v.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

/**
 * Aggregates essentials across one or multiple countries (e.g., Eurotrip across PT, ES, FR, GB)
 * without duplicating plug types, currencies, or document rules.
 */
export function aggregateCountryEssentials(
  countries: readonly CountryEssentialInfo[]
): AggregatedCountryEssentials {
  const dedupedCountries: CountryEssentialInfo[] = [];
  const seenCodes = new Set<string>();
  for (const c of countries) {
    if (seenCodes.has(c.code)) continue;
    seenCodes.add(c.code);
    dedupedCountries.push(c);
  }

  const voltages = uniqueStrings(dedupedCountries.map((c) => c.voltage));
  const plugTypes = uniqueStrings(dedupedCountries.flatMap((c) => c.plugTypes));

  const currenciesMap = new Map<string, { code: string; name: string }>();
  for (const c of dedupedCountries) {
    if (!currenciesMap.has(c.currencyCode)) {
      currenciesMap.set(c.currencyCode, {
        code: c.currencyCode,
        name: c.currencyName,
      });
    }
  }
  const currencies = Array.from(currenciesMap.values());

  const requiresPassport = dedupedCountries.some(
    (c) =>
      c.documentCategory === "passport_schengen" ||
      c.documentCategory === "passport_eta_or_visa" ||
      c.documentCategory === "passport_visa_free"
  );
  const allowsMercosulRgOnly =
    dedupedCountries.length > 0 &&
    !requiresPassport &&
    dedupedCountries.every(
      (c) => c.documentCategory === "mercosul" || c.documentCategory === "domestic"
    ) &&
    dedupedCountries.some((c) => c.documentCategory === "mercosul");

  const requiresSchengenInsurance = dedupedCountries.some(
    (c) => c.requiresSchengenInsurance
  );
  const requiresVisaOrEta = dedupedCountries.some(
    (c) => c.documentCategory === "passport_eta_or_visa"
  );
  const needsAdapter = dedupedCountries.some((c) => c.adapterRequired);
  const hasBrazilianPlugOnly =
    dedupedCountries.length > 0 &&
    dedupedCountries.every((c) => c.code === "BR");

  let documentSummary = "";
  if (dedupedCountries.length === 1) {
    documentSummary = dedupedCountries[0].documentRequirement;
  } else if (dedupedCountries.length > 1) {
    const docNotes: string[] = [];
    const schengen = dedupedCountries.filter((c) => c.requiresSchengenInsurance);
    const visaEta = dedupedCountries.filter(
      (c) => c.documentCategory === "passport_eta_or_visa"
    );
    const mercosul = dedupedCountries.filter(
      (c) => c.documentCategory === "mercosul"
    );
    const visaFree = dedupedCountries.filter(
      (c) => c.documentCategory === "passport_visa_free"
    );

    if (schengen.length > 0) {
      docNotes.push(
        `Espaço Schengen (${schengen.map((c) => c.name).join(", ")}): passaporte válido e seguro viagem mínimo EUR 30.000.`
      );
    }
    for (const c of visaEta) {
      docNotes.push(`${c.name}: ${c.documentRequirement}`);
    }
    if (visaFree.length > 0) {
      docNotes.push(
        `${visaFree.map((c) => c.name).join(", ")}: passaporte válido.`
      );
    }
    if (mercosul.length > 0 && !requiresPassport) {
      docNotes.push(
        `${mercosul.map((c) => c.name).join(", ")}: RG físico (menos de 10 anos) ou passaporte válido. CNH não vale.`
      );
    }
    documentSummary = docNotes.join(" ");
  }

  let powerSummary = "";
  if (dedupedCountries.length === 1) {
    const c = dedupedCountries[0];
    powerSummary = `${c.voltage} · Tomadas ${c.plugSummary}. ${c.adapterNote}`;
  } else if (dedupedCountries.length > 1) {
    const nonBrPlugs = plugTypes.filter((p) => p !== "N");
    const plugList =
      nonBrPlugs.length > 0 ? nonBrPlugs.join(", ") : plugTypes.join(", ");
    powerSummary = `${voltages.join(" / ")} · Tomadas ${plugList}. ${
      needsAdapter
        ? "Leve adaptador universal compatível com todos os trechos."
        : "Compatível com o padrão brasileiro."
    }`;
  }

  const currencySummary = currencies
    .map((cur) => `${cur.name} (${cur.code})`)
    .join(" · ");

  const uniqueTimezones = uniqueStrings(
    dedupedCountries.map((c) =>
      dedupedCountries.length > 1
        ? `${c.name}: ${c.timezoneFromBrasilia}`
        : c.timezoneFromBrasilia
    )
  );
  const timezoneSummary = uniqueTimezones.join(" · ");

  return {
    countries: dedupedCountries,
    voltages,
    plugTypes,
    currencies,
    requiresPassport,
    allowsMercosulRgOnly,
    requiresSchengenInsurance,
    requiresVisaOrEta,
    needsAdapter,
    hasBrazilianPlugOnly,
    documentSummary,
    powerSummary,
    currencySummary,
    timezoneSummary,
  };
}
