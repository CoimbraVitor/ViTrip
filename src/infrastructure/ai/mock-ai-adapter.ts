import type { NextTripOption, NextTripPromptInput } from "@/domain/next-trip";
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
      lower.includes("opçõ") ||
      lower.includes("quote");

    return {
      title: isMultiHotelQuote
        ? "Roteiro Portugal (Cotação Agência)"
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
      notes: `Dados pré-preenchidos automaticamente a partir de "${fileName}" (modo simulado). Confira e ajuste antes de salvar.`,
      detectedDocType: isMultiHotelQuote ? "quote_pdf" : "itinerary_pdf",
      hotels: isMultiHotelQuote
        ? [
            {
              hotelName: "Hotel Avenida Palace",
              city: "Lisboa",
              address: "Rua 1º de Dezembro, 123, Lisboa",
              checkIn: "2026-09-12",
              checkOut: "2026-09-14",
              priceTotal: 680,
              currency: "EUR",
              mealPlan: "Café da manhã incluído",
              notes: "Localização central na Baixa, terreno plano e metrô na porta.",
            },
            {
              hotelName: "Tivoli Avenida Liberdade",
              city: "Lisboa",
              address: "Av. da Liberdade, 185, Lisboa",
              checkIn: "2026-09-12",
              checkOut: "2026-09-14",
              priceTotal: 840,
              currency: "EUR",
              mealPlan: "Café da manhã incluído",
              notes: "Opção alternativa em Lisboa com rooftop e quartos amplos.",
            },
            {
              hotelName: "Tivoli Palácio de Seteais",
              city: "Sintra",
              address: "Rua Barbosa du Bocage, 8, Sintra",
              checkIn: "2026-09-14",
              checkOut: "2026-09-16",
              priceTotal: 790,
              currency: "EUR",
              mealPlan: "Café da manhã incluído",
              notes: "Estadia na segunda cidade com vista panorâmica da serra.",
            },
          ]
        : [
            {
              hotelName: "Hotel Avenida Palace",
              city: "Lisboa",
              address: "Rua 1º de Dezembro, 123, Lisboa",
              checkIn: "2026-09-12",
              checkOut: "2026-09-16",
              priceTotal: 1180,
              currency: "EUR",
              mealPlan: "Café da manhã incluído",
              notes: "Check-in a partir das 15h00. Cancelamento gratuito até 48h antes.",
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
          baggageAllowance: "1 mala 23 kg despachada + 10 kg mão",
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
          baggageAllowance: "1 mala 23 kg despachada + 10 kg mão",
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
        `Há previsão de chuva moderada a forte (85% de probabilidade) para o Dia 2 entre ${context.startDate} e ${context.endDate}, prejudicando passeios em áreas abertas e mirantes.`,
      recommendation:
        "Troque o passeio ao ar livre do Dia 2 para o Dia 1 (sol) e reserve o Dia 2 para museus, mercados cobertos e cafés históricos.",
      sources: [
        {
          title:
            context.weatherForecast?.source === "open_meteo"
              ? "Open-Meteo (Previsão real)"
              : "Open-Meteo (modo simulado)",
          url: "https://open-meteo.com/",
        },
      ],
    });

    // 2. Segurança e áreas a evitar
    alerts.push({
      category: "event",
      severity: "warning",
      title: `Segurança e atenção a furtos em transporte turístico (${context.destination})`,
      description:
        "Linhas turísticas muito cheias, estações centrais e praças no fim da tarde concentram relatos de batedores de carteira e abordagens de falso guia ou menus sem preço.",
      recommendation:
        "Use mochila ou bolsa à frente do corpo em bondes e metrô, evite ruas desertas após as 22h e confira sempre o cardápio com preços antes de sentar.",
      sources: [{ title: "Guia de segurança local (modo simulado)", url: "" }],
    });

    // 3. Logística e pontos críticos
    alerts.push({
      category: "logistics",
      severity: "info",
      title: `Fechamento às segundas e reservas antecipadas em ${context.destination}`,
      description: `Vários museus e palácios em ${context.destination} fecham às segundas-feiras e exigem ingresso com hora marcada no período de ${context.startDate} a ${context.endDate}.`,
      recommendation:
        "Compre ingressos oficiais online com 7 dias de antecedência e evite agendar museus na segunda-feira.",
      sources: [{ title: "Revalidação logística (modo simulado)", url: "" }],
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
        title: `Ajuste de esforço físico para ${names}`,
        description: `Trechos com escadarias ou ladeiras em ${context.destination} exigem alternativa planejada para o grupo.`,
        recommendation:
          "Use elevadores públicos ou Uber nas subidas e faça pausas em cafés planos entre as paradas.",
        sources: [{ title: "Perfil de mobilidade (modo simulado)", url: "" }],
      });
    }

    if (context.agencyItineraryExcerpt) {
      alerts.push({
        category: "logistics",
        severity: "info",
        title: "Roteiro da agência considerado com prioridade",
        description:
          "O PDF da agência anexado foi cruzado com as datas para checar conflitos de horário e reservas.",
        recommendation:
          "Confirme os horários de embarque dos passeios da agência com 24h de antecedência.",
        sources: [{ title: "PDF da Agência (MOCK_AI)", url: "" }],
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
        title: `Centro Histórico, Bairros & Pôr do Sol em ${input.destination}`,
        summary:
          "Manhã pelas praças históricas, almoço de bairro, galeria cultural à tarde, mirante no pôr do sol e jantar tradicional.",
        attractions: [
          {
            orderIndex: 1,
            name: `Praça Central & Calçadão Histórico de ${input.destination}`,
            description:
              "Comece pelo coração arquitetônico da cidade em um percurso 100% plano cercado por fachadas históricas, galerias e cafés clássicos. Reserve cerca de 1h30 para caminhar sem pressa e observar os detalhes dos pórticos. Dica prática: chegue antes das 10h para fotografar a praça com luz suave e menos grupos turísticos.",
            bestTimeToVisit: "Manhã · 09h00 às 10h30 (luz suave e menos filas)",
            curiosities:
              "O traçado geométrico da praça foi redesenhado no século XVIII com pórticos planejados para proteger pedestres do sol e da chuva.",
            physicalEffortWarning: null,
            transportTip: primaryHotel
              ? `A pé · ~8 min saindo do ${primaryHotel.name}`
              : "A pé ou metrô até a estação central",
            latOffset: 0.0018,
            lngOffset: 0.0021,
            dining: [
              {
                name: "Confeitaria & Café Centenário",
                category: "must_try" as const,
                specialty: "Café da manhã artesanal, doces recém-assados e espresso",
                priceRange: "€",
                walkingMinutes: 3,
              },
            ],
          },
          {
            orderIndex: 2,
            name: `Catedral & Bairro Comercial Antigo de ${input.destination}`,
            description:
              "Explore a nave histórica da catedral e siga pelas ruas de pedestres com livrarias tradicionais, ateliês de cerâmica e vitrines centenárias. Reserve cerca de 1h45 para combinar a visita interna com o passeio pelas galerias vizinhas. Dica prática: visite o claustro interno no fim da manhã quando o silêncio contrasta com o movimento da rua.",
            bestTimeToVisit: "Manhã · 10h45 às 12h30",
            curiosities:
              "A nave principal preserva colunas medievais originais que resistiram a grandes reformas urbanas ao longo dos séculos.",
            physicalEffortWarning: null,
            transportTip: "A pé · ~7 min em trecho plano pelo calçadão",
            latOffset: 0.0031,
            lngOffset: 0.0034,
            dining: [
              {
                name: "Taberna da Esquina Local",
                category: "cost_benefit" as const,
                specialty: "Almoço com prato do dia caseiro e ingredientes frescos da região",
                priceRange: "€€",
                walkingMinutes: 4,
              },
            ],
          },
          {
            orderIndex: 3,
            name: `Centro Cultural & Jardim Botânico Urbano`,
            description:
              "Ótima parada para o começo da tarde unindo salas de exposição temporária, pátio sombreado e bancos tranquilos para recuperar o fôlego após o almoço. Separe cerca de 1h30 para percorrer o acervo principal e o jardim interno. Dica prática: a entrada do pátio costuma ser gratuita e oferece banheiros e água filtrada.",
            bestTimeToVisit: "Tarde · 14h15 às 15h45",
            curiosities:
              "O casarão funcionou como escola de artes no século XIX e mantém claraboias originais que iluminam as salas sem luz artificial.",
            physicalEffortWarning: null,
            transportTip: "A pé · ~9 min ou Uber/Táxi (~5 min)",
            latOffset: 0.0041,
            lngOffset: 0.0042,
            dining: [],
          },
          {
            orderIndex: 4,
            name: `Mirante & Bairro Alto de ${input.destination}`,
            description:
              "Ponto panorâmico perfeito para acompanhar a mudança de luz sobre os telhados históricos e o horizonte da cidade no fim da tarde. Reserve cerca de 1h15 para curtir a vista, caminhar pelas ruelas fotogênicas e fazer uma pausa no quiosque. Dica prática: chegue 40 minutos antes do pôr do sol para garantir lugar na mureta.",
            bestTimeToVisit: "Tarde · 16h15 às 17h45 (pôr do sol)",
            curiosities:
              "As fachadas revestidas de pedra e azulejos originais ajudavam a isolar a umidade e refletir a luz natural para dentro das vielas.",
            physicalEffortWarning: hasLowEffort
              ? "Trecho final em subida íngreme: prefira chegar de Uber ou elevador público."
              : null,
            transportTip: hasLowEffort
              ? "Uber/Táxi · ~8 min evitando a ladeira"
              : "A pé · ~12 min (subida moderada) ou elevador público",
            latOffset: 0.0049,
            lngOffset: 0.0052,
            dining: [
              {
                name: "Quiosque do Mirante (Parada Rápida)",
                category: "fast_food" as const,
                specialty: "Sanduíches artesanais, café e bebidas frescas no pôr do sol",
                priceRange: "€",
                walkingMinutes: 2,
              },
            ],
          },
          {
            orderIndex: 5,
            name: `Passeio Noturno & Largo Cultural de ${input.destination}`,
            description:
              "Encerre o dia em uma praça arborizada e bem iluminada cercada por teatros, música ao vivo discreta e cozinhas autorais frequentadas por moradores. Reserve cerca de 2h incluindo o jantar sem pressa. Dica prática: reserve mesa no bistrô com um dia de antecedência nos fins de semana.",
            bestTimeToVisit: "Noite · 19h30 às 21h30",
            curiosities:
              "O largo reúne teatros e casas de música frequentados por moradores desde o início do século XX.",
            physicalEffortWarning: null,
            transportTip: "A pé · ~10 min em descida suave ou Uber (~6 min)",
            latOffset: 0.0038,
            lngOffset: 0.0014,
            dining: [
              {
                name: "Bistrô do Largo Histórico",
                category: "must_try" as const,
                specialty: "Jantar autoral com peixes grelhados e vinhos locais",
                priceRange: "€€€",
                walkingMinutes: 4,
              },
            ],
          },
        ],
      },
      {
        title: `Museus, Mercado Gastronômico & Orla em ${input.destination}`,
        summary:
          "Dia equilibrado unindo acervo cultural pela manhã, almoço no mercado coberto, caminhada plana na orla e jantar acolhedor.",
        attractions: [
          {
            orderIndex: 1,
            name: `Museu Nacional de Arte de ${input.destination}`,
            description:
              "Acervo permanente muito bem curado em edifício totalmente acessível com elevadores, audioguia em português e jardim interno tranquilo. Reserve cerca de 2h para ver as alas clássicas e contemporâneas sem fadiga. Dica prática: compre o ingresso online na véspera para entrar direto pela fila expressa.",
            bestTimeToVisit: "Manhã · 09h30 às 11h30 (horário com menor fila)",
            curiosities:
              "O prédio abrigou um antigo palácio antes de virar museu e mantém um jardim botânico silencioso nos fundos.",
            physicalEffortWarning: null,
            transportTip: primaryHotel
              ? `Uber/Táxi · ~10 min a partir do ${primaryHotel.name}`
              : "Metrô ou Uber · ~10 min do centro",
            latOffset: -0.0024,
            lngOffset: -0.0036,
            dining: [],
          },
          {
            orderIndex: 2,
            name: `Mercado Municipal Coberto de ${input.destination}`,
            description:
              "Bancas tradicionais de produtores locais, queijos artesanais, padarias e balcões de cozinha regional perfeitos para almoçar bem pagando preço justo. Separe cerca de 1h30 para circular pelas alas históricas antes de escolher onde sentar. Dica prática: evite chegar exatamente às 13h — ir às 12h garante os melhores lugares no balcão.",
            bestTimeToVisit: "Tarde · 12h00 às 13h45 (almoço e degustação)",
            curiosities:
              "A estrutura metálica com claraboia de vidro do século XIX foi projetada para manter ventilação natural o ano inteiro.",
            physicalEffortWarning: null,
            transportTip: "A pé · ~8 min em calçada plana",
            latOffset: -0.0036,
            lngOffset: -0.0021,
            dining: [
              {
                name: "Balcão do Mercado Central",
                category: "cost_benefit" as const,
                specialty: "Almoço com frutos do mar frescos e petiscos típicos sem armadilha turística",
                priceRange: "€€",
                walkingMinutes: 1,
              },
              {
                name: "Torrefação & Café do Pátio",
                category: "fast_food" as const,
                specialty: "Café especial coado na hora e bolos caseiros",
                priceRange: "€",
                walkingMinutes: 3,
              },
            ],
          },
          {
            orderIndex: 3,
            name: `Livraria Histórica & Calçadão da Orla`,
            description:
              "Caminhada plana pelo calçadão em terra firme combinando uma livraria centenária, bancos voltados para a água e pequenos cafés de bairro. Reserve cerca de 1h45 para passear com calma e aproveitar a brisa do fim de tarde. Dica prática: o melhor trecho para caminhar fica entre o píer principal e os jardins da orla.",
            bestTimeToVisit: "Tarde · 14h45 às 16h30",
            curiosities:
              "Fundada há mais de dois séculos, a livraria ainda preserva estantes entalhadas à mão e já foi ponto de encontro de escritores clássicos.",
            physicalEffortWarning: null,
            transportTip: "A pé · ~11 min em direção à orla",
            latOffset: -0.0051,
            lngOffset: 0.0014,
            dining: [],
          },
          {
            orderIndex: 4,
            name: `Parque das Palmeiras & Galeria Contemporânea`,
            description:
              "Área verde arborizada com esculturas ao ar livre e uma galeria independente de fotografia urbana de entrada rápida. Reserve cerca de 1h15 para desacelerar antes da noite. Dica prática: ótimo ponto para uma foto de fim de tarde com luz dourada atravessando as árvores.",
            bestTimeToVisit: "Tarde · 16h45 às 18h00",
            curiosities:
              "Os jardins foram desenhados no início do século XX usando espécies trazidas de diferentes expedições botânicas.",
            physicalEffortWarning: null,
            transportTip: "A pé · ~9 min pelo calçadão arborizado",
            latOffset: -0.0046,
            lngOffset: 0.0025,
            dining: [],
          },
          {
            orderIndex: 5,
            name: `Bairro Boêmio & Praça das Lanternas`,
            description:
              "Região plana com arquitetura iluminada, galerias independentes e restaurantes familiares que servem cozinha autoral sem formalidade excessiva. Reserve cerca de 2h para caminhar pelas ruas iluminadas e jantar com tranquilidade. Dica prática: prefira mesas internas se ventar à noite.",
            bestTimeToVisit: "Noite · 19h30 às 21h30",
            curiosities:
              "Antigas oficinas de artesãos foram restauradas mantendo fachadas originais e hoje abrigam cozinhas autorais.",
            physicalEffortWarning: null,
            transportTip: "Uber/Táxi · ~8 min ou caminhada plana de 14 min",
            latOffset: -0.0042,
            lngOffset: 0.0032,
            dining: [
              {
                name: "Casa de Massas & Caldos da Vila",
                category: "must_try" as const,
                specialty: "Jantar de cozinha local contemporânea com menu sazonal",
                priceRange: "€€",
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
          address: `Região Central, ${input.destination}`,
          diningOptions: a.dining.map((d, dIdx) => ({
            ...d,
            latitude: Number(
              (baseLat + a.latOffset + jitter + 0.0007 * (dIdx + 1)).toFixed(5)
            ),
            longitude: Number(
              (baseLng + a.lngOffset - jitter + 0.0005 * (dIdx + 1)).toFixed(5)
            ),
            address: `Próximo a ${a.name}`,
          })),
        })),
      };
    });

    const hotelContext =
      input.selectedHotels && input.selectedHotels.length > 1
        ? `com deslocamentos adaptados aos ${input.selectedHotels.length} hotéis selecionados por cidade`
        : primaryHotel
          ? `com deslocamentos otimizados a partir do ${primaryHotel.name}`
          : `organizado por regiões centrais de ${input.destination} sem depender de hospedagem fixa`;

    return {
      summary: {
        aboutDestination: `${input.destination}${input.country ? `, em ${input.country},` : ""} combina arquitetura histórica preservada, bairros caminháveis e uma cena gastronômica vibrante onde cafés tradicionais convivem com mercados locais autênticos.`,
        whatYouWillDo: `Em ${days.length} dia(s) (${hotelContext}), você percorre o centro histórico, museus e mirantes divididos em manhã, tarde e noite — sempre com paradas próximas para almoço, café e jantar fora do circuito turístico genérico.`,
        whyDoIt: `A sequência evita deslocamentos em zigue-zague, encaixa cada parada na melhor luz e horário de menor fila e garante equilíbrio entre cultura, descanso e gastronomia local memorável.`,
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
      return "Não encontrei essa informação nos documentos anexados.";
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
    const hasLowEffort = input.travelers.some(
      (t) => t.mobilityLevel === "low_effort"
    );
    const hasPsych = input.travelers.some((t) =>
      /psico|hist|literat|cultur/i.test(t.professionInterests)
    );
    const budgetTag =
      input.constraints.budget === "low"
        ? "Econômico"
        : input.constraints.budget === "moderate"
          ? "Moderado"
          : "Conforto";
    const transitNote = input.constraints.noCar
      ? "100% viável a pé e por transporte público eficiente (sem carro)."
      : "Fácil acesso com opções de transporte público ou bate-voltas de carro.";

    if (input.constraints.budget === "low") {
      return [
        {
          destination: "Valência",
          country: "Espanha",
          bestDates: input.constraints.preferredSeason || "Maio, Junho ou Outubro (clima ameno e fora do pico)",
          estimatedBudget: `${budgetTag} • ~EUR 75–100/dia por pessoa`,
          justification: `Cidade totalmente plana, gastronômica e muito mais acessível que Madri/Barcelona para ${input.constraints.durationDays} dias. ${transitNote}`,
          personaHighlights: hasPsych
            ? "Museu de Belas Artes, centro histórico tranquilo, mercados locais fotogênicos e cafés tradicionais."
            : "Mercado Central, Jardim do Turia, paella autêntica e arquitetura fotogênica na Cidade das Artes.",
          mobilityFit: hasLowEffort
            ? "Excelente: topografia praticamente 100% plana, calçadas largas e ônibus/metrô com piso baixo."
            : "Terreno plano e excelente para explorar a pé sem desgaste.",
        },
        {
          destination: "Montevidéu & Colônia do Sacramento",
          country: "Uruguai",
          bestDates: input.constraints.preferredSeason || "Março–Abril ou Outubro–Novembro",
          estimatedBudget: `${budgetTag} • ~R$ 450–650/dia por pessoa`,
          justification: `Voo curto a partir do Brasil, ritmo calmo e rambla plana à beira do Rio da Prata ideal para ${input.constraints.durationDays} dias. ${transitNote}`,
          personaHighlights:
            "Livrarias históricas, cafés clássicos na Ciudad Vieja, fotografia ao pôr do sol na Rambla e gastronomia uruguaia.",
          mobilityFit:
            "Rambla e centro histórico planos; em Colônia, priorize o trecho central de calçamento leve ou carrinho elétrico.",
        },
        {
          destination: "Bolonha",
          country: "Itália",
          bestDates: input.constraints.preferredSeason || "Abril–Maio ou Setembro–Outubro",
          estimatedBudget: `${budgetTag} • ~EUR 85–115/dia por pessoa`,
          justification: `Capital gastronômica da Itália com 62 km de pórticos cobertos (proteção contra sol e chuva) e trem rápido para Florença/Parma. ${transitNote}`,
          personaHighlights:
            "Universidade mais antiga da Europa (1088), teatros anatômicos históricos e trattorias autênticas sem armadilhas turísticas.",
          mobilityFit:
            "Centro histórico plano e quase inteiramente coberto por pórticos sombreados, ideal para caminhar sem esforço.",
        },
      ];
    }

    return [
      {
        destination: "Viena",
        country: "Áustria",
        bestDates: input.constraints.preferredSeason || "Maio–Junho ou Setembro (temperatura agradável)",
        estimatedBudget: `${budgetTag} • ~EUR 120–160/dia por pessoa`,
        justification: `Excelente combinação de cultura, cafés centenários e transporte público impecável para ${input.constraints.durationDays} dias. ${transitNote}`,
        personaHighlights: hasPsych
          ? "Imperdível para Psicologia: Museu Sigmund Freud (Berggasse 19), cafés literários históricos e concertos clássicos."
          : "Palácio Schönbrunn, arquitetura fotogênica na Ringstraße e cafés históricos vienenses.",
        mobilityFit: hasLowEffort
          ? "Ótima acessibilidade: bondes modernos de piso baixo, metrô com elevadores e centro majoritariamente plano."
          : "Rede integrada de bondes e metrô facilitando todos os deslocamentos.",
      },
      {
        destination: "Sevilha",
        country: "Espanha",
        bestDates: input.constraints.preferredSeason || "Março–Abril ou Outubro–Novembro (evite julho/agosto)",
        estimatedBudget: `${budgetTag} • ~EUR 95–130/dia por pessoa`,
        justification: `Centro histórico plano, luz dourada incrível para fotografia e cultura de tapas de alto custo-benefício em ${input.constraints.durationDays} dias. ${transitNote}`,
        personaHighlights:
          "Plaza de España, Real Alcázar, bairro de Triana e culinária andaluza autêntica com peixes e frutos do mar.",
        mobilityFit:
          "Uma das cidades históricas mais planas da Europa; praticamente sem escadarias nos trajetos principais.",
      },
      {
        destination: "Buenos Aires",
        country: "Argentina",
        bestDates: input.constraints.preferredSeason || "Março–Maio ou Setembro–Novembro",
        estimatedBudget: `${budgetTag} • ~R$ 550–800/dia por pessoa`,
        justification: `Capital cultural vibrante, cafés notáveis e gastronomia de alto nível com voo curto para ${input.constraints.durationDays} dias. ${transitNote}`,
        personaHighlights: hasPsych
          ? "Polo mundial de psicanálise e livrarias (El Ateneo Grand Splendid), Recoleta, San Telmo e cafés históricos."
          : "Palermo, Recoleta, fotografia urbana em La Boca e ótimos restaurantes de custo-benefício.",
        mobilityFit:
          "Bairros centrais 100% planos com táxis/Uber acessíveis e metrô cobrindo os principais eixos.",
      },
    ];
  }
}
