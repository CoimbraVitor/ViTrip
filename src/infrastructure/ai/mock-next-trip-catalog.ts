import {
  evaluateNextTripOptionVocation,
  type NextTripConstraints,
  type NextTripOption,
  type NextTripPromptInput,
} from "@/domain/next-trip";

const MOCK_DESTINATION_MEDIA: Record<
  string,
  {
    imageUrl?: string;
    imageAttribution?: string;
    sources: Array<{ title: string; url: string }>;
  }
> = {
  "Tiradentes & São João del-Rei": {
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/Tiradentes_-_Minas_Gerais_-_Brasil._%2815463465202%29.jpg/960px-Tiradentes_-_Minas_Gerais_-_Brasil._%2815463465202%29.jpg",
    imageAttribution: "Wikimedia Commons · Tiradentes (Minas Gerais)",
    sources: [
      { title: "Wikivoyage · Tiradentes", url: "https://pt.wikivoyage.org/wiki/Tiradentes" },
    ],
  },
  "Visconde de Mauá & Penedo": {
    sources: [
      { title: "Wikivoyage · Visconde de Mauá", url: "https://pt.wikivoyage.org/wiki/Visconde_de_Mau%C3%A1" },
    ],
  },
  "Paraty & Cunha": {
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/c/c5/Museu_de_Arte_Sacra_de_Paraty_01.jpg",
    imageAttribution: "Wikimedia Commons · Paraty",
    sources: [
      { title: "Wikivoyage · Paraty", url: "https://pt.wikivoyage.org/wiki/Paraty" },
    ],
  },
  Curitiba: {
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Tangu%C3%A1_Curitiba.jpg/960px-Tangu%C3%A1_Curitiba.jpg",
    imageAttribution: "Wikimedia Commons · Curitiba",
    sources: [
      { title: "Wikivoyage · Curitiba", url: "https://pt.wikivoyage.org/wiki/Curitiba" },
    ],
  },
  "Ouro Preto & Inhotim (via BH)": {
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Ouro_Preto%2C_Brazil%2C_2011_%28cropped%29.jpg/960px-Ouro_Preto%2C_Brazil%2C_2011_%28cropped%29.jpg",
    imageAttribution: "Wikimedia Commons · Ouro Preto",
    sources: [
      { title: "Wikivoyage · Ouro Preto", url: "https://pt.wikivoyage.org/wiki/Ouro_Preto" },
    ],
  },
  "Montevidéu & Colônia do Sacramento": {
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/PALACIO_LEGISLATIVO_01.JPG/960px-PALACIO_LEGISLATIVO_01.JPG",
    imageAttribution: "Wikimedia Commons · Montevidéu",
    sources: [
      { title: "Wikivoyage · Montevidéu", url: "https://pt.wikivoyage.org/wiki/Montevid%C3%A9u" },
    ],
  },
  "Gramado & Vale dos Vinhedos (Serra Gaúcha)": {
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4c/Panorama_of_Centro_de_Gramado_at_night_%2824884860720%29.jpg/960px-Panorama_of_Centro_de_Gramado_at_night_%2824884860720%29.jpg",
    imageAttribution: "Wikimedia Commons · Gramado",
    sources: [
      { title: "Wikivoyage · Gramado", url: "https://pt.wikivoyage.org/wiki/Gramado" },
    ],
  },
  "Foz do Iguaçu (Lado Brasileiro + Argentino)": {
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Aerial_Foz_de_Igua%C3%A7u_26_Nov_2005.jpg/960px-Aerial_Foz_de_Igua%C3%A7u_26_Nov_2005.jpg",
    imageAttribution: "Wikimedia Commons · Cataratas do Iguaçu",
    sources: [
      { title: "Wikivoyage · Foz do Iguaçu", url: "https://pt.wikivoyage.org/wiki/Foz_do_Igua%C3%A7u" },
    ],
  },
  "Buenos Aires": {
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1e/Puerto_Madero%2C_Buenos_Aires_%2840689219792%29_%28cropped%29.jpg/960px-Puerto_Madero%2C_Buenos_Aires_%2840689219792%29_%28cropped%29.jpg",
    imageAttribution: "Wikimedia Commons · Buenos Aires",
    sources: [
      { title: "Wikivoyage · Buenos Aires", url: "https://pt.wikivoyage.org/wiki/Buenos_Aires" },
    ],
  },
  "Santiago & Vale de Casablanca": {
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/Palacio_de_La_Moneda_-_miguelreflex.jpg/960px-Palacio_de_La_Moneda_-_miguelreflex.jpg",
    imageAttribution: "Wikimedia Commons · Santiago (Chile)",
    sources: [
      { title: "Wikivoyage · Santiago", url: "https://pt.wikivoyage.org/wiki/Santiago_(Chile)" },
    ],
  },
  "Mendoza (Rota dos Vinhos & Andes)": {
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/a/a2/Mendoza_Ciudad.jpg",
    imageAttribution: "Wikimedia Commons · Mendoza",
    sources: [
      { title: "Wikivoyage · Mendoza", url: "https://pt.wikivoyage.org/wiki/Mendoza" },
    ],
  },
  "Lisboa & Porto": {
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/41/Lisbon_%2836831596786%29_%28cropped%29.jpg/960px-Lisbon_%2836831596786%29_%28cropped%29.jpg",
    imageAttribution: "Wikimedia Commons · Lisboa",
    sources: [
      { title: "Wikivoyage · Lisboa", url: "https://pt.wikivoyage.org/wiki/Lisboa" },
      { title: "Wikivoyage · Porto", url: "https://pt.wikivoyage.org/wiki/Porto" },
    ],
  },
};

