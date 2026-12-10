import type { NextTripOption, NextTripPromptInput } from "@/domain/next-trip";

export function buildMockNextTripSuggestions(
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
        ? "EconÃ´mico"
        : input.constraints.budget === "moderate"
          ? "Moderado"
          : "Conforto";
    const days = input.constraints.durationDays;
    const origin = input.constraints.originCity?.trim() || "sua cidade";
    const transitNote = input.constraints.noCar
      ? "100% viÃ¡vel a pÃ© e por transporte pÃºblico/Uber (sem carro)."
      : "Roteiro pensado para aproveitar a liberdade de estar de carro.";

    if (input.constraints.budget === "low") {
      if (!input.constraints.noCar) {
        return [
          {
            destination: "Tiradentes & SÃ£o JoÃ£o del-Rei",
            country: "Brasil",
            bestDates:
              input.constraints.preferredSeason ||
              "Abrilâ€“Junho ou Agostoâ€“Outubro (clima seco e noites frescas)",
            estimatedBudget: `${budgetTag} Â· ~R$ 1.350â€“1.950/pessoa (${days} dias)`,
            howToGetThere: `De carro saindo de ${origin} pela BR-040 / BR-265 (~2h45, estrada asfaltada e sinalizada).`,
            transportEstimate:
              "CombustÃ­vel + pedÃ¡gios ~R$ 180â€“260 ida e volta (total do carro)",
            budgetBreakdown: {
              transport: "R$ 90â€“130/pessoa (dividindo carro)",
              lodging: `R$ ${Math.max(1, days - 1) * 240}â€“${Math.max(1, days - 1) * 340} (pousada histÃ³rica)`,
              foodAndActivities: `R$ ${days * 130}â€“${days * 190} (almoÃ§os mineiros e passeios)`,
              totalPerPerson: `~R$ 1.350â€“1.950/pessoa (${days} dias)`,
            },
            concreteActivities: [
              {
                name: "Igreja Matriz de Santo AntÃ´nio",
                description:
                  "Obra-prima do barroco mineiro com fachada atribuÃ­da a Aleijadinho e vista panorÃ¢mica do adro ao entardecer.",
                estimatedCost: "~R$ 15/pessoa",
                mapsQuery: "Igreja Matriz de Santo AntÃ´nio, Tiradentes, MG",
              },
              {
                name: "Passeio de Maria FumaÃ§a (Tiradentes â†’ SÃ£o JoÃ£o del-Rei)",
                description:
                  "Trajeto histÃ³rico de 12 km em locomotiva a vapor do sÃ©culo XIX margeando a Serra de SÃ£o JosÃ©.",
                estimatedCost: "~R$ 86/pessoa (ida)",
                mapsQuery: "EstaÃ§Ã£o FerroviÃ¡ria de Tiradentes, MG",
              },
              {
                name: "Largo das Forras & Chafariz de SÃ£o JosÃ©",
                description:
                  "CoraÃ§Ã£o plano do centro histÃ³rico cercado por casarÃµes coloniais, ateliÃªs e cafÃ©s artesanais.",
                estimatedCost: "Gratuito",
                mapsQuery: "Largo das Forras, Tiradentes, MG",
              },
              {
                name: "Bichinho (Vila de Prados) â€” AteliÃªs e CachaÃ§aria",
                description:
                  "A 7 km de carro por estrada curta, reÃºne artesanato autoral, Museu do AutomÃ³vel e cozinha caipira no fogÃ£o a lenha.",
                estimatedCost: "Gratuito (almoÃ§o ~R$ 75/pessoa)",
                mapsQuery: "Vila de Bichinho, Prados, MG",
              },
            ],
            justification: `Destino mineiro charmoso, fÃ¡cil de chegar de carro e com Ã³timo custo-benefÃ­cio para ${days} dias. ${transitNote}`,
            personaHighlights: hasPsych
              ? "PatrimÃ´nio barroco fotogÃªnico, museus tranquilos, ateliÃªs locais e gastronomia mineira autÃªntica."
              : "Arquitetura colonial preservada, gastronomia regional e passeios curtos sem correria.",
            mobilityFit: hasLowEffort
              ? "Centro histÃ³rico pequeno com acesso de carro atÃ© a base; prefira calÃ§ados firmes nas ruas de pÃ©-de-moleque."
              : "FÃ¡cil circulaÃ§Ã£o entre Tiradentes, Bichinho e SÃ£o JoÃ£o del-Rei de carro.",
          },
          {
            destination: "Visconde de MauÃ¡ & Penedo",
            country: "Brasil",
            bestDates:
              input.constraints.preferredSeason ||
              "Abrilâ€“Setembro (clima de serra firme e cÃ©u limpo)",
            estimatedBudget: `${budgetTag} Â· ~R$ 1.400â€“2.050/pessoa (${days} dias)`,
            howToGetThere: `De carro saindo de ${origin} via BR-040 / Dutra e subida para MaringÃ¡ (~3hâ€“3h30).`,
            transportEstimate:
              "CombustÃ­vel + pedÃ¡gios ~R$ 220â€“300 ida e volta (total do carro)",
            budgetBreakdown: {
              transport: "R$ 110â€“150/pessoa (dividindo carro)",
              lodging: `R$ ${Math.max(1, days - 1) * 250}â€“${Math.max(1, days - 1) * 360} (chalÃ© na serra)`,
              foodAndActivities: `R$ ${days * 140}â€“${days * 200} (trutas, cafÃ©s e parques)`,
              totalPerPerson: `~R$ 1.400â€“2.050/pessoa (${days} dias)`,
            },
            concreteActivities: [
              {
                name: "Vila de MaringÃ¡ (lado MG e RJ)",
                description:
                  "Ruas arborizadas com bistrÃ´s de truta da serra, cafÃ©s coloniais e pontezinha sobre o Rio Preto.",
                estimatedCost: "Gratuito (refeiÃ§Ã£o ~R$ 85/pessoa)",
                mapsQuery: "Vila de MaringÃ¡, Visconde de MauÃ¡, RJ",
              },
              {
                name: "Cachoeira do Escorrega",
                description:
                  "CartÃ£o-postal de Ã¡guas cristalinas em Maromba com acesso quase direto pelo estacionamento.",
                estimatedCost: "Gratuito (estacionamento ~R$ 20)",
                mapsQuery: "Cachoeira do Escorrega, Maromba, Itatiaia, RJ",
              },
              {
                name: "Vale do Alcantilado",
                description:
                  "SequÃªncia de mirantes e quedas d'Ã¡gua bem estruturadas com trilhas sinalizadas de diferentes nÃ­veis.",
                estimatedCost: "~R$ 35/pessoa",
                mapsQuery: "Cachoeiras do Alcantilado, Visconde de MauÃ¡, MG",
              },
              {
                name: "Pequena FinlÃ¢ndia (Penedo)",
                description:
                  "Bate-volta fÃ¡cil de carro na volta com chocolaterias artesanais, casas em estilo nÃ³rdico e museu finlandÃªs.",
                estimatedCost: "Gratuito",
                mapsQuery: "Pequena FinlÃ¢ndia, Penedo, Itatiaia, RJ",
              },
            ],
            justification: `Combina natureza da Mantiqueira, Ã³tima mesa e chalÃ©s econÃ´micos com total autonomia de carro em ${days} dias. ${transitNote}`,
            personaHighlights:
              "Paisagens de serra fotogÃªnicas, ritmo silencioso, culinÃ¡ria de montanha e vilarejos acolhedores.",
            mobilityFit:
              "Com carro chega-se prÃ³ximo Ã s vilas e mirantes; escolha apenas as paradas de acesso curto se houver restriÃ§Ã£o de trilhas.",
          },
          {
            destination: "Paraty & Cunha",
            country: "Brasil",
            bestDates:
              input.constraints.preferredSeason ||
              "Maioâ€“Setembro (menos chuvas e mar calmo)",
            estimatedBudget: `${budgetTag} Â· ~R$ 1.500â€“2.200/pessoa (${days} dias)`,
            howToGetThere: `De carro saindo de ${origin} via Dutra + Estrada Paratyâ€“Cunha (~4h15, descida cÃªnica pela serra).`,
            transportEstimate:
              "CombustÃ­vel + pedÃ¡gios ~R$ 260â€“340 ida e volta (total do carro)",
            budgetBreakdown: {
              transport: "R$ 130â€“170/pessoa (dividindo carro)",
              lodging: `R$ ${Math.max(1, days - 1) * 260}â€“${Math.max(1, days - 1) * 380} (pousada prÃ³xima ao centro)`,
              foodAndActivities: `R$ ${days * 145}â€“${days * 210} (escuna, cafÃ©s e jantares)`,
              totalPerPerson: `~R$ 1.500â€“2.200/pessoa (${days} dias)`,
            },
            concreteActivities: [
              {
                name: "Centro HistÃ³rico de Paraty & Igreja de Santa Rita",
                description:
                  "Caminhada tranquila pelo conjunto colonial preservado, livrarias independentes e cais histÃ³rico.",
                estimatedCost: "Gratuito",
                mapsQuery: "Igreja de Santa Rita, Paraty, RJ",
              },
              {
                name: "Passeio de Barco pela BaÃ­a de Paraty",
                description:
                  "Roteiro clÃ¡ssico por ilhas de Ã¡guas calmas e transparentes como Ilha Comprida e Lagoa Azul.",
                estimatedCost: "~R$ 95â€“130/pessoa",
                mapsQuery: "Cais de Turismo de Paraty, RJ",
              },
              {
                name: "LavandÃ¡rio de Cunha (Estrada Paratyâ€“Cunha)",
                description:
                  "Campos de lavanda no alto da serra com mirante de pÃ´r do sol e cafÃ© artesanal â€” parada imperdÃ­vel de carro.",
                estimatedCost: "~R$ 25/pessoa",
                mapsQuery: "O LavandÃ¡rio, Cunha, SP",
              },
              {
                name: "Alambique Engenho D'Ouro",
                description:
                  "Visita guiada Ã  produÃ§Ã£o tradicional de cachaÃ§a artesanal com degustaÃ§Ã£o e restaurante regional.",
                estimatedCost: "~R$ 30/pessoa",
                mapsQuery: "Alambique Engenho D'Ouro, Paraty, RJ",
              },
            ],
            justification: `Une serra (Cunha) e mar histÃ³rico (Paraty) em uma Ãºnica viagem econÃ´mica de carro para ${days} dias. ${transitNote}`,
            personaHighlights:
              "Polo literÃ¡rio e fotogrÃ¡fico, ateliÃªs de cerÃ¢mica em Cunha e passeios tranquilos de barco.",
            mobilityFit:
              "Centro histÃ³rico plano (calÃ§amento irregular â€” use tÃªnis confortÃ¡vel); praias e Cunha facilmente acessÃ­veis de carro.",
          },
        ];
      }

      return [
        {
          destination: "Curitiba",
          country: "Brasil",
          bestDates:
            input.constraints.preferredSeason ||
            "MarÃ§oâ€“Maio ou Setembroâ€“Novembro (clima ameno e parques floridos)",
          estimatedBudget: `${budgetTag} Â· ~R$ 1.800â€“2.600/pessoa (${days} dias)`,
          howToGetThere: `ConexÃ£o/Ã´nibus de ${origin} atÃ© GIG ou CNF + voo direto para Curitiba (CWB, ~1h25).`,
          transportEstimate:
            "Passagem aÃ©rea ida e volta ~R$ 520â€“850/pessoa (comprando com antecedÃªncia)",
          budgetBreakdown: {
            transport: "R$ 550â€“850/pessoa (voo + transfers)",
            lodging: `R$ ${Math.max(1, days - 1) * 230}â€“${Math.max(1, days - 1) * 320} (hotel 3â˜… no Centro/Batel)`,
            foodAndActivities: `R$ ${days * 130}â€“${days * 185} (parques gratuitos + restaurantes)`,
            totalPerPerson: `~R$ 1.800â€“2.600/pessoa (${days} dias)`,
          },
          concreteActivities: [
            {
              name: "Jardim BotÃ¢nico de Curitiba",
              description:
                "Estufa icÃ´nica de vidro, jardim geomÃ©trico e trilhas 100% planas ideais para fotos pela manhÃ£.",
              estimatedCost: "Gratuito",
              mapsQuery: "Jardim BotÃ¢nico de Curitiba, PR",
            },
            {
              name: "Museu Oscar Niemeyer (Museu do Olho)",
              description:
                "Um dos maiores acervos de arte moderna e design da AmÃ©rica Latina em arquitetura emblemÃ¡tica.",
              estimatedCost: "~R$ 36/pessoa (quarta gratuita)",
              mapsQuery: "Museu Oscar Niemeyer, Curitiba, PR",
            },
            {
              name: "Parque TanguÃ¡ & Ã“pera de Arame",
              description:
                "Antiga pedreira transformada em parque panorÃ¢mico espetacular ao pÃ´r do sol, ligado pela Linha Turismo.",
              estimatedCost: "Parque gratuito Â· Ã“pera ~R$ 15",
              mapsQuery: "Parque TanguÃ¡, Curitiba, PR",
            },
            {
              name: "Mercado Municipal de Curitiba & Largo da Ordem",
              description:
                "CafÃ©s especiais, produtos paranaenses e feirinha tradicional de domingo no centro histÃ³rico.",
              estimatedCost: "Gratuito (refeiÃ§Ã£o ~R$ 65/pessoa)",
              mapsQuery: "Mercado Municipal de Curitiba, PR",
            },
          ],
          justification: `Capital referÃªncia em mobilidade urbana, parques gratuitos e Ã³timo custo-benefÃ­cio sem carro para ${days} dias. ${transitNote}`,
          personaHighlights: hasPsych
            ? "Museus de ponta, cafÃ©s tranquilos no Batel, arquitetura de Niemeyer e parques arborizados."
            : "Parques fotogÃªnicos, gastronomia italiana em Santa Felicidade e transporte pÃºblico impecÃ¡vel.",
          mobilityFit: hasLowEffort
            ? "Excelente: cidade plana, Ã´nibus biarticulados acessÃ­veis, Linha Turismo hop-on/hop-off e Uber barato."
            : "Deslocamento muito simples entre parques e bairros sem precisar alugar carro.",
        },
        {
          destination: "Ouro Preto & Inhotim (via BH)",
          country: "Brasil",
          bestDates:
            input.constraints.preferredSeason ||
            "Abrilâ€“Setembro (estaÃ§Ã£o seca em Minas Gerais)",
          estimatedBudget: `${budgetTag} Â· ~R$ 1.450â€“2.100/pessoa (${days} dias)`,
          howToGetThere: `Ã”nibus direto de ${origin} atÃ© Belo Horizonte (~4h) + Ã´nibus/transfer para Ouro Preto (1h40) e Inhotim (1h15).`,
          transportEstimate:
            "Ã”nibus rodoviÃ¡rio + transfers locais ~R$ 260â€“390/pessoa (ida e volta)",
          budgetBreakdown: {
            transport: "R$ 260â€“390/pessoa (Ã´nibus + transfers)",
            lodging: `R$ ${Math.max(1, days - 1) * 230}â€“${Math.max(1, days - 1) * 330} (pousada/hotel central)`,
            foodAndActivities: `R$ ${days * 140}â€“${days * 195} (ingressos + culinÃ¡ria mineira)`,
            totalPerPerson: `~R$ 1.450â€“2.100/pessoa (${days} dias)`,
          },
          concreteActivities: [
            {
              name: "Instituto Inhotim (Brumadinho)",
              description:
                "Maior museu de arte contemporÃ¢nea a cÃ©u aberto do mundo integrado a um jardim botÃ¢nico monumental.",
              estimatedCost: "~R$ 60/pessoa (quarta gratuita)",
              mapsQuery: "Instituto Inhotim, Brumadinho, MG",
            },
            {
              name: "PraÃ§a Tiradentes & Museu da InconfidÃªncia",
              description:
                "Ponto central de Ouro Preto reunindo histÃ³ria mineira, obras de Aleijadinho e arquitetura setecentista.",
              estimatedCost: "~R$ 20/pessoa",
              mapsQuery: "Museu da InconfidÃªncia, Ouro Preto, MG",
            },
            {
              name: "Igreja de SÃ£o Francisco de Assis",
              description:
                "Consagrada como obra-prima de Aleijadinho e Mestre AtaÃ­de, com feirinha de pedra-sabÃ£o em frente.",
              estimatedCost: "~R$ 15/pessoa",
              mapsQuery: "Igreja de SÃ£o Francisco de Assis, Ouro Preto, MG",
            },
            {
              name: "Mercado Central de Belo Horizonte",
              description:
                "Parada gastronÃ´mica imperdÃ­vel na base em BH com queijos artesanais, cafÃ©s e pratos tÃ­picos.",
              estimatedCost: "Gratuito (consumo ~R$ 55/pessoa)",
              mapsQuery: "Mercado Central de Belo Horizonte, MG",
            },
          ],
          justification: `Roteiro cultural de classe mundial sem gastar com passagem aÃ©rea, combinando BH, Inhotim e Ouro Preto em ${days} dias. ${transitNote}`,
          personaHighlights:
            "Arte contemporÃ¢nea, patrimÃ´nio UNESCO, fotografia arquitetÃ´nica e gastronomia mineira raiz.",
          mobilityFit:
            "Inhotim conta com carrinhos elÃ©tricos internos (excelente para poupar esforÃ§o); em Ouro Preto use tÃ¡xi/Uber nas ladeiras mais Ã­ngremes.",
        },
        {
          destination: "MontevidÃ©u & ColÃ´nia do Sacramento",
          country: "Uruguai",
          bestDates:
            input.constraints.preferredSeason ||
            "MarÃ§oâ€“Abril ou Outubroâ€“Novembro",
          estimatedBudget: `${budgetTag} Â· ~R$ 2.900â€“3.900/pessoa (${days} dias)`,
          howToGetThere: `Deslocamento de ${origin} atÃ© GIG + voo direto para MontevidÃ©u (MVD, ~3h) + Ã´nibus expresso para ColÃ´nia (2h30).`,
          transportEstimate:
            "Passagem aÃ©rea ida e volta ~R$ 1.250â€“1.750/pessoa + Ã´nibus ColÃ´nia ~R$ 110",
          budgetBreakdown: {
            transport: "R$ 1.350â€“1.850/pessoa (voo + Ã´nibus)",
            lodging: `R$ ${Math.max(1, days - 1) * 280}â€“${Math.max(1, days - 1) * 400} (hotel em Punta Carretas/Pocitos)`,
            foodAndActivities: `R$ ${days * 180}â€“${days * 250} (parrillas, mercados e cafÃ©s)`,
            totalPerPerson: `~R$ 2.900â€“3.900/pessoa (${days} dias)`,
          },
          concreteActivities: [
            {
              name: "Rambla de MontevidÃ©u (Pocitos â†’ Punta Carretas)",
              description:
                "CalÃ§adÃ£o 100% plano Ã  beira do Rio da Prata famoso pelo pÃ´r do sol dourado e ritmo relaxado.",
              estimatedCost: "Gratuito",
              mapsQuery: "Rambla de Pocitos, MontevidÃ©u, Uruguai",
            },
            {
              name: "Mercado del Puerto & Ciudad Vieja",
              description:
                "ClÃ¡ssico mercado histÃ³rico com parrillas tradicionais, livrarias e arquitetura art dÃ©co.",
              estimatedCost: "Gratuito (almoÃ§o ~R$ 110/pessoa)",
              mapsQuery: "Mercado del Puerto, MontevidÃ©u, Uruguai",
            },
            {
              name: "Teatro SolÃ­s (Visita Guiada)",
              description:
                "Principal teatro histÃ³rico do Uruguai com visita guiada rica em histÃ³ria e acÃºstica impecÃ¡vel.",
              estimatedCost: "~R$ 30/pessoa",
              mapsQuery: "Teatro SolÃ­s, MontevidÃ©u, Uruguai",
            },
            {
              name: "Bairro HistÃ³rico de ColÃ´nia do Sacramento",
              description:
                "Bate-volta fÃ¡cil de Ã´nibus para ruas de pedra coloniais, farol panorÃ¢mico e pÃ´r do sol no cais.",
              estimatedCost: "Centro gratuito Â· Farol ~R$ 15",
              mapsQuery: "Barrio HistÃ³rico, Colonia del Sacramento, Uruguai",
            },
          ],
          justification: `Viagem internacional enxuta, segura, sem exigir passaporte (aceita RG) e totalmente viÃ¡vel sem carro em ${days} dias. ${transitNote}`,
          personaHighlights:
            "Livrarias histÃ³ricas, cafÃ©s clÃ¡ssicos na Ciudad Vieja, fotografia ao pÃ´r do sol na Rambla e gastronomia uruguaia.",
          mobilityFit:
            "Rambla e bairros centrais totalmente planos, com Uber acessÃ­vel e Ã´nibus frequentes.",
        },
      ];
    }

    if (input.constraints.budget === "moderate") {
      return [
        {
          destination: "Gramado & Vale dos Vinhedos (Serra GaÃºcha)",
          country: "Brasil",
          bestDates:
            input.constraints.preferredSeason ||
            "Abrilâ€“Junho ou Agostoâ€“Outubro (clima ameno e fora da altÃ­ssima temporada)",
          estimatedBudget: `${budgetTag} Â· ~R$ 3.100â€“4.400/pessoa (${days} dias)`,
          howToGetThere: `Deslocamento de ${origin} atÃ© GIG/CNF + voo para Porto Alegre (POA) + transfer/carro alugado atÃ© a Serra (~2h).`,
          transportEstimate:
            "Passagem aÃ©rea ida e volta ~R$ 750â€“1.200/pessoa + transfer/aluguel ~R$ 350/pessoa",
          budgetBreakdown: {
            transport: "R$ 1.100â€“1.550/pessoa (voo + serra)",
            lodging: `R$ ${Math.max(1, days - 1) * 380}â€“${Math.max(1, days - 1) * 560} (hotel boutique 3â˜…â€“4â˜…)`,
            foodAndActivities: `R$ ${days * 220}â€“${days * 310} (cafÃ© colonial, vinÃ­colas e parques)`,
            totalPerPerson: `~R$ 3.100â€“4.400/pessoa (${days} dias)`,
          },
          concreteActivities: [
            {
              name: "Parque Estadual do Caracol (Canela)",
              description:
                "Mirante panorÃ¢mico da Cascata do Caracol (131 m) com trilhas curtas em mata de araucÃ¡rias.",
              estimatedCost: "~R$ 75/pessoa",
              mapsQuery: "Parque do Caracol, Canela, RS",
            },
            {
              name: "Lago Negro (Gramado)",
              description:
                "Caminhada plana cercada por hortÃªnsias e Ã¡rvores importadas da Floresta Negra, Ã³timo de manhÃ£ cedo.",
              estimatedCost: "Gratuito",
              mapsQuery: "Lago Negro, Gramado, RS",
            },
            {
              name: "VinÃ­cola Miolo & Vale dos Vinhedos (Bento GonÃ§alves)",
              description:
                "Visita guiada aos parreirais com degustaÃ§Ã£o de espumantes e vinhos premiados da Serra GaÃºcha.",
              estimatedCost: "~R$ 95/pessoa",
              mapsQuery: "VinÃ­cola Miolo, Bento GonÃ§alves, RS",
            },
            {
              name: "Rua Coberta & Catedral de Pedra (Canela)",
              description:
                "Gastronomia acolhedora no fim da tarde e show de luzes noturno na fachada neogÃ³tica da catedral.",
              estimatedCost: "Gratuito (jantar ~R$ 110/pessoa)",
              mapsQuery: "Catedral de Pedra, Canela, RS",
            },
          ],
          justification: `Combina paisagens de serra, enogastronomia e estrutura turÃ­stica impecÃ¡vel para ${days} dias em orÃ§amento moderado. ${transitNote}`,
          personaHighlights:
            "CulinÃ¡ria italiana/alemÃ£, vinÃ­colas fotogÃªnicas, parques tranquilos e excelente hotelaria.",
          mobilityFit:
            "AtraÃ§Ãµes principais com excelente acessibilidade; fÃ¡cil de combinar com carro alugado ou passeios com transfer.",
        },
        {
          destination: "Foz do IguaÃ§u (Lado Brasileiro + Argentino)",
          country: "Brasil / Argentina",
          bestDates:
            input.constraints.preferredSeason ||
            "MarÃ§oâ€“Maio ou Agostoâ€“Outubro (temperaturas amenas e boa vazÃ£o)",
          estimatedBudget: `${budgetTag} Â· ~R$ 2.850â€“3.950/pessoa (${days} dias)`,
          howToGetThere: `Deslocamento de ${origin} atÃ© GIG/CNF + voo direto para Foz do IguaÃ§u (IGU, ~2h).`,
          transportEstimate:
            "Passagem aÃ©rea ida e volta ~R$ 780â€“1.250/pessoa + transfers ~R$ 180/pessoa",
          budgetBreakdown: {
            transport: "R$ 960â€“1.430/pessoa (voo + transfers)",
            lodging: `R$ ${Math.max(1, days - 1) * 320}â€“${Math.max(1, days - 1) * 480} (hotel 4â˜… com Ã¡rea verde)`,
            foodAndActivities: `R$ ${days * 210}â€“${days * 290} (parques + jantares em Puerto IguazÃº)`,
            totalPerPerson: `~R$ 2.850â€“3.950/pessoa (${days} dias)`,
          },
          concreteActivities: [
            {
              name: "Cataratas do IguaÃ§u â€” Parque Nacional (Lado Brasileiro)",
              description:
                "Passarela panorÃ¢mica espetacular com Ã´nibus interno panorÃ¢mico e vista de frente para a Garganta do Diabo.",
              estimatedCost: "~R$ 105/pessoa",
              mapsQuery: "Parque Nacional do IguaÃ§u, Foz do IguaÃ§u, PR",
            },
            {
              name: "Parque das Aves",
              description:
                "Viveiros de imersÃ£o 100% planos com araras, tucanos e flamingos bem em frente Ã  entrada das Cataratas.",
              estimatedCost: "~R$ 90/pessoa",
              mapsQuery: "Parque das Aves, Foz do IguaÃ§u, PR",
            },
            {
              name: "Usina HidrelÃ©trica de Itaipu (Visita PanorÃ¢mica)",
              description:
                "Tour em Ã´nibus panorÃ¢mico pelo vertedouro e mirante central de uma das maiores obras de engenharia do mundo.",
              estimatedCost: "~R$ 60/pessoa",
              mapsQuery: "Itaipu Binacional, Foz do IguaÃ§u, PR",
            },
            {
              name: "Feirinha e Parrillas de Puerto IguazÃº (Argentina)",
              description:
                "Jantar com bife de chorizo, empanadas e vinhos argentinos atravessando a fronteira em ~20 min.",
              estimatedCost: "~R$ 120â€“170/pessoa",
              mapsQuery: "Feirinha de Puerto IguazÃº, Argentina",
            },
          ],
          justification: `Uma das experiÃªncias naturais mais marcantes do mundo com logÃ­stica redonda e Ã³timo retorno em ${days} dias. ${transitNote}`,
          personaHighlights:
            "Fotografia de natureza Ã©pica, gastronomia argentina Ã  noite e infraestrutura de primeiro nÃ­vel.",
          mobilityFit:
            "Ã”nibus internos e elevadores panorÃ¢micos no parque brasileiro reduzem muito o esforÃ§o fÃ­sico.",
        },
        {
          destination: "Buenos Aires",
          country: "Argentina",
          bestDates:
            input.constraints.preferredSeason ||
            "MarÃ§oâ€“Maio ou Setembroâ€“Novembro (outono e primavera agradÃ¡veis)",
          estimatedBudget: `${budgetTag} Â· ~R$ 3.600â€“4.900/pessoa (${days} dias)`,
          howToGetThere: `Deslocamento de ${origin} atÃ© GIG + voo direto para Buenos Aires (AEP/EZE, ~3h15).`,
          transportEstimate:
            "Passagem aÃ©rea ida e volta ~R$ 1.350â€“1.950/pessoa",
          budgetBreakdown: {
            transport: "R$ 1.450â€“2.050/pessoa (voo + transfers)",
            lodging: `R$ ${Math.max(1, days - 1) * 380}â€“${Math.max(1, days - 1) * 540} (hotel em Recoleta/Palermo)`,
            foodAndActivities: `R$ ${days * 230}â€“${days * 320} (cafÃ©s notÃ¡veis, museus e parrillas)`,
            totalPerPerson: `~R$ 3.600â€“4.900/pessoa (${days} dias)`,
          },
          concreteActivities: [
            {
              name: "Livraria El Ateneo Grand Splendid",
              description:
                "Antigo teatro transformado em uma das livrarias mais bonitas do mundo, com cafÃ© no palco original.",
              estimatedCost: "Gratuito",
              mapsQuery: "El Ateneo Grand Splendid, Buenos Aires, Argentina",
            },
            {
              name: "Teatro ColÃ³n (Visita Guiada)",
              description:
                "Visita de 50 min pela sala principal, foyer e salÃ£o dourado de uma das melhores acÃºsticas do planeta.",
              estimatedCost: "~R$ 110/pessoa",
              mapsQuery: "Teatro ColÃ³n, Buenos Aires, Argentina",
            },
            {
              name: "MALBA & Bosques de Palermo (Rosedal)",
              description:
                "Museu de arte latino-americana (com Abaporu de Tarsila) combinado a caminhada plana pelo jardim de rosas.",
              estimatedCost: "MALBA ~R$ 55 Â· Rosedal gratuito",
              mapsQuery: "MALBA, Buenos Aires, Argentina",
            },
            {
              name: "San Telmo & CafÃ© Tortoni",
              description:
                "Mercado histÃ³rico de San Telmo, antiquÃ¡rios e chocolate com churros no cafÃ© clÃ¡ssico de 1858.",
              estimatedCost: "~R$ 70â€“120/pessoa",
              mapsQuery: "Mercado de San Telmo, Buenos Aires, Argentina",
            },
          ],
          justification: `Capital cultural vibrante, cafÃ©s centenÃ¡rios e gastronomia de alto nÃ­vel em voo curto para ${days} dias. ${transitNote}`,
          personaHighlights: hasPsych
            ? "Polo mundial de psicanÃ¡lise e livrarias, museus de arte, cafÃ©s histÃ³ricos e bairros arborizados."
            : "Palermo, Recoleta, arquitetura europeia e parrillas excelentes.",
          mobilityFit:
            "Bairros centrais 100% planos com Uber acessÃ­vel e metrÃ´ cobrindo os principais pontos.",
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
          "MarÃ§oâ€“Maio (vindima e outono dourado) ou Outubroâ€“Novembro",
        estimatedBudget: `${budgetTag} Â· ~R$ 5.400â€“7.500/pessoa (${days} dias)`,
        howToGetThere: `Deslocamento de ${origin} atÃ© GIG/GRU + voo direto para Santiago (SCL, ~4h30).`,
        transportEstimate:
          "Passagem aÃ©rea ida e volta ~R$ 1.650â€“2.450/pessoa",
        budgetBreakdown: {
          transport: "R$ 1.850â€“2.700/pessoa (voo + transfers/vinÃ­colas)",
          lodging: `R$ ${Math.max(1, days - 1) * 620}â€“${Math.max(1, days - 1) * 900} (hotel 4â˜…â€“5â˜… em Providencia/Las Condes)`,
          foodAndActivities: `R$ ${days * 340}â€“${days * 480} (vinÃ­colas, alta gastronomia e cordilheira)`,
          totalPerPerson: `~R$ 5.400â€“7.500/pessoa (${days} dias)`,
        },
        concreteActivities: [
          {
            name: "Cerro San CristÃ³bal & TelefÃ©rico",
            description:
              "Subida panorÃ¢mica de telefÃ©rico sobre o Parque Metropolitano com vista de 360Â° da Cordilheira dos Andes.",
            estimatedCost: "~R$ 50/pessoa",
            mapsQuery: "TelefÃ©rico de Santiago, Cerro San CristÃ³bal, Chile",
          },
          {
            name: "VinÃ­colas do Vale de Casablanca (Casas del Bosque / Emiliana)",
            description:
              "Passeio de dia inteiro com degustaÃ§Ã£o harmonizada e almoÃ§o entre vinhedos de Sauvignon Blanc e Pinot Noir.",
            estimatedCost: "~R$ 260â€“420/pessoa",
            mapsQuery: "ViÃ±a Casas del Bosque, Casablanca, Chile",
          },
          {
            name: "Sky Costanera & Bairro Lastarria",
            description:
              "Mirante mais alto da AmÃ©rica do Sul no pÃ´r do sol seguido de jantar autoral no boÃªmio bairro Lastarria.",
            estimatedCost: "Mirante ~R$ 110 Â· Jantar ~R$ 180",
            mapsQuery: "Sky Costanera, Providencia, Santiago, Chile",
          },
          {
            name: "Museu Chileno de Arte PrÃ©-Colombiana & Plaza de Armas",
            description:
              "Acervo de referÃªncia internacional sobre culturas andinas em prÃ©dio neoclÃ¡ssico no centro histÃ³rico.",
            estimatedCost: "~R$ 65/pessoa",
            mapsQuery: "Museo Chileno de Arte Precolombino, Santiago, Chile",
          },
        ],
        justification: `ExperiÃªncia internacional sofisticada unindo Andes, vinÃ­colas premiadas e excelente infraestrutura em ${days} dias. ${transitNote}`,
        personaHighlights:
          "Enogastronomia de alto padrÃ£o, fotografia com a Cordilheira ao fundo e museus impecÃ¡veis.",
        mobilityFit:
          "MetrÃ´ moderno, telefÃ©rico acessÃ­vel e transfers privativos confortÃ¡veis para vinÃ­colas e montanha.",
      },
      {
        destination: "Mendoza (Rota dos Vinhos & Andes)",
        country: "Argentina",
        bestDates:
          input.constraints.preferredSeason ||
          "MarÃ§oâ€“Maio (cores de outono) ou Outubroâ€“Novembro",
        estimatedBudget: `${budgetTag} Â· ~R$ 5.800â€“8.200/pessoa (${days} dias)`,
        howToGetThere: `Deslocamento de ${origin} atÃ© GIG/GRU + voo para Mendoza (MDZ, ~4h15 direto ou conexÃ£o rÃ¡pida em AEP).`,
        transportEstimate:
          "Passagem aÃ©rea ida e volta ~R$ 1.900â€“2.800/pessoa",
        budgetBreakdown: {
          transport: "R$ 2.150â€“3.100/pessoa (voo + motorista/carro nas bodegas)",
          lodging: `R$ ${Math.max(1, days - 1) * 700}â€“${Math.max(1, days - 1) * 1050} (hotel boutique ou lodge em vinhedo)`,
          foodAndActivities: `R$ ${days * 380}â€“${days * 550} (menus harmonizados em bodegas)`,
          totalPerPerson: `~R$ 5.800â€“8.200/pessoa (${days} dias)`,
        },
        concreteActivities: [
          {
            name: "Bodega Catena Zapata (LujÃ¡n de Cuyo)",
            description:
              "Arquitetura em forma de pirÃ¢mide maia cercada pelos Andes com degustaÃ§Ã£o de Malbecs icÃ´nicos.",
            estimatedCost: "~R$ 280â€“450/pessoa (reservar antes)",
            mapsQuery: "Bodega Catena Zapata, LujÃ¡n de Cuyo, Mendoza, Argentina",
          },
          {
            name: "Valle de Uco â€” Bodega Zuccardi / Piedra Infinita",
            description:
              "Eleita repetidamente melhor vinÃ­cola do mundo, com almoÃ§o de passos diante dos picos nevados.",
            estimatedCost: "~R$ 420â€“620/pessoa",
            mapsQuery: "Zuccardi Valle de Uco, Mendoza, Argentina",
          },
          {
            name: "Parque General San MartÃ­n & Avenida ArÃ­stides",
            description:
              "Caminhada tranquila entre alamedas centenÃ¡rias e cafÃ©s sofisticados no coraÃ§Ã£o arborizado de Mendoza.",
            estimatedCost: "Gratuito",
            mapsQuery: "Parque General San MartÃ­n, Mendoza, Argentina",
          },
          {
            name: "Alta Montanha â€” Embalse Potrerillos",
            description:
              "Lago turquesa encravado nos Andes a ~1h de carro/transfer, com paradas fotogrÃ¡ficas de tirar o fÃ´lego.",
            estimatedCost: "Gratuito (passeio/carro ~R$ 220)",
            mapsQuery: "Dique Potrerillos, Mendoza, Argentina",
          },
        ],
        justification: `Viagem de conforto e alta gastronomia entre vinhedos cinematogrÃ¡ficos e os Andes, perfeita para ${days} dias sem pressa. ${transitNote}`,
        personaHighlights:
          "Arquitetura contemporÃ¢nea em vinÃ­colas, gastronomia premiada e paisagens andinas tranquilas.",
        mobilityFit:
          "Cidade plana e visitas Ã s bodegas feitas com total conforto de carro ou motorista particular.",
      },
      {
        destination: "Lisboa & Porto",
        country: "Portugal",
        bestDates:
          input.constraints.preferredSeason ||
          "Maioâ€“Junho ou Setembroâ€“Outubro (dias longos e temperaturas amenas)",
        estimatedBudget: `${budgetTag} Â· ~R$ 7.800â€“11.200/pessoa (${days} dias)`,
        howToGetThere: `Deslocamento de ${origin} atÃ© GIG/CNF + voo direto para Lisboa (LIS, ~9h30) + trem Alfa Pendular para o Porto (2h50).`,
        transportEstimate:
          "Passagem aÃ©rea ida e volta ~R$ 3.900â€“5.400/pessoa + trem Lisboaâ€“Porto ~R$ 160",
        budgetBreakdown: {
          transport: "R$ 4.100â€“5.600/pessoa (voo + trem)",
          lodging: `R$ ${Math.max(1, days - 1) * 650}â€“${Math.max(1, days - 1) * 950} (hotel 4â˜… central)`,
          foodAndActivities: `R$ ${days * 360}â€“${days * 500} (gastronomia portuguesa, museus e Douro)`,
          totalPerPerson: `~R$ 7.800â€“11.200/pessoa (${days} dias)`,
        },
        concreteActivities: [
          {
            name: "Mosteiro dos JerÃ³nimos & PastÃ©is de BelÃ©m (Lisboa)",
            description:
              "PatrimÃ´nio manuelino da UNESCO seguido pela confeitaria centenÃ¡ria de 1837 a 3 minutos a pÃ©.",
            estimatedCost: "Mosteiro ~R$ 75 Â· Pastel ~R$ 10",
            mapsQuery: "Mosteiro dos JerÃ³nimos, Lisboa, Portugal",
          },
          {
            name: "LX Factory & Miradouro de Santa Luzia",
            description:
              "Polo criativo com a icÃ´nica Livraria Ler Devagar + mirante de azulejos sobre Alfama e o Tejo.",
            estimatedCost: "Gratuito",
            mapsQuery: "LX Factory, Lisboa, Portugal",
          },
          {
            name: "Livraria Lello & Ribeira do Porto",
            description:
              "Escadaria neogÃ³tica famosa no mundo todo e passeio pela orla histÃ³rica junto Ã  Ponte Dom LuÃ­s I.",
            estimatedCost: "Lello ~R$ 50 (abatido em livro)",
            mapsQuery: "Livraria Lello, Porto, Portugal",
          },
          {
            name: "Caves de Vinho do Porto em Vila Nova de Gaia",
            description:
              "Visita guiada com degustaÃ§Ã£o nas caves histÃ³ricas (Graham's ou Taylor's) com vista para o Porto.",
            estimatedCost: "~R$ 130â€“190/pessoa",
            mapsQuery: "Graham's Port Lodge, Vila Nova de Gaia, Portugal",
          },
        ],
        justification: `ClÃ¡ssico europeu de altÃ­ssimo conforto, sem barreira de idioma, gastronomia memorÃ¡vel e ligaÃ§Ã£o rÃ¡pida por trem em ${days} dias. ${transitNote}`,
        personaHighlights:
          "Livrarias histÃ³ricas, azulejos, mirantes fotogÃªnicos, cafÃ©s centenÃ¡rios e vinhos portugueses.",
        mobilityFit:
          "Transporte pÃºblico excelente e Uber barato para contornar ladeiras em Lisboa e no Porto.",
      },
    ];
}
