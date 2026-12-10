import type { NextTripOption, NextTripPromptInput } from "@/domain/next-trip";
import { buildMockNextTripSuggestions } from "./mock-next-trip-catalog";
import {
  createDeterministicEmbedding,
  type AiProviderPort,
  type AuditAlertDraft,
  type AuditContextInput,
  type ExtractedTripPdfData,
  type GenerateItineraryInput,
  type GeneratedItineraryBundle,
  type MatchedChunk,
} from "@/domain/ai";

/**
 * Deterministic zero-token AI adapter used when MOCK_AI=true (dev, tests, QA).
 */
export class MockAiAdapter implements AiProviderPort {
  readonly isMock = true;

  async extractTextViaOcrFallback(
    _pdfBuffer: Uint8Array,
    fileName: string
  ): Promise<string> {
    return `Documento OCR simulado (${fileName}): franquia de bagagem 1 mala despachada de 23 kg + 1 bagagem de mao de 10 kg. Seguro viagem com cobertura medica de 60.000 EUR. Check-in a partir das 15h00.`;
  }

  async extractTripDetailsFromPdfText(
    text: string,
    fileName: string
  ): Promise<ExtractedTripPdfData> {
    const lower = `${fileName} ${text}`.toLowerCase();
    const isMultiHotelQuote =
      lower.includes("cotac") ||
      lower.includes("opco") ||
      lower.includes("opÃ§Ãµ") ||
      lower.includes("quote");

    return {
      title: isMultiHotelQuote
        ? "Roteiro Portugal (CotaÃ§Ã£o AgÃªncia)"
        : "Lisboa & Sintra 2026",
      destination: "Lisboa",
      country: "Portugal",
      startDate: "2026-09-12",
      endDate: "2026-09-16",
      insuranceProvider: "Assist Card Europa",
      insurancePolicyNumber: "AC-60000-EUR",
      insurancePhone: "+55 11 4003-0000",
      agencyName: "Horizonte Turismo",
      agencyContact: "Marina Costa",
      agencyPhone: "+55 11 98888-0000",
      notes: `Dados prÃ©-preenchidos automaticamente a partir de "${fileName}" (modo simulado). Confira e ajuste antes de salvar.`,
      detectedDocType: isMultiHotelQuote ? "quote_pdf" : "itinerary_pdf",
      hotels: isMultiHotelQuote
        ? [
            {
              hotelName: "Hotel Avenida Palace",
              city: "Lisboa",
              address: "Rua 1Âº de Dezembro, 123, Lisboa",
              checkIn: "2026-09-12",
              checkOut: "2026-09-14",
              priceTotal: 680,
              currency: "EUR",
              mealPlan: "CafÃ© da manhÃ£ incluÃ­do",
              notes: "LocalizaÃ§Ã£o central na Baixa, terreno plano e metrÃ´ na porta.",
            },
            {
              hotelName: "Tivoli Avenida Liberdade",
              city: "Lisboa",
              address: "Av. da Liberdade, 185, Lisboa",
              checkIn: "2026-09-12",
              checkOut: "2026-09-14",
              priceTotal: 840,
              currency: "EUR",
              mealPlan: "CafÃ© da manhÃ£ incluÃ­do",
              notes: "OpÃ§Ã£o alternativa em Lisboa com rooftop e quartos amplos.",
            },
            {
              hotelName: "Tivoli PalÃ¡cio de Seteais",
              city: "Sintra",
              address: "Rua Barbosa du Bocage, 8, Sintra",
              checkIn: "2026-09-14",
              checkOut: "2026-09-16",
              priceTotal: 790,
              currency: "EUR",
              mealPlan: "CafÃ© da manhÃ£ incluÃ­do",
              notes: "Estadia na segunda cidade com vista panorÃ¢mica da serra.",
            },
          ]
        : [
            {
              hotelName: "Hotel Avenida Palace",
              city: "Lisboa",
              address: "Rua 1Âº de Dezembro, 123, Lisboa",
              checkIn: "2026-09-12",
              checkOut: "2026-09-16",
              priceTotal: 1180,
              currency: "EUR",
              mealPlan: "CafÃ© da manhÃ£ incluÃ­do",
              notes: "Check-in a partir das 15h00. Cancelamento gratuito atÃ© 48h antes.",
            },
          ],
      flights: [
        {
          direction: "outbound",
          airline: "TAP Air Portugal",
          flightNumber: "TP 082",
          departureAirport: "GRU",
          arrivalAirport: "LIS",
          departureAt: "11/09 16:40",
          arrivalAt: "12/09 06:25",
          baggageAllowance: "1 mala 23 kg despachada + 10 kg mÃ£o",
          bookingReference: "LIS26X",
        },
        {
          direction: "return",
          airline: "TAP Air Portugal",
          flightNumber: "TP 089",
          departureAirport: "LIS",
          arrivalAirport: "GRU",
          departureAt: "16/09 23:30",
          arrivalAt: "17/09 05:45",
          baggageAllowance: "1 mala 23 kg despachada + 10 kg mÃ£o",
          bookingReference: "LIS26X",
        },
      ],
    };
  }