export function buildMockNextTripSuggestions(
  input: NextTripPromptInput
): NextTripOption[] {
  const originCity = input.constraints.originCity;
  const excludeSet = new Set(
    (input.excludeDestinations ?? []).map((s) => s.trim().toLowerCase())
  );

  const decorate = (opt: NextTripOption): NextTripOption => {
    const media = MOCK_DESTINATION_MEDIA[opt.destination];
    if (!media) return opt;
    return {
      ...opt,
      imageUrl: media.imageUrl ?? null,
      imageAttribution: media.imageAttribution ?? null,
      sources: media.sources,
    };
  };

  const primary = buildBaseMockNextTripSuggestions(input)
    .map(decorate)
    .filter((opt) => {
      if (excludeSet.has(opt.destination.trim().toLowerCase())) return false;
      return evaluateNextTripOptionVocation(opt, { originCity }).valid;
    });

  if (primary.length >= 3) {
    return primary.slice(0, 3);
  }

  // Fallback across other tiers if exclusion or origin filter trimmed < 3 options
  const fallbackBudgets: Array<NextTripConstraints["budget"]> = [
    "low",
    "moderate",
    "flexible",
  ];
  const merged = [...primary];
  for (const budget of fallbackBudgets) {
    if (merged.length >= 3) break;
    const pool = buildBaseMockNextTripSuggestions({
      ...input,
      constraints: { ...input.constraints, budget },
    }).map(decorate);
    for (const candidate of pool) {
      if (merged.length >= 3) break;
      if (
        merged.some(
          (m) => m.destination.toLowerCase() === candidate.destination.toLowerCase()
        )
      ) {
        continue;
      }
      if (evaluateNextTripOptionVocation(candidate, { originCity }).valid) {
        merged.push(candidate);
      }
    }
  }

  return merged.slice(0, 3);
}

export function getVerifiedFallbackNextTripOptions(
  constraints: NextTripConstraints,
  excludeDestinations: string[] = []
): NextTripOption[] {
  return buildMockNextTripSuggestions({
    travelers: [],
    constraints,
    excludeDestinations,
  });
}

