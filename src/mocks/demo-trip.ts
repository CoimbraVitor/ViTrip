import type { DemoTripBundle } from "@/domain/demo";

/**
 * 100% fictitious demo fixture for zero-token exploration ("Ver Demonstração").
 * Real Lisbon & Sintra coordinates are used for authentic Leaflet mapping.
 */
export const DEMO_TRIP_BUNDLE: DemoTripBundle = {
  summary: {
    aboutDestination:
      "Lisboa e Sintra reúnem luz atlântica, azulejos centenários, cafés literários e palácios na serra — tudo em uma escala acolhedora onde caminhar devagar e observar os bairros faz parte da experiência.",
    whatYouWillDo:
      "Em 4 dias, você percorre a Baixa e o Chiado em ritmo plano, explora a história marítima em Belém, sobe de trem até os jardins e palácios de Sintra e fecha com Alfama e cafés tradicionais, sempre com almoços, cafés e jantares autênticos perto de cada parada.",
    whyDoIt:
      "A ordem dos bairros evita subidas cansativas e zigue-zague entre regiões distantes, reserva Belém e Sintra para os horários de menor fila e equilibra arquitetura fotogênica com gastronomia portuguesa fora das armadilhas turísticas.",
  },
  trip: {
    id: "demo-lisboa-4d",
    userId: "demo-user",
    title: "Lisboa e Sintra, 4 dias",
    destination: "Lisboa & Sintra",
    country: "Portugal",
    startDate: "2026-09-12",
    endDate: "2026-09-15",
    status: "confirmed",
    insuranceProvider: "Atlântico Seguro Viagem (Demo)",
    insurancePolicyNumber: "DEMO-EU-904218",
    insurancePhone: "+351 21 000 0000",
    agencyName: "Horizonte Viagens (Fictícia)",
    agencyContact: "Camila Ferreira (Consultora Demo)",
    agencyPhone: "+55 11 90000-0000",
    notes:
      "Roteiro equilibrado entre fotografia urbana, história literária e deslocamentos confortáveis com pouco esforço em ladeiras.",
    createdAt: "2026-06-01T12:00:00Z",
    hotelOptions: [
      {
        id: "demo-hotel-b",
        tripId: "demo-lisboa-4d",
        optionLabel: "A",
        hotelName: "Hotel Chiado Terraço & Jardim",
        city: "Lisboa",
        stayGroup: "city:lisboa",
        address: "Rua Garrett, 54, Chiado, 1200-204 Lisboa",
        latitude: 38.7106,
        longitude: -9.1411,
        checkIn: "2026-09-12",
        checkOut: "2026-09-14",
        priceTotal: null,
        currency: "EUR",
        mealPlan: "Café da manhã completo",
        notes:
          "Elevador amplo, acesso plano ao metrô Baixa-Chiado e cercado de cafés históricos.",
        isSelected: true,
      },
      {
        id: "demo-hotel-c",
        tripId: "demo-lisboa-4d",
        optionLabel: "B",
        hotelName: "Tivoli Palácio de Seteais",
        city: "Sintra",
        stayGroup: "city:sintra",
        address: "Rua Barbosa du Bocage, 8, 2710-517 Sintra",
        latitude: 38.7966,
        longitude: -9.4017,
        checkIn: "2026-09-14",
        checkOut: "2026-09-15",
        priceTotal: null,
        currency: "EUR",
        mealPlan: "Café da manhã completo",
        notes:
          "Vista panorâmica da serra com acesso fácil de carro/táxi aos palácios.",
        isSelected: true,
      },
    ],
    flights: [
      {
        id: "demo-flight-out",
        tripId: "demo-lisboa-4d",
        direction: "outbound",
        airline: "TAP Air Portugal",
        flightNumber: "TP 082",
        departureAirport: "GRU",
        arrivalAirport: "LIS",
        departureAt: "11/09 16:40",
        arrivalAt: "12/09 06:25",
        baggageAllowance: "1 mala despachada 23 kg + 1 mão 10 kg",
        bookingReference: "DEMO82",
      },
      {
        id: "demo-flight-ret",
        tripId: "demo-lisboa-4d",
        direction: "return",
        airline: "TAP Air Portugal",
        flightNumber: "TP 083",
        departureAirport: "LIS",
        arrivalAirport: "GRU",
        departureAt: "15/09 23:30",
        arrivalAt: "16/09 05:25",
        baggageAllowance: "1 mala despachada 23 kg + 1 mão 10 kg",
        bookingReference: "DEMO83",
      },
    ],
  },
  travelers: [
    {
      id: "demo-traveler-lucas",
      name: "Lucas",
      age: 28,
      professionInterests: "Fotografia urbana, gastronomia local e mirantes no pôr do sol",
      mobilityLevel: "high",
      mobilityNotes: "Sem restrições físicas; topa caminhadas longas.",
      dietaryPreferences: "Sem restrições; adora tascas tradicionais e cafés especiais.",
    },
    {
      id: "demo-traveler-helena",
      name: "Helena",
      age: 58,
      professionInterests: "Psicóloga; paixão por história, literatura e cafés centenários",
      mobilityLevel: "low_effort",
      mobilityNotes: "Evitar escadarias longas e subidas íngremes; priorizar elevadores/elétricos.",
      dietaryPreferences: "Prefere peixes, frutos do mar e jantares leves.",
    },
  ],
  alerts: [
    {
      id: "demo-alert-alfama",
      category: "mobility",
      severity: "warning",
      title: "Subidas íngremes em Alfama e Castelo de São Jorge",
      description:
        "O trajeto a pé da Baixa até o Castelo de São Jorge possui inclinação forte e calçamento irregular de paralelepípedos, desconfortável para Helena (58 anos).",
      recommendation:
        "Suba gratuitamente pelos Elevadores da Baixa (Rua dos Fanqueiros) + Elevador do Castelo, ou peça um Uber até o Largo do Chão do Loureiro e desça caminhando com calma.",
      sourceLabel: "Perfil de mobilidade (exemplo)",
    },
    {
      id: "demo-alert-persona",
      category: "persona",
      severity: "info",
      title: "Parada temática sugerida para Helena (Psicologia & Literatura)",
      description:
        "A poucos metros do Hotel Chiado Terraço fica o Café A Brasileira, ponto de encontro de Fernando Pessoa e ótimo gancho sobre subjetividade e heterônimos.",
      recommendation:
        "Incluir café da manhã tardio no Chiado e visita à Casa Fernando Pessoa no Dia 4 (acesso 100% plano por táxi/elétrico).",
      sourceLabel: "Interesses dos viajantes (exemplo)",
    },
    {
      id: "demo-alert-sintra",
      category: "seasonal",
      severity: "warning",
      title: "Horário marcado obrigatório no Palácio da Pena (Setembro)",
      description:
        "Em setembro há alta procura em Sintra e bilhetes presenciais costumam esgotar antes das 11h. A subida a pé da vila até o palácio leva ~50 min em ladeira forte.",
      recommendation:
        "Reserve o slot das 09h30 online e utilize o ônibus circular 434 na saída da estação de trem de Sintra.",
      sourceLabel: "Verificação sazonal (exemplo)",
    },
  ],
  days: [
    {
      dayNumber: 1,
      date: "2026-09-12",
      title: "Baixa, Chiado & Pôr do Sol no Tejo",
      summary: "Chegada leve e plana pelo coração histórico de Lisboa, sem escadarias.",
      sources: [
        { title: "Wikivoyage · Lisboa", url: "https://pt.wikivoyage.org/wiki/Lisboa" },
        { title: "Wikipédia · Praça do Comércio", url: "https://pt.wikipedia.org/wiki/Pra%C3%A7a_do_Com%C3%A9rcio" },
        { title: "Wikipédia · Convento do Carmo", url: "https://pt.wikipedia.org/wiki/Convento_do_Carmo_(Lisboa)" },
      ],
      attractions: [
        {
          id: "demo-attr-comercio",
          orderIndex: 1,
          name: "Praça do Comércio & Arco da Rua Augusta",
          description:
            "Antigo porto real voltado para o rio Tejo, totalmente plano e cercado por arcadas amarelas fotogênicas. Reserve cerca de 1h30 para atravessar a praça, observar o Cais das Colunas e subir de elevador ao mirante do Arco. Dica prática: chegue antes das 10h para luz lateral suave e fila mínima no elevador.",
          bestTimeToVisit: "Manhã · 09h30 às 11h00 (luz lateral ideal para fotos)",
          curiosities:
            "Reconstruída pelo Marquês de Pombal após o grande terremoto de 1755 com um dos primeiros projetos antissísmicos da Europa.",
          physicalEffortWarning: null,
          transportTip: "A pé · ~8 min em descida suave saindo do Hotel Chiado",
          visited: false,
          latitude: 38.7075,
          longitude: -9.1364,
          address: "Praça do Comércio, 1100-148 Lisboa",
          imageUrl:
            "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/Aerial_view_of_Pra%C3%A7a_do_Com%C3%A9rcio_and_Baixa_Pombalina_%28cropped_and_retouched%29.jpg/960px-Aerial_view_of_Pra%C3%A7a_do_Com%C3%A9rcio_and_Baixa_Pombalina_%28cropped_and_retouched%29.jpg",
          imageAttribution: "Wikimedia Commons · Praça do Comércio",
          personaMatch: "Perfeito para Lucas (fotografia urbana com luz lateral nas arcadas) e 100% plano para Helena.",
          diningOptions: [
            {
              id: "demo-food-1",
              name: "Bifanas do Afonso",
              category: "fast_food",
              specialty:
                "Bifana de porco marinada no alho e vinho branco no papo-seco quente, com mostarda da casa",
              whyRecommended:
                "Balcão lisboeta tradicional na Rua da Madalena frequentado por moradores há décadas, onde a carne cozinha lentamente no molho temperado e sai direto da panela para o pão.",
              priceRange: "€",
              walkingMinutes: 6,
              latitude: 38.7128,
              longitude: -9.1361,
              address: "Rua da Madalena, 146, Lisboa",
            },
            {
              id: "demo-food-2",
              name: "Taberna da Baixa",
              category: "cost_benefit",
              specialty:
                "Bacalhau à Brás cremoso com azeitonas pretas e pataniscas de bacalhau com arroz de feijão",
              whyRecommended:
                "Cozinha caseira portuguesa com receitas clássicas preparadas em pequenas fornadas diárias, mantendo preços justos e porções generosas longe das armadilhas turísticas da Baixa.",
              priceRange: "€€",
              walkingMinutes: 5,
              latitude: 38.7102,
              longitude: -9.1355,
              address: "Rua dos Correeiros, 52, Lisboa",
            },
            {
              id: "demo-food-3",
              name: "Martinho da Arcada",
              category: "must_try",
              specialty:
                "Bacalhau à lagareiro regado em azeite português quente e pudim abade de Priscos",
              whyRecommended:
                "Café e restaurante mais antigo de Lisboa em atividade desde 1782 sob as arcadas da Praça do Comércio, preservando a mesa histórica onde Fernando Pessoa escrevia e encontrava amigos.",
              priceRange: "€€€",
              walkingMinutes: 1,
              latitude: 38.7082,
              longitude: -9.1359,
              address: "Praça do Comércio, 3, Lisboa",
            },
          ],
        },
        {
          id: "demo-attr-carmo",
          orderIndex: 2,
          name: "Convento do Carmo & Largo do Carmo",
          description:
            "Ruínas góticas a céu aberto preservadas desde o terremoto de 1755, formando um dos cenários mais silenciosos e poéticos de Lisboa. Reserve cerca de 1h15 para visitar o museu arqueológico interno e descansar à sombra dos jacarandás no largo. Dica prática: acesse pelo topo do Chiado para evitar a fila do Elevador de Santa Justa.",
          bestTimeToVisit: "Manhã · 11h15 às 12h30",
          curiosities:
            "A abóbada principal desabou exatamente na manhã de Todos os Santos em 1755 e jamais foi reconstruída, virando símbolo da resiliência lisboeta.",
          physicalEffortWarning: null,
          transportTip: "Metrô Baixa-Chiado (saída Largo do Chiado) ou Uber · ~6 min",
          visited: false,
          latitude: 38.7121,
          longitude: -9.1402,
          address: "Largo do Carmo, 1200-092 Lisboa",
          imageUrl:
            "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/Nave_of_Igreja_do_Convento_do_Carmo_%28Lisbon%29_81.jpg/960px-Nave_of_Igreja_do_Convento_do_Carmo_%28Lisbon%29_81.jpg",
          imageAttribution: "Wikimedia Commons · Convento do Carmo (Lisboa)",
          personaMatch: "Arcos góticos contra o céu aberto (fotografia para Lucas) + silêncio histórico ideal para Helena.",
          diningOptions: [],
        },
        {
          id: "demo-attr-brasileira",
          orderIndex: 3,
          name: "Chiado & Café A Brasileira",
          description:
            "Bairro literário ao lado do hotel selecionado, reunindo o icônico Café A Brasileira, a Livraria Bertrand (1732) e galerias elegantes. Separe cerca de 1h45 para um café sem pressa, garimpo de livros e pausa estratégica. Dica prática: peça o carimbo oficial da livraria mais antiga do mundo na folha de rosto de qualquer livro comprado.",
          bestTimeToVisit: "Tarde · 15h00 às 16h45",
          curiosities:
            "A Livraria Bertrand, a 90 metros dali, detém o recorde Guinness de livraria em funcionamento mais antiga do mundo.",
          physicalEffortWarning: null,
          transportTip: "A pé · ~4 min em trecho plano pelo Largo do Chiado",
          visited: false,
          latitude: 38.7106,
          longitude: -9.1421,
          address: "Rua Garrett, 120, Lisboa",
          diningOptions: [
            {
              id: "demo-food-4",
              name: "Manteigaria Chiado",
              category: "fast_food",
              specialty:
                "Pastel de nata de massa folhada estaladiça com canela acompanhado de bica (espresso)",
              whyRecommended:
                "Fábrica envidraçada instalada em uma antiga ourivesaria do Chiado onde se acompanha o preparo manual dos pastéis e o toque do sino anuncia cada fornada quente.",
              priceRange: "€",
              walkingMinutes: 2,
              latitude: 38.7108,
              longitude: -9.1433,
              address: "Rua do Loreto, 2, Lisboa",
            },
            {
              id: "demo-food-5",
              name: "A Provinciana",
              category: "cost_benefit",
              specialty:
                "Sardinhas ou robalo grelhados no carvão com batata cozida e salada de pimentos",
              whyRecommended:
                "Tasca familiar escondida na Travessa do Forno com grelha a carvão aparente e clientela fixa de lisboetas, famosa pelo peixe fresco do dia e serviço direto.",
              priceRange: "€€",
              walkingMinutes: 7,
              latitude: 38.7147,
              longitude: -9.1404,
              address: "Travessa do Forno, 23, Lisboa",
            },
            {
              id: "demo-food-6",
              name: "Taberna da Rua das Flores",
              category: "must_try",
              specialty:
                "Choco frito crocante, muxama de atum com amêndoas e pratos sazonais escritos na lousa do dia",
              whyRecommended:
                "Tasca comandada pelo chef André Magalhães que resgata receitas regionais portuguesas raras com pequenos fornecedores locais e cardápio renovado diariamente.",
              priceRange: "€€€",
              walkingMinutes: 4,
              latitude: 38.7091,
              longitude: -9.1436,
              address: "Rua das Flores, 103, Lisboa",
            },
          ],
        },
        {
          id: "demo-attr-ribeira",
          orderIndex: 4,
          name: "Cais das Colunas & Ribeira das Naus (Pôr do Sol)",
          description:
            "Calçadão totalmente plano à beira do Tejo, com espreguiçadeiras voltadas para a Ponte 25 de Abril e atmosfera descontraída ao entardecer. Reserve cerca de 1h15 para curtir a luz dourada refletindo no rio antes de seguir para o jantar no Chiado. Dica prática: leve um agasalho leve porque a brisa do estuário refresca logo após o pôr do sol.",
          bestTimeToVisit: "Noite · 18h15 às 19h30 (pôr do sol na orla)",
          curiosities:
            "Aqui funcionavam os estaleiros onde foram construídas muitas das caravelas dos Descobrimentos portugueses.",
          physicalEffortWarning: null,
          transportTip: "A pé · ~7 min descendo pela Rua do Alecrim",
          visited: false,
          latitude: 38.7064,
          longitude: -9.1404,
          address: "Av. Ribeira das Naus, 1200-148 Lisboa",
          diningOptions: [],
        },
      ],
    },
    {
      dayNumber: 2,
      date: "2026-09-13",
      title: "Alfama Inteligente (Com Elevadores) & Castelo",
      summary: "Vistas panorâmicas subindo de elevador/Uber e descendo com tranquilidade.",
      sources: [
        { title: "Wikivoyage · Lisboa", url: "https://pt.wikivoyage.org/wiki/Lisboa" },
        { title: "Wikipédia · Castelo de São Jorge", url: "https://pt.wikipedia.org/wiki/Castelo_de_S%C3%A3o_Jorge" },
      ],
      attractions: [
        {
          id: "demo-attr-castelo",
          orderIndex: 1,
          name: "Castelo de São Jorge & Miradouro de Santa Luzia",
          description:
            "Fortaleza moura do século XI com muralhas caminháveis e vista 360° sobre os telhados vermelhos de Lisboa e o rio Tejo. Reserve cerca de 2h para explorar o núcleo arqueológico e depois descer com calma até o painel de azulejos de Santa Luzia. Dica prática: compre o bilhete online para evitar 30 min de fila na bilheteria.",
          bestTimeToVisit: "Manhã · 09h00 às 11h00 (antes das excursões)",
          curiosities:
            "As ruínas do núcleo arqueológico mostram vestígios fenícios, romanos e islâmicos no mesmo terreno.",
          physicalEffortWarning:
            "Atenção Helena: suba via Elevador da Baixa + Elevador do Castelo ou Uber até a portaria para evitar 15 min de ladeira íngreme.",
          transportTip: "Uber/Táxi · ~10 min até a portaria ou Elevadores da Baixa",
          visited: false,
          latitude: 38.7139,
          longitude: -9.1334,
          address: "R. de Santa Cruz do Castelo, 1100-129 Lisboa",
          imageUrl:
            "https://upload.wikimedia.org/wikipedia/commons/3/37/Castelo_Sao_Jorge_Lisboa_1.JPG",
          imageAttribution: "Wikimedia Commons · Castelo de São Jorge",
          personaMatch: "Panorama 360° de Lisboa para fotografia (Lucas) com subida acessível via elevadores para Helena.",
          diningOptions: [
            {
              id: "demo-food-7",
              name: "Fábrica da Nata (Praça dos Restauradores)",
              category: "fast_food",
              specialty:
                "Pastel de nata recém-assado, empada de galinha portuguesa e galão cremoso",
              whyRecommended:
                "Confeitaria de salão amplo com vitrais e produção à vista nos Restauradores, mantendo fornadas constantes de massa folhada leve desde o início da manhã.",
              priceRange: "€",
              walkingMinutes: 8,
              latitude: 38.7155,
              longitude: -9.1419,
              address: "Praça dos Restauradores, 62, Lisboa",
            },
            {
              id: "demo-food-8",
              name: "Prado Mercearia",
              category: "cost_benefit",
              specialty:
                "Tosta de pão de fermentação lenta com queijo da Serra da Estrela, conservas artesanais e taça de vinho natural português",
              whyRecommended:
                "Mercearia gastronômica irmã do restaurante Prado que garimpa queijos, azeites, pães e vinhos de pequenos produtores independentes de todo Portugal.",
              priceRange: "€€",
              walkingMinutes: 7,
              latitude: 38.7103,
              longitude: -9.1342,
              address: "Rua das Pedras Negras, 35, Lisboa",
            },
            {
              id: "demo-food-9",
              name: "Casa do Alentejo / Chapitô à Mesa",
              category: "must_try",
              specialty:
                "Polvo à lagareiro assado no forno, bochechas de porco preto e mousse de chocolate com flor de sal",
              whyRecommended:
                "Restaurante instalado dentro da escola de artes circenses Chapitô na encosta do Castelo, com salão envidraçado debruçado sobre o Tejo e receita que ajuda a financiar projetos culturais.",
              priceRange: "€€€",
              walkingMinutes: 5,
              latitude: 38.7125,
              longitude: -9.1346,
              address: "Costa do Castelo, 7, Lisboa",
            },
          ],
        },
      ],
    },
    {
      dayNumber: 3,
      date: "2026-09-14",
      title: "Bate-Volta a Sintra (Palácio da Pena & Quinta da Regaleira)",
      summary: "Trem direto da Estação Rossio + ônibus circular 434 sem subidas pesadas.",
      sources: [
        { title: "Wikivoyage · Sintra", url: "https://pt.wikivoyage.org/wiki/Sintra" },
        { title: "Wikipédia · Palácio Nacional da Pena", url: "https://pt.wikipedia.org/wiki/Pal%C3%A1cio_Nacional_da_Pena" },
      ],
      attractions: [
        {
          id: "demo-attr-pena",
          orderIndex: 1,
          name: "Palácio Nacional da Pena",
          description:
            "Ícone romântico colorido no topo da Serra de Sintra cercado por um parque botânico centenário com lagos e mirantes. Reserve cerca de 2h30 entre os salões reais preservados e os terraços externos. Dica prática: chegue no primeiro horário agendado para fotografar os arcos amarelos sem multidão.",
          bestTimeToVisit: "Manhã · 09h30 às 12h00 (primeiro horário agendado)",
          curiosities:
            "Combina estilos neogótico, neomanuelino e neoislâmico em um antigo mosteiro do século XVI.",
          physicalEffortWarning:
            "Use o transfer interno da portaria até a entrada do palácio (rampa curta e íngreme).",
          transportTip: "Ônibus circular 434 ou táxi local · ~12 min do hotel em Sintra",
          visited: false,
          latitude: 38.7876,
          longitude: -9.3906,
          address: "Estrada da Pena, 2710-609 Sintra",
          imageUrl:
            "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3e/Sintra_-_Palacio_da_Pena_%2820332995770%29.jpg/960px-Sintra_-_Palacio_da_Pena_%2820332995770%29.jpg",
          imageAttribution: "Wikimedia Commons · Palácio Nacional da Pena",
          personaMatch: "Paleta romântica e neblina na serra para fotografia autoral (Lucas) com transfer interno para Helena.",
          diningOptions: [
            {
              id: "demo-food-10",
              name: "Casa Piriquita",
              category: "fast_food",
              specialty:
                "Travesseiro de Sintra folhado com creme de ovos e amêndoa servido morno e queijada tradicional",
              whyRecommended:
                "Pastelaria familiar fundada em 1862 no centro histórico de Sintra, criadora da receita original do travesseiro mantida em segredo há cinco gerações.",
              priceRange: "€",
              walkingMinutes: 5,
              latitude: 38.7975,
              longitude: -9.3907,
              address: "Rua das Padarias, 1, Sintra",
            },
            {
              id: "demo-food-11",
              name: "Tascantiga",
              category: "cost_benefit",
              specialty:
                "Prego no bolo do caco com manteiga de alho, tábuas de enchidos serranos e croquetes de alheira",
              whyRecommended:
                "Casa de petiscos instalada em um sobrado tradicional de Sintra que reinterpreta tapas portuguesas com ingredientes sazonais em ambiente acolhedor.",
              priceRange: "€€",
              walkingMinutes: 6,
              latitude: 38.7982,
              longitude: -9.3901,
              address: "Escadinhas da Fonte da Pipa, 2, Sintra",
            },
            {
              id: "demo-food-12",
              name: "Incomum by Luís Santos",
              category: "fine_dining",
              specialty:
                "Lombo de bacalhau confitado com purê de grão, arroz de pato crocante e menu degustação sazonal",
              whyRecommended:
                "Cozinha autoral comandada pelo chef Luís Santos que une técnica contemporânea e ingredientes portugueses frescos em salão sereno e intimista de Sintra.",
              priceRange: "€€€€",
              walkingMinutes: 3,
              latitude: 38.7991,
              longitude: -9.3863,
              address: "Rua Dr. Alfredo da Costa, 22, Sintra",
            },
          ],
        },
      ],
    },
    {
      dayNumber: 4,
      date: "2026-09-15",
      title: "Belém, Casa Fernando Pessoa & Despedida",
      summary: "Manhã monumental plana à beira do Tejo e tarde literária antes do voo.",
      sources: [
        { title: "Wikivoyage · Lisboa", url: "https://pt.wikivoyage.org/wiki/Lisboa" },
        { title: "Wikipédia · Mosteiro dos Jerónimos", url: "https://pt.wikipedia.org/wiki/Mosteiro_dos_Jer%C3%B3nimos" },
      ],
      attractions: [
        {
          id: "demo-attr-belem",
          orderIndex: 1,
          name: "Mosteiro dos Jerónimos & Torre de Belém",
          description:
            "Conjunto monumental patrimônio da UNESCO totalmente plano com claustros esculpidos em pedra calcária e jardins abertos à beira-rio. Reserve cerca de 2h30 somando o mosteiro, a caminhada pelo jardim e a parada fotográfica na Torre de Belém. Dica prática: entre pela igreja primeiro (gratuita) e depois visite o claustro com ingresso pré-comprado.",
          bestTimeToVisit: "Manhã · 09h30 às 12h00",
          curiosities:
            "Financiado com o imposto sobre as especiarias trazidas da Índia no século XVI.",
          physicalEffortWarning: null,
          transportTip: "Elétrico 15E na Praça da Figueira ou Uber · ~18 min",
          visited: false,
          latitude: 38.6979,
          longitude: -9.2067,
          address: "Praça do Império, 1400-206 Lisboa",
          imageUrl:
            "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/1502_legte_K%C3%B6nig_Manuel_I._den_Grundstein_f%C3%BCr_das_Hieronymus_Kloster_in_Lissabon._06.jpg/960px-1502_legte_K%C3%B6nig_Manuel_I._den_Grundstein_f%C3%BCr_das_Hieronymus_Kloster_in_Lissabon._06.jpg",
          imageAttribution: "Wikimedia Commons · Mosteiro dos Jerónimos",
          personaMatch: "Claustro manuelino esculpido para fotografia de detalhe (Lucas) em terreno 100% plano (Helena).",
          diningOptions: [
            {
              id: "demo-food-13",
              name: "Pastéis de Belém",
              category: "fast_food",
              specialty:
                "Pastel de Belém original servido quente com açúcar de confeiteiro e canela",
              whyRecommended:
                "Confeitaria histórica aberta em 1837 que produz a receita conventual secreta dos monges dos Jerónimos na Oficina do Segredo, com salões forrados de azulejos azuis.",
              priceRange: "€",
              walkingMinutes: 3,
              latitude: 38.6975,
              longitude: -9.2032,
              address: "Rua de Belém, 84-92, Lisboa",
            },
            {
              id: "demo-food-14",
              name: "O Prado de Belém",
              category: "cost_benefit",
              specialty:
                "Arroz malandrinho de marisco na panela e robalo fresco grelhado no carvão",
              whyRecommended:
                "Restaurante de vizinhança em Belém frequentado por moradores locais, reconhecido pela frescura dos peixes comprados diariamente na lota e pelo tempero português tradicional.",
              priceRange: "€€",
              walkingMinutes: 5,
              latitude: 38.6971,
              longitude: -9.2015,
              address: "Rua Vieira Portuense, 48, Lisboa",
            },
            {
              id: "demo-food-15",
              name: "Feitoria / Nunes Real Marisqueira",
              category: "fine_dining",
              specialty:
                "Amêijoas à Bulhão Pato, arroz de lavagante e sapateira recheada",
              whyRecommended:
                "Marisqueira clássica de Belém em atividade desde 1991 com viveiros próprios de crustáceos e peixes da costa atlântica preparados no ponto exato.",
              priceRange: "€€€€",
              walkingMinutes: 6,
              latitude: 38.6989,
              longitude: -9.2008,
              address: "Rua Bartolomeu Dias, 120, Lisboa",
            },
          ],
        },
      ],
    },
  ],
};