  async embedText(text: string): Promise<number[]> {
    return createDeterministicEmbedding(text);
  }

  async auditItinerary(context: AuditContextInput): Promise<AuditAlertDraft[]> {
    const alerts: AuditAlertDraft[] = [];

    // 1. Clima (real forecast or simulated rain alert with concrete day-swap recommendation)
    alerts.push({
      category: "seasonal",
      severity: "warning",
      title: `Chuva forte prevista no Dia 2 em ${context.destination}`,
      description:
        context.weatherForecast?.summaryText ??
        `HÃ¡ previsÃ£o de chuva moderada a forte (85% de probabilidade) para o Dia 2 entre ${context.startDate} e ${context.endDate}, prejudicando passeios em Ã¡reas abertas e mirantes.`,
      recommendation:
        "Troque o passeio ao ar livre do Dia 2 para o Dia 1 (sol) e reserve o Dia 2 para museus, mercados cobertos e cafÃ©s histÃ³ricos.",
      sources: [
        {
          title:
            context.weatherForecast?.source === "open_meteo"
              ? "Open-Meteo (PrevisÃ£o real)"
              : "Open-Meteo (modo simulado)",
          url: "https://open-meteo.com/",
        },
      ],
    });

    // 2. SeguranÃ§a e Ã¡reas a evitar
    alerts.push({
      category: "event",
      severity: "warning",
      title: `SeguranÃ§a e atenÃ§Ã£o a furtos em transporte turÃ­stico (${context.destination})`,
      description:
        "Linhas turÃ­sticas muito cheias, estaÃ§Ãµes centrais e praÃ§as no fim da tarde concentram relatos de batedores de carteira e abordagens de falso guia ou menus sem preÃ§o.",
      recommendation:
        "Use mochila ou bolsa Ã  frente do corpo em bondes e metrÃ´, evite ruas desertas apÃ³s as 22h e confira sempre o cardÃ¡pio com preÃ§os antes de sentar.",
      sources: [{ title: "Guia de seguranÃ§a local (modo simulado)", url: "" }],
    });

    // 3. LogÃ­stica e pontos crÃ­ticos
    alerts.push({
      category: "logistics",
      severity: "info",
      title: `Fechamento Ã s segundas e reservas antecipadas em ${context.destination}`,
      description: `VÃ¡rios museus e palÃ¡cios em ${context.destination} fecham Ã s segundas-feiras e exigem ingresso com hora marcada no perÃ­odo de ${context.startDate} a ${context.endDate}.`,
      recommendation:
        "Compre ingressos oficiais online com 7 dias de antecedÃªncia e evite agendar museus na segunda-feira.",
      sources: [{ title: "RevalidaÃ§Ã£o logÃ­stica (modo simulado)", url: "" }],
    });

    const lowEffortTravelers = context.travelers.filter(
      (t) => t.mobilityLevel === "low_effort"
    );
    if (lowEffortTravelers.length > 0) {
      const names = lowEffortTravelers
        .map((t) => `${t.name} (${t.age} anos)`)
        .join(", ");
      alerts.push({
        category: "mobility",
        severity: "warning",
        title: `Ajuste de esforÃ§o fÃ­sico para ${names}`,
        description: `Trechos com escadarias ou ladeiras em ${context.destination} exigem alternativa planejada para o grupo.`,
        recommendation:
          "Use elevadores pÃºblicos ou Uber nas subidas e faÃ§a pausas em cafÃ©s planos entre as paradas.",
        sources: [{ title: "Perfil de mobilidade (modo simulado)", url: "" }],
      });
    }

    if (context.agencyItineraryExcerpt) {
      alerts.push({
        category: "logistics",
        severity: "info",
        title: "Roteiro da agÃªncia considerado com prioridade",
        description:
          "O PDF da agÃªncia anexado foi cruzado com as datas para checar conflitos de horÃ¡rio e reservas.",
        recommendation:
          "Confirme os horÃ¡rios de embarque dos passeios da agÃªncia com 24h de antecedÃªncia.",
        sources: [{ title: "PDF da AgÃªncia (MOCK_AI)", url: "" }],
      });
    }

    return alerts;
  }