function buildBaseMockNextTripSuggestions(
  input: NextTripPromptInput
): NextTripOption[] {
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
    const days = input.constraints.durationDays;
    const origin = input.constraints.originCity?.trim() || "sua cidade";
    const transitNote = input.constraints.noCar
      ? "100% viável a pé e por transporte público/Uber (sem carro)."
      : "Roteiro pensado para aproveitar a liberdade de estar de carro.";

    if (input.constraints.budget === "low") {
      if (!input.constraints.noCar) {
        return [
          {
            destination: "Tiradentes & São João del-Rei",
            country: "Brasil",
            bestDates:
              input.constraints.preferredSeason ||
              "Abril–Junho ou Agosto–Outubro (clima seco e noites frescas)",
            estimatedBudget: `${budgetTag} · ~R$ 1.350–1.950/pessoa (${days} dias)`,
            howToGetThere: `De carro saindo de ${origin} pela BR-040 / BR-265 (~2h45, estrada asfaltada e sinalizada).`,
            transportEstimate:
              "Combustível + pedágios ~R$ 180–260 ida e volta (total do carro)",
            budgetBreakdown: {
              transport: "R$ 90–130/pessoa (dividindo carro)",
              lodging: `R$ ${Math.max(1, days - 1) * 240}–${Math.max(1, days - 1) * 340} (pousada histórica)`,
              foodAndActivities: `R$ ${days * 130}–${days * 190} (almoços mineiros e passeios)`,
              totalPerPerson: `~R$ 1.350–1.950/pessoa (${days} dias)`,
            },
            concreteActivities: [
              {
                name: "Igreja Matriz de Santo Antônio",
                description:
                  "Obra-prima do barroco mineiro com fachada atribuída a Aleijadinho e vista panorâmica do adro ao entardecer.",
                estimatedCost: "~R$ 15/pessoa",
                mapsQuery: "Igreja Matriz de Santo Antônio, Tiradentes, MG",
              },
              {
                name: "Passeio de Maria Fumaça (Tiradentes → São João del-Rei)",
                description:
                  "Trajeto histórico de 12 km em locomotiva a vapor do século XIX margeando a Serra de São José.",
                estimatedCost: "~R$ 86/pessoa (ida)",
                mapsQuery: "Estação Ferroviária de Tiradentes, MG",
              },
              {
                name: "Largo das Forras & Chafariz de São José",
                description:
                  "Coração plano do centro histórico cercado por casarões coloniais, ateliês e cafés artesanais.",
                estimatedCost: "Gratuito",
                mapsQuery: "Largo das Forras, Tiradentes, MG",
              },
              {
                name: "Bichinho (Vila de Prados) — Ateliês e Cachaçaria",
                description:
                  "A 7 km de carro por estrada curta, reúne artesanato autoral, Museu do Automóvel e cozinha caipira no fogão a lenha.",
                estimatedCost: "Gratuito (almoço ~R$ 75/pessoa)",
                mapsQuery: "Vila de Bichinho, Prados, MG",
              },
            ],
            justification: `Destino mineiro charmoso, fácil de chegar de carro e com ótimo custo-benefício para ${days} dias. ${transitNote}`,
            personaHighlights: hasPsych
              ? "Patrimônio barroco fotogênico, museus tranquilos, ateliês locais e gastronomia mineira autêntica."
              : "Arquitetura colonial preservada, gastronomia regional e passeios curtos sem correria.",
            mobilityFit: hasLowEffort
              ? "Centro histórico pequeno com acesso de carro até a base; prefira calçados firmes nas ruas de pé-de-moleque."
              : "Fácil circulação entre Tiradentes, Bichinho e São João del-Rei de carro.",
          },
          {
            destination: "Visconde de Mauá & Penedo",
            country: "Brasil",
            bestDates:
              input.constraints.preferredSeason ||
              "Abril–Setembro (clima de serra firme e céu limpo)",
            estimatedBudget: `${budgetTag} · ~R$ 1.400–2.050/pessoa (${days} dias)`,
            howToGetThere: `De carro saindo de ${origin} via BR-040 / Dutra e subida para Maringá (~3h–3h30).`,
            transportEstimate:
              "Combustível + pedágios ~R$ 220–300 ida e volta (total do carro)",
            budgetBreakdown: {
              transport: "R$ 110–150/pessoa (dividindo carro)",
              lodging: `R$ ${Math.max(1, days - 1) * 250}–${Math.max(1, days - 1) * 360} (chalé na serra)`,
              foodAndActivities: `R$ ${days * 140}–${days * 200} (trutas, cafés e parques)`,
              totalPerPerson: `~R$ 1.400–2.050/pessoa (${days} dias)`,
            },
            concreteActivities: [
              {
                name: "Vila de Maringá (lado MG e RJ)",
                description:
                  "Ruas arborizadas com bistrôs de truta da serra, cafés coloniais e pontezinha sobre o Rio Preto.",
                estimatedCost: "Gratuito (refeição ~R$ 85/pessoa)",
                mapsQuery: "Vila de Maringá, Visconde de Mauá, RJ",
              },
              {
                name: "Cachoeira do Escorrega",
                description:
                  "Cartão-postal de águas cristalinas em Maromba com acesso quase direto pelo estacionamento.",
                estimatedCost: "Gratuito (estacionamento ~R$ 20)",
                mapsQuery: "Cachoeira do Escorrega, Maromba, Itatiaia, RJ",
              },
              {
                name: "Vale do Alcantilado",
                description:
                  "Sequência de mirantes e quedas d'água bem estruturadas com trilhas sinalizadas de diferentes níveis.",
                estimatedCost: "~R$ 35/pessoa",
                mapsQuery: "Cachoeiras do Alcantilado, Visconde de Mauá, MG",
              },
              {
                name: "Pequena Finlândia (Penedo)",
                description:
                  "Bate-volta fácil de carro na volta com chocolaterias artesanais, casas em estilo nórdico e museu finlandês.",
                estimatedCost: "Gratuito",
                mapsQuery: "Pequena Finlândia, Penedo, Itatiaia, RJ",
              },
            ],
            justification: `Combina natureza da Mantiqueira, ótima mesa e chalés econômicos com total autonomia de carro em ${days} dias. ${transitNote}`,
            personaHighlights:
              "Paisagens de serra fotogênicas, ritmo silencioso, culinária de montanha e vilarejos acolhedores.",
            mobilityFit:
              "Com carro chega-se próximo às vilas e mirantes; escolha apenas as paradas de acesso curto se houver restrição de trilhas.",
          },
          {
            destination: "Paraty & Cunha",
            country: "Brasil",
            bestDates:
              input.constraints.preferredSeason ||
              "Maio–Setembro (menos chuvas e mar calmo)",
            estimatedBudget: `${budgetTag} · ~R$ 1.500–2.200/pessoa (${days} dias)`,
            howToGetThere: `De carro saindo de ${origin} via Dutra + Estrada Paraty–Cunha (~4h15, descida cênica pela serra).`,
            transportEstimate:
              "Combustível + pedágios ~R$ 260–340 ida e volta (total do carro)",
            budgetBreakdown: {
              transport: "R$ 130–170/pessoa (dividindo carro)",
              lodging: `R$ ${Math.max(1, days - 1) * 260}–${Math.max(1, days - 1) * 380} (pousada próxima ao centro)`,
              foodAndActivities: `R$ ${days * 145}–${days * 210} (escuna, cafés e jantares)`,
              totalPerPerson: `~R$ 1.500–2.200/pessoa (${days} dias)`,
            },
            concreteActivities: [
              {
                name: "Centro Histórico de Paraty & Igreja de Santa Rita",
                description:
                  "Caminhada tranquila pelo conjunto colonial preservado, livrarias independentes e cais histórico.",
                estimatedCost: "Gratuito",
                mapsQuery: "Igreja de Santa Rita, Paraty, RJ",
              },
              {
                name: "Passeio de Barco pela Baía de Paraty",
                description:
                  "Roteiro clássico por ilhas de águas calmas e transparentes como Ilha Comprida e Lagoa Azul.",
                estimatedCost: "~R$ 95–130/pessoa",
                mapsQuery: "Cais de Turismo de Paraty, RJ",
              },
              {
                name: "Lavandário de Cunha (Estrada Paraty–Cunha)",
                description:
                  "Campos de lavanda no alto da serra com mirante de pôr do sol e café artesanal — parada imperdível de carro.",
                estimatedCost: "~R$ 25/pessoa",
                mapsQuery: "O Lavandário, Cunha, SP",
              },
              {
                name: "Alambique Engenho D'Ouro",
                description:
                  "Visita guiada à produção tradicional de cachaça artesanal com degustação e restaurante regional.",
                estimatedCost: "~R$ 30/pessoa",
                mapsQuery: "Alambique Engenho D'Ouro, Paraty, RJ",
              },
            ],
            justification: `Une serra (Cunha) e mar histórico (Paraty) em uma única viagem econômica de carro para ${days} dias. ${transitNote}`,
            personaHighlights:
              "Polo literário e fotográfico, ateliês de cerâmica em Cunha e passeios tranquilos de barco.",
            mobilityFit:
              "Centro histórico plano (calçamento irregular — use tênis confortável); praias e Cunha facilmente acessíveis de carro.",
          },
        ];
      }

      return [
        {
          destination: "Curitiba",
          country: "Brasil",
          bestDates:
            input.constraints.preferredSeason ||
            "Março–Maio ou Setembro–Novembro (clima ameno e parques floridos)",
          estimatedBudget: `${budgetTag} · ~R$ 1.800–2.600/pessoa (${days} dias)`,
          howToGetThere: `Conexão/ônibus de ${origin} até GIG ou CNF + voo direto para Curitiba (CWB, ~1h25).`,
          transportEstimate:
            "Passagem aérea ida e volta ~R$ 520–850/pessoa (comprando com antecedência)",
          budgetBreakdown: {
            transport: "R$ 550–850/pessoa (voo + transfers)",
            lodging: `R$ ${Math.max(1, days - 1) * 230}–${Math.max(1, days - 1) * 320} (hotel 3★ no Centro/Batel)`,
            foodAndActivities: `R$ ${days * 130}–${days * 185} (parques gratuitos + restaurantes)`,
            totalPerPerson: `~R$ 1.800–2.600/pessoa (${days} dias)`,
          },
          concreteActivities: [
            {
              name: "Jardim Botânico de Curitiba",
              description:
                "Estufa icônica de vidro, jardim geométrico e trilhas 100% planas ideais para fotos pela manhã.",
              estimatedCost: "Gratuito",
              mapsQuery: "Jardim Botânico de Curitiba, PR",
            },
            {
              name: "Museu Oscar Niemeyer (Museu do Olho)",
              description:
                "Um dos maiores acervos de arte moderna e design da América Latina em arquitetura emblemática.",
              estimatedCost: "~R$ 36/pessoa (quarta gratuita)",
              mapsQuery: "Museu Oscar Niemeyer, Curitiba, PR",
            },
            {
              name: "Parque Tanguá & Ópera de Arame",
              description:
                "Antiga pedreira transformada em parque panorâmico espetacular ao pôr do sol, ligado pela Linha Turismo.",
              estimatedCost: "Parque gratuito · Ópera ~R$ 15",
              mapsQuery: "Parque Tanguá, Curitiba, PR",
            },
            {
              name: "Mercado Municipal de Curitiba & Largo da Ordem",
              description:
                "Cafés especiais, produtos paranaenses e feirinha tradicional de domingo no centro histórico.",
              estimatedCost: "Gratuito (refeição ~R$ 65/pessoa)",
              mapsQuery: "Mercado Municipal de Curitiba, PR",
            },
          ],
          justification: `Capital referência em mobilidade urbana, parques gratuitos e ótimo custo-benefício sem carro para ${days} dias. ${transitNote}`,
          personaHighlights: hasPsych
            ? "Museus de ponta, cafés tranquilos no Batel, arquitetura de Niemeyer e parques arborizados."
            : "Parques fotogênicos, gastronomia italiana em Santa Felicidade e transporte público impecável.",
          mobilityFit: hasLowEffort
            ? "Excelente: cidade plana, ônibus biarticulados acessíveis, Linha Turismo hop-on/hop-off e Uber barato."
            : "Deslocamento muito simples entre parques e bairros sem precisar alugar carro.",
        },
        {
          destination: "Ouro Preto & Inhotim (via BH)",
          country: "Brasil",
          bestDates:
            input.constraints.preferredSeason ||
            "Abril–Setembro (estação seca em Minas Gerais)",
          estimatedBudget: `${budgetTag} · ~R$ 1.450–2.100/pessoa (${days} dias)`,
          howToGetThere: `Ônibus direto de ${origin} até Belo Horizonte (~4h) + ônibus/transfer para Ouro Preto (1h40) e Inhotim (1h15).`,
          transportEstimate:
            "Ônibus rodoviário + transfers locais ~R$ 260–390/pessoa (ida e volta)",
          budgetBreakdown: {
            transport: "R$ 260–390/pessoa (ônibus + transfers)",
            lodging: `R$ ${Math.max(1, days - 1) * 230}–${Math.max(1, days - 1) * 330} (pousada/hotel central)`,
            foodAndActivities: `R$ ${days * 140}–${days * 195} (ingressos + culinária mineira)`,
            totalPerPerson: `~R$ 1.450–2.100/pessoa (${days} dias)`,
          },
          concreteActivities: [
            {
              name: "Instituto Inhotim (Brumadinho)",
              description:
                "Maior museu de arte contemporânea a céu aberto do mundo integrado a um jardim botânico monumental.",
              estimatedCost: "~R$ 60/pessoa (quarta gratuita)",
              mapsQuery: "Instituto Inhotim, Brumadinho, MG",
            },
            {
              name: "Praça Tiradentes & Museu da Inconfidência",
              description:
                "Ponto central de Ouro Preto reunindo história mineira, obras de Aleijadinho e arquitetura setecentista.",
              estimatedCost: "~R$ 20/pessoa",
              mapsQuery: "Museu da Inconfidência, Ouro Preto, MG",
            },
            {
              name: "Igreja de São Francisco de Assis",
              description:
                "Consagrada como obra-prima de Aleijadinho e Mestre Ataíde, com feirinha de pedra-sabão em frente.",
              estimatedCost: "~R$ 15/pessoa",
              mapsQuery: "Igreja de São Francisco de Assis, Ouro Preto, MG",
            },
            {
              name: "Mercado Central de Belo Horizonte",
              description:
                "Parada gastronômica imperdível na base em BH com queijos artesanais, cafés e pratos típicos.",
              estimatedCost: "Gratuito (consumo ~R$ 55/pessoa)",
              mapsQuery: "Mercado Central de Belo Horizonte, MG",
            },
          ],
          justification: `Roteiro cultural de classe mundial sem gastar com passagem aérea, combinando BH, Inhotim e Ouro Preto em ${days} dias. ${transitNote}`,
          personaHighlights:
            "Arte contemporânea, patrimônio UNESCO, fotografia arquitetônica e gastronomia mineira raiz.",
          mobilityFit:
            "Inhotim conta com carrinhos elétricos internos (excelente para poupar esforço); em Ouro Preto use táxi/Uber nas ladeiras mais íngremes.",
        },
        {
          destination: "Montevidéu & Colônia do Sacramento",
          country: "Uruguai",
          bestDates:
            input.constraints.preferredSeason ||
            "Março–Abril ou Outubro–Novembro",
          estimatedBudget: `${budgetTag} · ~R$ 2.900–3.900/pessoa (${days} dias)`,
          howToGetThere: `Deslocamento de ${origin} até GIG + voo direto para Montevidéu (MVD, ~3h) + ônibus expresso para Colônia (2h30).`,
          transportEstimate:
            "Passagem aérea ida e volta ~R$ 1.250–1.750/pessoa + ônibus Colônia ~R$ 110",
          budgetBreakdown: {
            transport: "R$ 1.350–1.850/pessoa (voo + ônibus)",
            lodging: `R$ ${Math.max(1, days - 1) * 280}–${Math.max(1, days - 1) * 400} (hotel em Punta Carretas/Pocitos)`,
            foodAndActivities: `R$ ${days * 180}–${days * 250} (parrillas, mercados e cafés)`,
            totalPerPerson: `~R$ 2.900–3.900/pessoa (${days} dias)`,
          },
          concreteActivities: [
            {
              name: "Rambla de Montevidéu (Pocitos → Punta Carretas)",
              description:
                "Calçadão 100% plano à beira do Rio da Prata famoso pelo pôr do sol dourado e ritmo relaxado.",
              estimatedCost: "Gratuito",
              mapsQuery: "Rambla de Pocitos, Montevidéu, Uruguai",
            },
            {
              name: "Mercado del Puerto & Ciudad Vieja",
              description:
                "Clássico mercado histórico com parrillas tradicionais, livrarias e arquitetura art déco.",
              estimatedCost: "Gratuito (almoço ~R$ 110/pessoa)",
              mapsQuery: "Mercado del Puerto, Montevidéu, Uruguai",
            },
            {
              name: "Teatro Solís (Visita Guiada)",
              description:
                "Principal teatro histórico do Uruguai com visita guiada rica em história e acústica impecável.",
              estimatedCost: "~R$ 30/pessoa",
              mapsQuery: "Teatro Solís, Montevidéu, Uruguai",
            },
            {
              name: "Bairro Histórico de Colônia do Sacramento",
              description:
                "Bate-volta fácil de ônibus para ruas de pedra coloniais, farol panorâmico e pôr do sol no cais.",
              estimatedCost: "Centro gratuito · Farol ~R$ 15",
              mapsQuery: "Barrio Histórico, Colonia del Sacramento, Uruguai",
            },
          ],
          justification: `Viagem internacional enxuta, segura, sem exigir passaporte (aceita RG) e totalmente viável sem carro em ${days} dias. ${transitNote}`,
          personaHighlights:
            "Livrarias históricas, cafés clássicos na Ciudad Vieja, fotografia ao pôr do sol na Rambla e gastronomia uruguaia.",
          mobilityFit:
            "Rambla e bairros centrais totalmente planos, com Uber acessível e ônibus frequentes.",
        },
      ];
    }

    if (input.constraints.budget === "moderate") {
      return [
        {
          destination: "Gramado & Vale dos Vinhedos (Serra Gaúcha)",
          country: "Brasil",
          bestDates:
            input.constraints.preferredSeason ||
            "Abril–Junho ou Agosto–Outubro (clima ameno e fora da altíssima temporada)",
          estimatedBudget: `${budgetTag} · ~R$ 3.100–4.400/pessoa (${days} dias)`,
          howToGetThere: `Deslocamento de ${origin} até GIG/CNF + voo para Porto Alegre (POA) + transfer/carro alugado até a Serra (~2h).`,
          transportEstimate:
            "Passagem aérea ida e volta ~R$ 750–1.200/pessoa + transfer/aluguel ~R$ 350/pessoa",
          budgetBreakdown: {
            transport: "R$ 1.100–1.550/pessoa (voo + serra)",
            lodging: `R$ ${Math.max(1, days - 1) * 380}–${Math.max(1, days - 1) * 560} (hotel boutique 3★–4★)`,
            foodAndActivities: `R$ ${days * 220}–${days * 310} (café colonial, vinícolas e parques)`,
            totalPerPerson: `~R$ 3.100–4.400/pessoa (${days} dias)`,
          },
          concreteActivities: [
            {
              name: "Parque Estadual do Caracol (Canela)",
              description:
                "Mirante panorâmico da Cascata do Caracol (131 m) com trilhas curtas em mata de araucárias.",
              estimatedCost: "~R$ 75/pessoa",
              mapsQuery: "Parque do Caracol, Canela, RS",
            },
            {
              name: "Lago Negro (Gramado)",
              description:
                "Caminhada plana cercada por hortênsias e árvores importadas da Floresta Negra, ótimo de manhã cedo.",
              estimatedCost: "Gratuito",
              mapsQuery: "Lago Negro, Gramado, RS",
            },
            {
              name: "Vinícola Miolo & Vale dos Vinhedos (Bento Gonçalves)",
              description:
                "Visita guiada aos parreirais com degustação de espumantes e vinhos premiados da Serra Gaúcha.",
              estimatedCost: "~R$ 95/pessoa",
              mapsQuery: "Vinícola Miolo, Bento Gonçalves, RS",
            },
            {
              name: "Rua Coberta & Catedral de Pedra (Canela)",
              description:
                "Gastronomia acolhedora no fim da tarde e show de luzes noturno na fachada neogótica da catedral.",
              estimatedCost: "Gratuito (jantar ~R$ 110/pessoa)",
              mapsQuery: "Catedral de Pedra, Canela, RS",
            },
          ],
          justification: `Combina paisagens de serra, enogastronomia e estrutura turística impecável para ${days} dias em orçamento moderado. ${transitNote}`,
          personaHighlights:
            "Culinária italiana/alemã, vinícolas fotogênicas, parques tranquilos e excelente hotelaria.",
          mobilityFit:
            "Atrações principais com excelente acessibilidade; fácil de combinar com carro alugado ou passeios com transfer.",
        },
        {
          destination: "Foz do Iguaçu (Lado Brasileiro + Argentino)",
          country: "Brasil / Argentina",
          bestDates:
            input.constraints.preferredSeason ||
            "Março–Maio ou Agosto–Outubro (temperaturas amenas e boa vazão)",
          estimatedBudget: `${budgetTag} · ~R$ 2.850–3.950/pessoa (${days} dias)`,
          howToGetThere: `Deslocamento de ${origin} até GIG/CNF + voo direto para Foz do Iguaçu (IGU, ~2h).`,
          transportEstimate:
            "Passagem aérea ida e volta ~R$ 780–1.250/pessoa + transfers ~R$ 180/pessoa",
          budgetBreakdown: {
            transport: "R$ 960–1.430/pessoa (voo + transfers)",
            lodging: `R$ ${Math.max(1, days - 1) * 320}–${Math.max(1, days - 1) * 480} (hotel 4★ com área verde)`,
            foodAndActivities: `R$ ${days * 210}–${days * 290} (parques + jantares em Puerto Iguazú)`,
            totalPerPerson: `~R$ 2.850–3.950/pessoa (${days} dias)`,
          },
          concreteActivities: [
            {
              name: "Cataratas do Iguaçu — Parque Nacional (Lado Brasileiro)",
              description:
                "Passarela panorâmica espetacular com ônibus interno panorâmico e vista de frente para a Garganta do Diabo.",
              estimatedCost: "~R$ 105/pessoa",
              mapsQuery: "Parque Nacional do Iguaçu, Foz do Iguaçu, PR",
            },
            {
              name: "Parque das Aves",
              description:
                "Viveiros de imersão 100% planos com araras, tucanos e flamingos bem em frente à entrada das Cataratas.",
              estimatedCost: "~R$ 90/pessoa",
              mapsQuery: "Parque das Aves, Foz do Iguaçu, PR",
            },
            {
              name: "Usina Hidrelétrica de Itaipu (Visita Panorâmica)",
              description:
                "Tour em ônibus panorâmico pelo vertedouro e mirante central de uma das maiores obras de engenharia do mundo.",
              estimatedCost: "~R$ 60/pessoa",
              mapsQuery: "Itaipu Binacional, Foz do Iguaçu, PR",
            },
            {
              name: "Feirinha e Parrillas de Puerto Iguazú (Argentina)",
              description:
                "Jantar com bife de chorizo, empanadas e vinhos argentinos atravessando a fronteira em ~20 min.",
              estimatedCost: "~R$ 120–170/pessoa",
              mapsQuery: "Feirinha de Puerto Iguazú, Argentina",
            },
          ],
          justification: `Uma das experiências naturais mais marcantes do mundo com logística redonda e ótimo retorno em ${days} dias. ${transitNote}`,
          personaHighlights:
            "Fotografia de natureza épica, gastronomia argentina à noite e infraestrutura de primeiro nível.",
          mobilityFit:
            "Ônibus internos e elevadores panorâmicos no parque brasileiro reduzem muito o esforço físico.",
        },
        {
          destination: "Buenos Aires",
          country: "Argentina",
          bestDates:
            input.constraints.preferredSeason ||
            "Março–Maio ou Setembro–Novembro (outono e primavera agradáveis)",
          estimatedBudget: `${budgetTag} · ~R$ 3.600–4.900/pessoa (${days} dias)`,
          howToGetThere: `Deslocamento de ${origin} até GIG + voo direto para Buenos Aires (AEP/EZE, ~3h15).`,
          transportEstimate:
            "Passagem aérea ida e volta ~R$ 1.350–1.950/pessoa",
          budgetBreakdown: {
            transport: "R$ 1.450–2.050/pessoa (voo + transfers)",
            lodging: `R$ ${Math.max(1, days - 1) * 380}–${Math.max(1, days - 1) * 540} (hotel em Recoleta/Palermo)`,
            foodAndActivities: `R$ ${days * 230}–${days * 320} (cafés notáveis, museus e parrillas)`,
            totalPerPerson: `~R$ 3.600–4.900/pessoa (${days} dias)`,
          },
          concreteActivities: [
            {
              name: "Livraria El Ateneo Grand Splendid",
              description:
                "Antigo teatro transformado em uma das livrarias mais bonitas do mundo, com café no palco original.",
              estimatedCost: "Gratuito",
              mapsQuery: "El Ateneo Grand Splendid, Buenos Aires, Argentina",
            },
            {
              name: "Teatro Colón (Visita Guiada)",
              description:
                "Visita de 50 min pela sala principal, foyer e salão dourado de uma das melhores acústicas do planeta.",
              estimatedCost: "~R$ 110/pessoa",
              mapsQuery: "Teatro Colón, Buenos Aires, Argentina",
            },
            {
              name: "MALBA & Bosques de Palermo (Rosedal)",
              description:
                "Museu de arte latino-americana (com Abaporu de Tarsila) combinado a caminhada plana pelo jardim de rosas.",
              estimatedCost: "MALBA ~R$ 55 · Rosedal gratuito",
              mapsQuery: "MALBA, Buenos Aires, Argentina",
            },
            {
              name: "San Telmo & Café Tortoni",
              description:
                "Mercado histórico de San Telmo, antiquários e chocolate com churros no café clássico de 1858.",
              estimatedCost: "~R$ 70–120/pessoa",
              mapsQuery: "Mercado de San Telmo, Buenos Aires, Argentina",
            },
          ],
          justification: `Capital cultural vibrante, cafés centenários e gastronomia de alto nível em voo curto para ${days} dias. ${transitNote}`,
          personaHighlights: hasPsych
            ? "Polo mundial de psicanálise e livrarias, museus de arte, cafés históricos e bairros arborizados."
            : "Palermo, Recoleta, arquitetura europeia e parrillas excelentes.",
          mobilityFit:
            "Bairros centrais 100% planos com Uber acessível e metrô cobrindo os principais pontos.",
        },
      ];
    }

    // Flexible / Comfort tier
    return [
      {
        destination: "Santiago & Vale de Casablanca",
        country: "Chile",
        bestDates:
          input.constraints.preferredSeason ||
          "Março–Maio (vindima e outono dourado) ou Outubro–Novembro",
        estimatedBudget: `${budgetTag} · ~R$ 5.400–7.500/pessoa (${days} dias)`,
        howToGetThere: `Deslocamento de ${origin} até GIG/GRU + voo direto para Santiago (SCL, ~4h30).`,
        transportEstimate:
          "Passagem aérea ida e volta ~R$ 1.650–2.450/pessoa",
        budgetBreakdown: {
          transport: "R$ 1.850–2.700/pessoa (voo + transfers/vinícolas)",
          lodging: `R$ ${Math.max(1, days - 1) * 620}–${Math.max(1, days - 1) * 900} (hotel 4★–5★ em Providencia/Las Condes)`,
          foodAndActivities: `R$ ${days * 340}–${days * 480} (vinícolas, alta gastronomia e cordilheira)`,
          totalPerPerson: `~R$ 5.400–7.500/pessoa (${days} dias)`,
        },
        concreteActivities: [
          {
            name: "Cerro San Cristóbal & Teleférico",
            description:
              "Subida panorâmica de teleférico sobre o Parque Metropolitano com vista de 360° da Cordilheira dos Andes.",
            estimatedCost: "~R$ 50/pessoa",
            mapsQuery: "Teleférico de Santiago, Cerro San Cristóbal, Chile",
          },
          {
            name: "Vinícolas do Vale de Casablanca (Casas del Bosque / Emiliana)",
            description:
              "Passeio de dia inteiro com degustação harmonizada e almoço entre vinhedos de Sauvignon Blanc e Pinot Noir.",
            estimatedCost: "~R$ 260–420/pessoa",
            mapsQuery: "Viña Casas del Bosque, Casablanca, Chile",
          },
          {
            name: "Sky Costanera & Bairro Lastarria",
            description:
              "Mirante mais alto da América do Sul no pôr do sol seguido de jantar autoral no boêmio bairro Lastarria.",
            estimatedCost: "Mirante ~R$ 110 · Jantar ~R$ 180",
            mapsQuery: "Sky Costanera, Providencia, Santiago, Chile",
          },
          {
            name: "Museu Chileno de Arte Pré-Colombiana & Plaza de Armas",
            description:
              "Acervo de referência internacional sobre culturas andinas em prédio neoclássico no centro histórico.",
            estimatedCost: "~R$ 65/pessoa",
            mapsQuery: "Museo Chileno de Arte Precolombino, Santiago, Chile",
          },
        ],
        justification: `Experiência internacional sofisticada unindo Andes, vinícolas premiadas e excelente infraestrutura em ${days} dias. ${transitNote}`,
        personaHighlights:
          "Enogastronomia de alto padrão, fotografia com a Cordilheira ao fundo e museus impecáveis.",
        mobilityFit:
          "Metrô moderno, teleférico acessível e transfers privativos confortáveis para vinícolas e montanha.",
      },
      {
        destination: "Mendoza (Rota dos Vinhos & Andes)",
        country: "Argentina",
        bestDates:
          input.constraints.preferredSeason ||
          "Março–Maio (cores de outono) ou Outubro–Novembro",
        estimatedBudget: `${budgetTag} · ~R$ 5.800–8.200/pessoa (${days} dias)`,
        howToGetThere: `Deslocamento de ${origin} até GIG/GRU + voo para Mendoza (MDZ, ~4h15 direto ou conexão rápida em AEP).`,
        transportEstimate:
          "Passagem aérea ida e volta ~R$ 1.900–2.800/pessoa",
        budgetBreakdown: {
          transport: "R$ 2.150–3.100/pessoa (voo + motorista/carro nas bodegas)",
          lodging: `R$ ${Math.max(1, days - 1) * 700}–${Math.max(1, days - 1) * 1050} (hotel boutique ou lodge em vinhedo)`,
          foodAndActivities: `R$ ${days * 380}–${days * 550} (menus harmonizados em bodegas)`,
          totalPerPerson: `~R$ 5.800–8.200/pessoa (${days} dias)`,
        },
        concreteActivities: [
          {
            name: "Bodega Catena Zapata (Luján de Cuyo)",
            description:
              "Arquitetura em forma de pirâmide maia cercada pelos Andes com degustação de Malbecs icônicos.",
            estimatedCost: "~R$ 280–450/pessoa (reservar antes)",
            mapsQuery: "Bodega Catena Zapata, Luján de Cuyo, Mendoza, Argentina",
          },
          {
            name: "Valle de Uco — Bodega Zuccardi / Piedra Infinita",
            description:
              "Eleita repetidamente melhor vinícola do mundo, com almoço de passos diante dos picos nevados.",
            estimatedCost: "~R$ 420–620/pessoa",
            mapsQuery: "Zuccardi Valle de Uco, Mendoza, Argentina",
          },
          {
            name: "Parque General San Martín & Avenida Arístides",
            description:
              "Caminhada tranquila entre alamedas centenárias e cafés sofisticados no coração arborizado de Mendoza.",
            estimatedCost: "Gratuito",
            mapsQuery: "Parque General San Martín, Mendoza, Argentina",
          },
          {
            name: "Alta Montanha — Embalse Potrerillos",
            description:
              "Lago turquesa encravado nos Andes a ~1h de carro/transfer, com paradas fotográficas de tirar o fôlego.",
            estimatedCost: "Gratuito (passeio/carro ~R$ 220)",
            mapsQuery: "Dique Potrerillos, Mendoza, Argentina",
          },
        ],
        justification: `Viagem de conforto e alta gastronomia entre vinhedos cinematográficos e os Andes, perfeita para ${days} dias sem pressa. ${transitNote}`,
        personaHighlights:
          "Arquitetura contemporânea em vinícolas, gastronomia premiada e paisagens andinas tranquilas.",
        mobilityFit:
          "Cidade plana e visitas às bodegas feitas com total conforto de carro ou motorista particular.",
      },
      {
        destination: "Lisboa & Porto",
        country: "Portugal",
        bestDates:
          input.constraints.preferredSeason ||
          "Maio–Junho ou Setembro–Outubro (dias longos e temperaturas amenas)",
        estimatedBudget: `${budgetTag} · ~R$ 7.800–11.200/pessoa (${days} dias)`,
        howToGetThere: `Deslocamento de ${origin} até GIG/CNF + voo direto para Lisboa (LIS, ~9h30) + trem Alfa Pendular para o Porto (2h50).`,
        transportEstimate:
          "Passagem aérea ida e volta ~R$ 3.900–5.400/pessoa + trem Lisboa–Porto ~R$ 160",
        budgetBreakdown: {
          transport: "R$ 4.100–5.600/pessoa (voo + trem)",
          lodging: `R$ ${Math.max(1, days - 1) * 650}–${Math.max(1, days - 1) * 950} (hotel 4★ central)`,
          foodAndActivities: `R$ ${days * 360}–${days * 500} (gastronomia portuguesa, museus e Douro)`,
          totalPerPerson: `~R$ 7.800–11.200/pessoa (${days} dias)`,
        },
        concreteActivities: [
          {
            name: "Mosteiro dos Jerónimos & Pastéis de Belém (Lisboa)",
            description:
              "Patrimônio manuelino da UNESCO seguido pela confeitaria centenária de 1837 a 3 minutos a pé.",
            estimatedCost: "Mosteiro ~R$ 75 · Pastel ~R$ 10",
            mapsQuery: "Mosteiro dos Jerónimos, Lisboa, Portugal",
          },
          {
            name: "LX Factory & Miradouro de Santa Luzia",
            description:
              "Polo criativo com a icônica Livraria Ler Devagar + mirante de azulejos sobre Alfama e o Tejo.",
            estimatedCost: "Gratuito",
            mapsQuery: "LX Factory, Lisboa, Portugal",
          },
          {
            name: "Livraria Lello & Ribeira do Porto",
            description:
              "Escadaria neogótica famosa no mundo todo e passeio pela orla histórica junto à Ponte Dom Luís I.",
            estimatedCost: "Lello ~R$ 50 (abatido em livro)",
            mapsQuery: "Livraria Lello, Porto, Portugal",
          },
          {
            name: "Caves de Vinho do Porto em Vila Nova de Gaia",
            description:
              "Visita guiada com degustação nas caves históricas (Graham's ou Taylor's) com vista para o Porto.",
            estimatedCost: "~R$ 130–190/pessoa",
            mapsQuery: "Graham's Port Lodge, Vila Nova de Gaia, Portugal",
          },
        ],
        justification: `Clássico europeu de altíssimo conforto, sem barreira de idioma, gastronomia memorável e ligação rápida por trem em ${days} dias. ${transitNote}`,
        personaHighlights:
          "Livrarias históricas, azulejos, mirantes fotogênicos, cafés centenários e vinhos portugueses.",
        mobilityFit:
          "Transporte público excelente e Uber barato para contornar ladeiras em Lisboa e no Porto.",
      },
    ];
}