  async generateItinerary(
    input: GenerateItineraryInput
  ): Promise<GeneratedItineraryBundle> {
    const primaryHotel =
      input.selectedHotels?.[0] ?? input.selectedHotel ?? null;
    const baseLat = primaryHotel?.latitude ?? 38.7117;
    const baseLng = primaryHotel?.longitude ?? -9.1369;
    const hasLowEffort = input.travelers.some(
      (t) => t.mobilityLevel === "low_effort"
    );

    const templates = [
      {
        title: `Centro HistÃ³rico, Bairros & PÃ´r do Sol em ${input.destination}`,
        summary:
          "ManhÃ£ pelas praÃ§as histÃ³ricas, almoÃ§o de bairro, galeria cultural Ã  tarde, mirante no pÃ´r do sol e jantar tradicional.",
        attractions: [
          {
            orderIndex: 1,
            name: `PraÃ§a Central & CalÃ§adÃ£o HistÃ³rico de ${input.destination}`,
            description:
              "Comece pelo coraÃ§Ã£o arquitetÃ´nico da cidade em um percurso 100% plano cercado por fachadas histÃ³ricas, galerias e cafÃ©s clÃ¡ssicos. Reserve cerca de 1h30 para caminhar sem pressa e observar os detalhes dos pÃ³rticos. Dica prÃ¡tica: chegue antes das 10h para fotografar a praÃ§a com luz suave e menos grupos turÃ­sticos.",
            bestTimeToVisit: "ManhÃ£ Â· 09h00 Ã s 10h30 (luz suave e menos filas)",
            curiosities:
              "O traÃ§ado geomÃ©trico da praÃ§a foi redesenhado no sÃ©culo XVIII com pÃ³rticos planejados para proteger pedestres do sol e da chuva.",
            physicalEffortWarning: null,
            transportTip: primaryHotel
              ? `A pÃ© Â· ~8 min saindo do ${primaryHotel.name}`
              : "A pÃ© ou metrÃ´ atÃ© a estaÃ§Ã£o central",
            latOffset: 0.0018,
            lngOffset: 0.0021,
            dining: [
              {
                name: "Confeitaria & CafÃ© CentenÃ¡rio",
                category: "must_try" as const,
                specialty: "CafÃ© da manhÃ£ artesanal, doces recÃ©m-assados e espresso",
                priceRange: "â‚¬",
                walkingMinutes: 3,
              },
            ],
          },
          {
            orderIndex: 2,
            name: `Catedral & Bairro Comercial Antigo de ${input.destination}`,
            description:
              "Explore a nave histÃ³rica da catedral e siga pelas ruas de pedestres com livrarias tradicionais, ateliÃªs de cerÃ¢mica e vitrines centenÃ¡rias. Reserve cerca de 1h45 para combinar a visita interna com o passeio pelas galerias vizinhas. Dica prÃ¡tica: visite o claustro interno no fim da manhÃ£ quando o silÃªncio contrasta com o movimento da rua.",
            bestTimeToVisit: "ManhÃ£ Â· 10h45 Ã s 12h30",
            curiosities:
              "A nave principal preserva colunas medievais originais que resistiram a grandes reformas urbanas ao longo dos sÃ©culos.",
            physicalEffortWarning: null,
            transportTip: "A pÃ© Â· ~7 min em trecho plano pelo calÃ§adÃ£o",
            latOffset: 0.0031,
            lngOffset: 0.0034,
            dining: [
              {
                name: "Taberna da Esquina Local",
                category: "cost_benefit" as const,
                specialty: "AlmoÃ§o com prato do dia caseiro e ingredientes frescos da regiÃ£o",
                priceRange: "â‚¬â‚¬",
                walkingMinutes: 4,
              },
            ],
          },
          {
            orderIndex: 3,
            name: `Centro Cultural & Jardim BotÃ¢nico Urbano`,
            description:
              "Ã“tima parada para o comeÃ§o da tarde unindo salas de exposiÃ§Ã£o temporÃ¡ria, pÃ¡tio sombreado e bancos tranquilos para recuperar o fÃ´lego apÃ³s o almoÃ§o. Separe cerca de 1h30 para percorrer o acervo principal e o jardim interno. Dica prÃ¡tica: a entrada do pÃ¡tio costuma ser gratuita e oferece banheiros e Ã¡gua filtrada.",
            bestTimeToVisit: "Tarde Â· 14h15 Ã s 15h45",
            curiosities:
              "O casarÃ£o funcionou como escola de artes no sÃ©culo XIX e mantÃ©m claraboias originais que iluminam as salas sem luz artificial.",
            physicalEffortWarning: null,
            transportTip: "A pÃ© Â· ~9 min ou Uber/TÃ¡xi (~5 min)",
            latOffset: 0.0041,
            lngOffset: 0.0042,
            dining: [],
          },
          {
            orderIndex: 4,
            name: `Mirante & Bairro Alto de ${input.destination}`,
            description:
              "Ponto panorÃ¢mico perfeito para acompanhar a mudanÃ§a de luz sobre os telhados histÃ³ricos e o horizonte da cidade no fim da tarde. Reserve cerca de 1h15 para curtir a vista, caminhar pelas ruelas fotogÃªnicas e fazer uma pausa no quiosque. Dica prÃ¡tica: chegue 40 minutos antes do pÃ´r do sol para garantir lugar na mureta.",
            bestTimeToVisit: "Tarde Â· 16h15 Ã s 17h45 (pÃ´r do sol)",
            curiosities:
              "As fachadas revestidas de pedra e azulejos originais ajudavam a isolar a umidade e refletir a luz natural para dentro das vielas.",
            physicalEffortWarning: hasLowEffort
              ? "Trecho final em subida Ã­ngreme: prefira chegar de Uber ou elevador pÃºblico."
              : null,
            transportTip: hasLowEffort
              ? "Uber/TÃ¡xi Â· ~8 min evitando a ladeira"
              : "A pÃ© Â· ~12 min (subida moderada) ou elevador pÃºblico",
            latOffset: 0.0049,
            lngOffset: 0.0052,
            dining: [
              {
                name: "Quiosque do Mirante (Parada RÃ¡pida)",
                category: "fast_food" as const,
                specialty: "SanduÃ­ches artesanais, cafÃ© e bebidas frescas no pÃ´r do sol",
                priceRange: "â‚¬",
                walkingMinutes: 2,
              },
            ],
          },
          {
            orderIndex: 5,
            name: `Passeio Noturno & Largo Cultural de ${input.destination}`,
            description:
              "Encerre o dia em uma praÃ§a arborizada e bem iluminada cercada por teatros, mÃºsica ao vivo discreta e cozinhas autorais frequentadas por moradores. Reserve cerca de 2h incluindo o jantar sem pressa. Dica prÃ¡tica: reserve mesa no bistrÃ´ com um dia de antecedÃªncia nos fins de semana.",
            bestTimeToVisit: "Noite Â· 19h30 Ã s 21h30",
            curiosities:
              "O largo reÃºne teatros e casas de mÃºsica frequentados por moradores desde o inÃ­cio do sÃ©culo XX.",
            physicalEffortWarning: null,
            transportTip: "A pÃ© Â· ~10 min em descida suave ou Uber (~6 min)",
            latOffset: 0.0038,
            lngOffset: 0.0014,
            dining: [
              {
                name: "BistrÃ´ do Largo HistÃ³rico",
                category: "must_try" as const,
                specialty: "Jantar autoral com peixes grelhados e vinhos locais",
                priceRange: "â‚¬â‚¬â‚¬",
                walkingMinutes: 4,
              },
            ],
          },
        ],
      },
      {
        title: `Museus, Mercado GastronÃ´mico & Orla em ${input.destination}`,
        summary:
          "Dia equilibrado unindo acervo cultural pela manhÃ£, almoÃ§o no mercado coberto, caminhada plana na orla e jantar acolhedor.",
        attractions: [
          {
            orderIndex: 1,
            name: `Museu Nacional de Arte de ${input.destination}`,
            description:
              "Acervo permanente muito bem curado em edifÃ­cio totalmente acessÃ­vel com elevadores, audioguia em portuguÃªs e jardim interno tranquilo. Reserve cerca de 2h para ver as alas clÃ¡ssicas e contemporÃ¢neas sem fadiga. Dica prÃ¡tica: compre o ingresso online na vÃ©spera para entrar direto pela fila expressa.",
            bestTimeToVisit: "ManhÃ£ Â· 09h30 Ã s 11h30 (horÃ¡rio com menor fila)",
            curiosities:
              "O prÃ©dio abrigou um antigo palÃ¡cio antes de virar museu e mantÃ©m um jardim botÃ¢nico silencioso nos fundos.",
            physicalEffortWarning: null,
            transportTip: primaryHotel
              ? `Uber/TÃ¡xi Â· ~10 min a partir do ${primaryHotel.name}`
              : "MetrÃ´ ou Uber Â· ~10 min do centro",
            latOffset: -0.0024,
            lngOffset: -0.0036,
            dining: [],
          },
          {
            orderIndex: 2,
            name: `Mercado Municipal Coberto de ${input.destination}`,
            description:
              "Bancas tradicionais de produtores locais, queijos artesanais, padarias e balcÃµes de cozinha regional perfeitos para almoÃ§ar bem pagando preÃ§o justo. Separe cerca de 1h30 para circular pelas alas histÃ³ricas antes de escolher onde sentar. Dica prÃ¡tica: evite chegar exatamente Ã s 13h â€” ir Ã s 12h garante os melhores lugares no balcÃ£o.",
            bestTimeToVisit: "Tarde Â· 12h00 Ã s 13h45 (almoÃ§o e degustaÃ§Ã£o)",
            curiosities:
              "A estrutura metÃ¡lica com claraboia de vidro do sÃ©culo XIX foi projetada para manter ventilaÃ§Ã£o natural o ano inteiro.",
            physicalEffortWarning: null,
            transportTip: "A pÃ© Â· ~8 min em calÃ§ada plana",
            latOffset: -0.0036,
            lngOffset: -0.0021,
            dining: [
              {
                name: "BalcÃ£o do Mercado Central",
                category: "cost_benefit" as const,
                specialty: "AlmoÃ§o com frutos do mar frescos e petiscos tÃ­picos sem armadilha turÃ­stica",
                priceRange: "â‚¬â‚¬",
                walkingMinutes: 1,
              },
              {
                name: "TorrefaÃ§Ã£o & CafÃ© do PÃ¡tio",
                category: "fast_food" as const,
                specialty: "CafÃ© especial coado na hora e bolos caseiros",
                priceRange: "â‚¬",
                walkingMinutes: 3,
              },
            ],
          },
          {
            orderIndex: 3,
            name: `Livraria HistÃ³rica & CalÃ§adÃ£o da Orla`,
            description:
              "Caminhada plana pelo calÃ§adÃ£o em terra firme combinando uma livraria centenÃ¡ria, bancos voltados para a Ã¡gua e pequenos cafÃ©s de bairro. Reserve cerca de 1h45 para passear com calma e aproveitar a brisa do fim de tarde. Dica prÃ¡tica: o melhor trecho para caminhar fica entre o pÃ­er principal e os jardins da orla.",
            bestTimeToVisit: "Tarde Â· 14h45 Ã s 16h30",
            curiosities:
              "Fundada hÃ¡ mais de dois sÃ©culos, a livraria ainda preserva estantes entalhadas Ã  mÃ£o e jÃ¡ foi ponto de encontro de escritores clÃ¡ssicos.",
            physicalEffortWarning: null,
            transportTip: "A pÃ© Â· ~11 min em direÃ§Ã£o Ã  orla",
            latOffset: -0.0051,
            lngOffset: 0.0014,
            dining: [],
          },
          {
            orderIndex: 4,
            name: `Parque das Palmeiras & Galeria ContemporÃ¢nea`,
            description:
              "Ãrea verde arborizada com esculturas ao ar livre e uma galeria independente de fotografia urbana de entrada rÃ¡pida. Reserve cerca de 1h15 para desacelerar antes da noite. Dica prÃ¡tica: Ã³timo ponto para uma foto de fim de tarde com luz dourada atravessando as Ã¡rvores.",
            bestTimeToVisit: "Tarde Â· 16h45 Ã s 18h00",
            curiosities:
              "Os jardins foram desenhados no inÃ­cio do sÃ©culo XX usando espÃ©cies trazidas de diferentes expediÃ§Ãµes botÃ¢nicas.",
            physicalEffortWarning: null,
            transportTip: "A pÃ© Â· ~9 min pelo calÃ§adÃ£o arborizado",
            latOffset: -0.0046,
            lngOffset: 0.0025,
            dining: [],
          },
          {
            orderIndex: 5,
            name: `Bairro BoÃªmio & PraÃ§a das Lanternas`,
            description:
              "RegiÃ£o plana com arquitetura iluminada, galerias independentes e restaurantes familiares que servem cozinha autoral sem formalidade excessiva. Reserve cerca de 2h para caminhar pelas ruas iluminadas e jantar com tranquilidade. Dica prÃ¡tica: prefira mesas internas se ventar Ã  noite.",
            bestTimeToVisit: "Noite Â· 19h30 Ã s 21h30",
            curiosities:
              "Antigas oficinas de artesÃ£os foram restauradas mantendo fachadas originais e hoje abrigam cozinhas autorais.",
            physicalEffortWarning: null,
            transportTip: "Uber/TÃ¡xi Â· ~8 min ou caminhada plana de 14 min",
            latOffset: -0.0042,
            lngOffset: 0.0032,
            dining: [
              {
                name: "Casa de Massas & Caldos da Vila",
                category: "must_try" as const,
                specialty: "Jantar de cozinha local contemporÃ¢nea com menu sazonal",
                priceRange: "â‚¬â‚¬",
                walkingMinutes: 3,
              },
            ],
          },
        ],
      },
    ];

    const days = input.targetDayNumbers.map((dayNumber, idx) => {
      const tpl = templates[idx % templates.length];
      const jitter = Math.floor(idx / templates.length) * 0.0018;
      return {
        dayNumber,
        date: null,
        title: tpl.title,
        summary: tpl.summary,
        attractions: tpl.attractions.map((a) => ({
          orderIndex: a.orderIndex,
          name: a.name,
          description: a.description,
          bestTimeToVisit: a.bestTimeToVisit,
          curiosities: a.curiosities,
          physicalEffortWarning: a.physicalEffortWarning,
          transportTip: a.transportTip,
          latitude: Number((baseLat + a.latOffset + jitter).toFixed(5)),
          longitude: Number((baseLng + a.lngOffset - jitter).toFixed(5)),
          address: `RegiÃ£o Central, ${input.destination}`,
          diningOptions: a.dining.map((d, dIdx) => ({
            ...d,
            latitude: Number(
              (baseLat + a.latOffset + jitter + 0.0007 * (dIdx + 1)).toFixed(5)
            ),
            longitude: Number(
              (baseLng + a.lngOffset - jitter + 0.0005 * (dIdx + 1)).toFixed(5)
            ),
            address: `PrÃ³ximo a ${a.name}`,
          })),
        })),
      };
    });

    const hotelContext =
      input.selectedHotels && input.selectedHotels.length > 1
        ? `com deslocamentos adaptados aos ${input.selectedHotels.length} hotÃ©is selecionados por cidade`
        : primaryHotel
          ? `com deslocamentos otimizados a partir do ${primaryHotel.name}`
          : `organizado por regiÃµes centrais de ${input.destination} sem depender de hospedagem fixa`;

    return {
      summary: {
        aboutDestination: `${input.destination}${input.country ? `, em ${input.country},` : ""} combina arquitetura histÃ³rica preservada, bairros caminhÃ¡veis e uma cena gastronÃ´mica vibrante onde cafÃ©s tradicionais convivem com mercados locais autÃªnticos.`,
        whatYouWillDo: `Em ${days.length} dia(s) (${hotelContext}), vocÃª percorre o centro histÃ³rico, museus e mirantes divididos em manhÃ£, tarde e noite â€” sempre com paradas prÃ³ximas para almoÃ§o, cafÃ© e jantar fora do circuito turÃ­stico genÃ©rico.`,
        whyDoIt: `A sequÃªncia evita deslocamentos em zigue-zague, encaixa cada parada na melhor luz e horÃ¡rio de menor fila e garante equilÃ­brio entre cultura, descanso e gastronomia local memorÃ¡vel.`,
      },
      days,
    };
  }

  async answerRagQuestion(
    question: string,
    chunks: MatchedChunk[]
  ): Promise<string> {
    const top = chunks[0];
    if (!top) {
      return "NÃ£o encontrei essa informaÃ§Ã£o nos documentos anexados.";
    }

    const qTokens = question
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .split(/\W+/)
      .filter((w) => w.length >= 4);

    const bestChunk =
      chunks.find((c) => {
        const norm = c.content
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
        return qTokens.some((tok) => norm.includes(tok));
      }) ?? top;

    return `De acordo com o documento "${bestChunk.fileName}": ${bestChunk.content} (Resposta gerada em modo MOCK_AI=true, 0 tokens).`;
  }

  async suggestNextTrips(
    input: NextTripPromptInput
  ): Promise<NextTripOption[]> {
    return buildMockNextTripSuggestions(input);
  }
}
