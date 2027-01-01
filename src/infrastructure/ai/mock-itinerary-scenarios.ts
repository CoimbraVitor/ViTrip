import type {
  GenerateItineraryInput,
  GeneratedAttractionDraft,
  GeneratedItineraryBundle,
  GeneratedItineraryDayDraft,
} from "@/domain/ai";
import {
  buildItineraryDaySchedules,
  type DayScheduleContext,
} from "@/domain/itinerary-calendar";

function fold(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function buildParisScenario(
  input: GenerateItineraryInput,
  schedules: DayScheduleContext[]
): GeneratedItineraryBundle {
  const dayBlueprints: Array<{
    title: string;
    summary: string;
    attractions: GeneratedAttractionDraft[];
  }> = [
    {
      title: "Torre Eiffel, Champs-Élysées e Arco do Triunfo",
      summary:
        "Bairros da Margem Esquerda e 8º Arrondissement agrupados sem deslocamentos longos.",
      attractions: [
        {
          orderIndex: 1,
          name: "Torre Eiffel",
          description:
            "Suba logo cedo pela manhã para evitar filas longas no Champ de Mars e aproveite a vista de 360 graus sobre o Sena. Reserve cerca de 2h incluindo subida e fotos nos jardins do Trocadéro.",
          bestTimeToVisit: "Manhã · 09h00 às 11h00",
          curiosities:
            "Construída para a Exposição Universal de 1889, a torre cresce até 15 cm no verão devido à dilatação térmica do ferro.",
          physicalEffortWarning: null,
          transportTip: "Metrô linha 6 até Bir-Hakeim ou Trocadéro",
          wikipediaTitle: "Eiffel Tower",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 48.85837,
          longitude: 2.29448,
          address: "Champ de Mars, 5 Av. Anatole France, 75007 Paris",
          diningOptions: [
            {
              name: "Café Constant / Rue Cler",
              category: "cost_benefit",
              specialty:
                "Croque-monsieur gratinado no pão poilâne, terrine de campanha e prato do dia de bistrô",
              whyRecommended:
                "Instalado na Rue Cler, rua-mercado de pedestres repleta de queijarias e padarias desde o século XIX, mantendo cozinha francesa honesta frequentada por moradores do 7º arrondissement.",
              closedDay: "Sem dia fixo (algumas lojas fecham às segundas)",
              reservationTip: "Chegue antes das 12h30 para pegar mesa sem espera.",
              verificationStatus: "verified",
              priceRange: "€€",
              walkingMinutes: 10,
              latitude: 48.8569,
              longitude: 2.3056,
              address: "Rue Cler, 75007 Paris",
            },
          ],
        },
        {
          orderIndex: 2,
          name: "Arco do Triunfo",
          description:
            "Atravesse pela passagem subterrânea da Champs-Élysées e suba ao terraço panorâmico de onde partem as 12 avenidas da Place Charles de Gaulle. Reserve 1h15 para a visita.",
          bestTimeToVisit: "Tarde · 14h30 às 16h00",
          curiosities:
            "A chama eterna sob o arco é reacendida todos os dias às 18h30 em homenagem ao Soldado Desconhecido.",
          physicalEffortWarning:
            "A subida ao terraço tem 284 degraus em espiral (há elevador disponível para mobilidade reduzida).",
          transportTip: "Metrô linha 6 direto até Charles de Gaulle - Étoile (10 min)",
          wikipediaTitle: "Arc de Triomphe",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 48.87379,
          longitude: 2.29503,
          address: "Place Charles de Gaulle, 75008 Paris",
          diningOptions: [
            {
              name: "Le Relais de l'Entrecôte",
              category: "must_try",
              specialty:
                "Entrecôte fatiado com molho secreto de ervas da casa e batatas fritas finas em duas rodadas",
              whyRecommended:
                "Fórmula criada em 1959 com salada de nozes na entrada e apenas um prato principal, célebre pela agilidade do salão e pela receita guardada a sete chaves do molho.",
              closedDay: "Aberto diariamente",
              reservationTip:
                "Não aceita reserva; chegue 20 minutos antes da abertura do jantar (18h45).",
              verificationStatus: "verified",
              priceRange: "€€€",
              walkingMinutes: 9,
              latitude: 48.8689,
              longitude: 2.3042,
              address: "15 Rue Marbeuf, 75008 Paris",
            },
          ],
        },
        {
          orderIndex: 3,
          name: "Jardim das Tulherias e Praça da Concórdia",
          description:
            "Caminhada plana no fim da tarde pelas alamedas arborizadas entre a Concórdia e o Sena com cadeiras clássicas à beira dos lagos. Separe 1h15 para descansar e observar o pôr do sol.",
          bestTimeToVisit: "Fim de tarde · 17h00 às 18h30",
          curiosities:
            "Desenhado por André Le Nôtre no século XVII, o jardim serviu de modelo para parques reais em toda a Europa.",
          physicalEffortWarning: null,
          transportTip: "Metrô linha 1 até Concorde (6 min)",
          wikipediaTitle: "Tuileries Garden",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 48.86349,
          longitude: 2.32749,
          address: "Place de la Concorde, 75001 Paris",
          diningOptions: [
            {
              name: "Angelina Paris (Rivoli)",
              category: "fine_dining",
              specialty:
                "Chocolate quente espesso L'Africain acompanhado da sobremesa Mont-Blanc de merengue, chantilly e creme de castanhas",
              whyRecommended:
                "Salão de chá Belle Époque inaugurado em 1903 com afrescos originais e espelhos dourados, onde Coco Chanel mantinha mesa fixa para o chá da tarde.",
              closedDay: "Aberto diariamente",
              reservationTip: "Reserve online ou prefira o balcão para viagem em horários de pico.",
              verificationStatus: "verified",
              priceRange: "€€€",
              walkingMinutes: 5,
              latitude: 48.8651,
              longitude: 2.3284,
              address: "226 Rue de Rivoli, 75001 Paris",
            },
          ],
        },
      ],
    },
    {
      title: "Museu do Louvre, Île de la Cité e Catedral de Notre-Dame",
      summary:
        "Eixo histórico central no 1º e 4º Arrondissements ligando o Louvre à catedral a pé pelo Sena.",
      attractions: [
        {
          orderIndex: 1,
          name: "Museu do Louvre",
          description:
            "Dedique a manhã às alas Denon e Sully para ver a Mona Lisa, Vitória de Samotrácia e a Galeria de Apolo sem exaustão. Reserve de 2h30 a 3h e entre pelo acesso Carrousel com ingresso agendado.",
          bestTimeToVisit: "Manhã · 09h00 às 12h00 (fechado às terças)",
          curiosities:
            "Antes de virar museu público em 1793, o Louvre foi fortaleza medieval e residência dos reis da França por séculos.",
          physicalEffortWarning: null,
          transportTip: "Metrô linha 1 até Palais Royal - Musée du Louvre",
          wikipediaTitle: "Louvre",
          personaMatch: "Essencial para quem aprecia arte, história e arquitetura",
          verificationStatus: "verified",
          latitude: 48.86061,
          longitude: 2.33764,
          address: "Rue de Rivoli, 75001 Paris",
          diningOptions: [
            {
              name: "Bouillon Chartier (Grands Boulevards)",
              category: "must_try",
              specialty:
                "Confit de canard crocante, escargots na manteiga de alho e profiteroles com calda quente de chocolate",
              whyRecommended:
                "Cantina histórica aberta em 1896 com salão Belle Époque tombado, onde os garçons ainda anotam a conta na toalha de papel e servem clássicos franceses a preço acessível.",
              closedDay: "Aberto diariamente",
              reservationTip:
                "Não aceita reservas; almoce às 11h45 ou jante após 21h para fila curta.",
              verificationStatus: "verified",
              priceRange: "€€",
              walkingMinutes: 14,
              latitude: 48.87185,
              longitude: 2.3431,
              address: "7 Rue du Faubourg Montmartre, 75009 Paris",
            },
          ],
        },
        {
          orderIndex: 2,
          name: "Catedral de Notre-Dame",
          description:
            "Caminhe pelas margens do Sena até a Île de la Cité para visitar a catedral gótica restaurada, observar as gárgulas e explorar os livreiros bouquinistes ao redor. Reserve 1h30.",
          bestTimeToVisit: "Tarde · 14h30 às 16h00",
          curiosities:
            "A placa de bronze no pátio em frente marca o Ponto Zero de onde são medidas todas as distâncias rodoviárias da França.",
          physicalEffortWarning: null,
          transportTip: "A pé · 15 min plano margeando o Sena",
          wikipediaTitle: "Notre-Dame de Paris",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 48.85297,
          longitude: 2.3499,
          address: "6 Parvis Notre-Dame, 75004 Paris",
          diningOptions: [
            {
              name: "L'As du Fallafel",
              category: "fast_food",
              specialty:
                "Pita de falafel crocante com berinjela assada, repolho temperado e molho tahine",
              whyRecommended:
                "Referência da culinária judaica na Rue des Rosiers desde 1979, preparando bolinhos de grão-de-bico fritos na hora com tempero marcante e porção generosa.",
              closedDay: "Fecha aos sábados (Shabat)",
              reservationTip: "Fila anda rápido no balcão para viagem; evite sábado.",
              verificationStatus: "verified",
              priceRange: "€",
              walkingMinutes: 12,
              latitude: 48.85745,
              longitude: 2.35912,
              address: "34 Rue des Rosiers, 75004 Paris",
            },
          ],
        },
        {
          orderIndex: 3,
          name: "Sainte-Chapelle e Le Marais",
          description:
            "Visite os vitrais góticos do século XIII na Sainte-Chapelle e cruze para as praças históricas e galerias do Marais no fim da tarde. Separe 2h no total.",
          bestTimeToVisit: "Tarde · 16h15 às 18h15",
          curiosities:
            "Os 15 vitrais monumentais da capela superior narram mais de mil cenas bíblicas em 15 metros de altura.",
          physicalEffortWarning: null,
          transportTip: "A pé · 6 min a partir da Notre-Dame",
          wikipediaTitle: "Sainte-Chapelle",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 48.85542,
          longitude: 2.34505,
          address: "10 Bd du Palais, 75001 Paris",
          diningOptions: [],
        },
      ],
    },
    {
      title: "Montmartre, Basílica de Sacré-Cœur e Museus da Margem Esquerda",
      summary:
        "Manhã panorâmica em Montmartre com funicular e tarde cultural em Saint-Germain-des-Prés.",
      attractions: [
        {
          orderIndex: 1,
          name: "Basílica de Sacré-Cœur",
          description:
            "Suba pelo funicular de Montmartre para contemplar a fachada de travertino branco e a vista panorâmica de Paris, seguindo depois pela Place du Tertre e ruelas de artistas. Reserve 2h.",
          bestTimeToVisit: "Manhã · 09h30 às 11h30",
          curiosities:
            "A pedra Château-Landon usada na fachada libera calcita com a chuva, mantendo a basílica naturalmente branca.",
          physicalEffortWarning:
            "Use o Funicular de Montmartre (aceita bilhete comum do metrô) para evitar os 222 degraus.",
          transportTip: "Metrô linha 2 até Anvers + Funicular",
          wikipediaTitle: "Sacré-Cœur, Paris",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 48.8867,
          longitude: 2.3431,
          address: "35 Rue du Chevalier de la Barre, 75018 Paris",
          diningOptions: [
            {
              name: "Le Consulat",
              category: "cost_benefit",
              specialty:
                "Sopa de cebola gratinada com gruyère, boeuf bourguignon e crepe flambado",
              whyRecommended:
                "Café de esquina do século XIX em Montmartre retratado por Maurice Utrillo e frequentado por Picasso, Van Gogh e Toulouse-Lautrec durante a Belle Époque.",
              closedDay: "Aberto diariamente",
              reservationTip: "Prefira almoço cedo (12h) para mesa interna tranquila.",
              verificationStatus: "verified",
              priceRange: "€€",
              walkingMinutes: 4,
              latitude: 48.88688,
              longitude: 2.33984,
              address: "18 Rue Norvins, 75018 Paris",
            },
          ],
        },
        {
          orderIndex: 2,
          name: "Museu d'Orsay",
          description:
            "Instalado em uma estação ferroviária de 1900, reúne a maior coleção impressionista do mundo com obras de Monet, Van Gogh e Degas. Reserve cerca de 2h.",
          bestTimeToVisit: "Tarde · 14h00 às 16h15 (fechado às segundas)",
          curiosities:
            "O relógio monumental da nave central oferece um dos enquadramentos mais famosos sobre o Sena e Montmartre.",
          physicalEffortWarning: null,
          transportTip: "Metrô linha 12 direto de Abbesses até Solférino (18 min)",
          wikipediaTitle: "Musée d'Orsay",
          personaMatch: "Perfeito para fãs de arte e arquitetura",
          verificationStatus: "verified",
          latitude: 48.86,
          longitude: 2.32656,
          address: "Esplanade Valéry Giscard d'Estaing, 75007 Paris",
          diningOptions: [
            {
              name: "Café de Flore",
              category: "must_try",
              specialty:
                "Café crème servido em bule de prata, omelete francesa macia e tarte tatin morna",
              whyRecommended:
                "Café fundado na década de 1880 com salão Art Déco preservado em Saint-Germain-des-Prés, onde Jean-Paul Sartre e Simone de Beauvoir escreviam e promoviam debates filosóficos.",
              closedDay: "Aberto diariamente",
              reservationTip: "Não exige reserva; vá no fim da tarde para clima mais calmo.",
              verificationStatus: "verified",
              priceRange: "€€€",
              walkingMinutes: 10,
              latitude: 48.85403,
              longitude: 2.33252,
              address: "172 Boulevard Saint-Germain, 75006 Paris",
            },
          ],
        },
        {
          orderIndex: 3,
          name: "Jardim de Luxemburgo",
          description:
            "Passeio tranquilo pelo parque mais querido dos moradores da Margem Esquerda, com a Fonte Médici e o Palácio do Senado. Reserve 1h15 no fim da tarde.",
          bestTimeToVisit: "Fim de tarde · 17h00 às 18h15",
          curiosities:
            "As cadeiras verdes de metal espalhadas pelo parque são livres para mover e escolher onde ler ou descansar.",
          physicalEffortWarning: null,
          transportTip: "A pé · 11 min a partir de Saint-Germain-des-Prés",
          wikipediaTitle: "Jardin du Luxembourg",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 48.84622,
          longitude: 2.33716,
          address: "Rue de Médicis, 75006 Paris",
          diningOptions: [],
        },
      ],
    },
    {
      title: "Canal Saint-Martin, Ópera Garnier e Cruzeiro no Sena",
      summary:
        "Dia leve mesclando arquitetura da Belle Époque, caminhada à beira do canal e encerramento noturno.",
      attractions: [
        {
          orderIndex: 1,
          name: "Palais Garnier (Ópera de Paris)",
          description:
            "Explore a escadaria de mármore, o Grand Foyer dourado e o teto pintado por Marc Chagall no teatro mais emblemático de Paris. Reserve 1h30.",
          bestTimeToVisit: "Manhã · 10h00 às 11h30",
          curiosities:
            "O reservatório subterrâneo sob o edifício inspirou o clássico romance O Fantasma da Ópera.",
          physicalEffortWarning: null,
          transportTip: "Metrô linhas 3, 7 ou 8 até Opéra",
          wikipediaTitle: "Palais Garnier",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 48.87197,
          longitude: 2.3316,
          address: "Place de l'Opéra, 75009 Paris",
          diningOptions: [
            {
              name: "Septime",
              category: "fine_dining",
              specialty:
                "Menu degustação sazonal em 5 ou 7 tempos com foco vegetal e peixes da estação, harmonizado com vinhos naturais",
              whyRecommended:
                "Comandado pelo chef Bertrand Grébaut no 11º arrondissement, combina uma estrela Michelin, cozinha de produto preciso e salão de madeira rústica sem formalidade excessiva.",
              closedDay: "Fecha aos sábados e domingos",
              reservationTip:
                "Reservas abrem exatamente 3 semanas antes às 10h (horário de Paris) e esgotam em minutos.",
              verificationStatus: "verified",
              priceRange: "€€€€",
              walkingMinutes: 15,
              latitude: 48.85364,
              longitude: 2.38067,
              address: "80 Rue de Charonne, 75011 Paris",
            },
          ],
        },
        {
          orderIndex: 2,
          name: "Pont Alexandre III e Margens do Sena",
          description:
            "Caminhada plana ao pôr do sol pela ponte mais ornamentada de Paris com vista direta para os Invalides e a Torre Eiffel iluminada. Reserve 1h30.",
          bestTimeToVisit: "Noite · 19h00 às 20h30",
          curiosities:
            "Construída em arco único de aço para não bloquear a perspectiva entre os Champs-Élysées e os Invalides.",
          physicalEffortWarning: null,
          transportTip: "Metrô linha 8 até Invalides",
          wikipediaTitle: "Pont Alexandre III",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 48.8639,
          longitude: 2.31356,
          address: "Pont Alexandre III, 75008 Paris",
          diningOptions: [],
        },
      ],
    },
  ];

  const days: GeneratedItineraryDayDraft[] = schedules.map((sch, idx) => {
    const bp = dayBlueprints[idx % dayBlueprints.length];
    const weekdayPrefix = sch.weekday ? `${sch.weekday} · ` : "";
    return {
      dayNumber: sch.dayNumber,
      date: sch.date,
      title: `${weekdayPrefix}${bp.title}`,
      summary: bp.summary,
      sources: [
        { title: "Wikivoyage · Paris", url: "https://pt.wikivoyage.org/wiki/Paris" },
        { title: "Wikipedia · Torre Eiffel", url: "https://pt.wikipedia.org/wiki/Torre_Eiffel" },
      ],
      attractions: bp.attractions,
    };
  });

  return {
    summary: {
      aboutDestination:
        "Paris reúne alguns dos museus, monumentos e bairros caminháveis mais ricos da Europa, onde grandes eixos históricos convivem com bistrôs de vizinhança centenários.",
      whatYouWillDo: `Em ${days.length} dias agrupados por arrondissement, você percorre Torre Eiffel, Museu do Louvre, Catedral de Notre-Dame, Arco do Triunfo e Basílica de Sacré-Cœur sem deslocamentos em zigue-zague.`,
      whyDoIt:
        "A ordem respeita dias de fechamento de museus e restaurantes e combina clássicos obrigatórios com mesas locais verificadas.",
    },
    days,
  };
}

function buildLondonScenario(
  input: GenerateItineraryInput,
  schedules: DayScheduleContext[]
): GeneratedItineraryBundle {
  const wantsPsychology =
    input.travelers.some((t) =>
      /psico|psicanal|freud|mente/i.test(fold(t.professionInterests))
    ) ||
    (input.interestPlaces ?? []).some((p) => /freud/i.test(p.name));

  const dayBlueprints: Array<{
    title: string;
    summary: string;
    attractions: GeneratedAttractionDraft[];
  }> = [
    {
      title: "Westminster, Big Ben e Palácio de Buckingham",
      summary: "Eixo real e político de Londres a pé entre o Tâmisa e St. James's Park.",
      attractions: [
        {
          orderIndex: 1,
          name: "Big Ben e Palácio de Westminster",
          description:
            "Comece pela Westminster Bridge para a vista clássica da torre do relógio e do Parlamento neogótico, seguindo depois para a Abadia de Westminster. Reserve cerca de 1h45.",
          bestTimeToVisit: "Manhã · 09h00 às 10h45",
          curiosities:
            "Big Ben é oficialmente o nome do grande sino de 13,7 toneladas dentro da Elizabeth Tower.",
          physicalEffortWarning: null,
          transportTip: "Underground linhas Jubilee, Circle ou District até Westminster",
          wikipediaTitle: "Big Ben",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 51.50073,
          longitude: -0.12463,
          address: "Westminster, London SW1A 0AA",
          diningOptions: [
            {
              name: "The Wolseley",
              category: "fine_dining",
              specialty:
                "Ovos Benedict no muffin inglês, Wiener schnitzel crocante ou afternoon tea completo com scones e clotted cream",
              whyRecommended:
                "Instalado em um antigo showroom de automóveis de 1921 com colunas de mármore e pés-direitos altíssimos em Piccadilly, sendo referência londrina em serviço clássico europeu.",
              closedDay: "Aberto diariamente",
              reservationTip: "Reserve com 1 a 2 semanas de antecedência para fins de semana.",
              verificationStatus: "verified",
              priceRange: "£££",
              walkingMinutes: 14,
              latitude: 51.5072,
              longitude: -0.1411,
              address: "160 Piccadilly, London W1J 9EB",
            },
          ],
        },
        {
          orderIndex: 2,
          name: "Palácio de Buckingham",
          description:
            "Atravesse o arborizado St. James's Park até a residência oficial da monarquia britânica para acompanhar a Troca da Guarda (confira os dias da semana no calendário oficial). Reserve 1h30.",
          bestTimeToVisit: "Manhã · 11h00 às 12h30",
          curiosities:
            "Quando o estandarte real está hasteado no topo do palácio, significa que o monarca está em Londres.",
          physicalEffortWarning: null,
          transportTip: "A pé · 14 min pelo plano St. James's Park",
          wikipediaTitle: "Buckingham Palace",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 51.50136,
          longitude: -0.14189,
          address: "London SW1A 1AA",
          diningOptions: [
            {
              name: "Dishoom Covent Garden",
              category: "must_try",
              specialty:
                "Black Daal cozido por 24 horas, bacon naan roll no café da manhã e chai especiado da casa",
              whyRecommended:
                "Recria os tradicionais Irani cafés da Bombaim do século XX com temperos preparados na casa, cozinha aberta e o lendário black daal apurado em fogo lento por um dia inteiro.",
              closedDay: "Aberto diariamente",
              reservationTip:
                "Aceita reserva no café da manhã e almoço; à noite para menos de 6 pessoas é por ordem de chegada.",
              verificationStatus: "verified",
              priceRange: "££",
              walkingMinutes: 16,
              latitude: 51.5124,
              longitude: -0.1269,
              address: "12 Upper St Martin's Ln, London WC2H 9FB",
            },
          ],
        },
      ],
    },
    {
      title: "City of London, Tower of London e Tower Bridge",
      summary: "Margem histórica do Tâmisa unindo a fortaleza medieval, a ponte e o Borough Market.",
      attractions: [
        {
          orderIndex: 1,
          name: "Tower of London",
          description:
            "Chegue na abertura para ver as Joias da Coroa Britânica sem fila e participe do tour gratuito guiado pelos Yeoman Warders (Beefeaters). Reserve 2h30.",
          bestTimeToVisit: "Manhã · 09h00 às 11h30",
          curiosities:
            "Segundo a tradição, ao menos seis corvos devem permanecer na fortaleza para proteger a coroa e o reino.",
          physicalEffortWarning: null,
          transportTip: "Underground linhas Circle ou District até Tower Hill",
          wikipediaTitle: "Tower of London",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 51.50811,
          longitude: -0.07595,
          address: "St Katharine's & Wapping, London EC3N 4AB",
          diningOptions: [
            {
              name: "Borough Market",
              category: "must_try",
              specialty:
                "Sanduíche de confit de pato da Le Marché du Quartier, queijo Comté curado da Neal's Yard Dairy e risoto de cogumelos frescos",
              whyRecommended:
                "Mercado gastronômico com registros desde o século XII sob arcos ferroviários vitorianos de ferro em Southwark, reunindo pequenos produtores artesanais do Reino Unido.",
              closedDay: "Fecha às segundas-feiras",
              reservationTip: "Vá antes das 12h30 para evitar aglomeração nos corredores.",
              verificationStatus: "verified",
              priceRange: "£",
              walkingMinutes: 12,
              latitude: 51.50544,
              longitude: -0.09106,
              address: "8 Southwark St, London SE1 1TL",
            },
          ],
        },
        {
          orderIndex: 2,
          name: "Tower Bridge",
          description:
            "Cruze a ponte basculante vitoriana a pé e visite as passarelas elevadas com piso de vidro e as antigas casas de máquinas a vapor. Reserve 1h15.",
          bestTimeToVisit: "Tarde · 14h00 às 15h30",
          curiosities:
            "As básculas da ponte ainda se abrem cerca de 800 vezes por ano para a passagem de embarcações altas no Tâmisa.",
          physicalEffortWarning: null,
          transportTip: "A pé · 5 min a partir da Tower of London",
          wikipediaTitle: "Tower Bridge",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 51.50546,
          longitude: -0.07536,
          address: "Tower Bridge Rd, London SE1 2UP",
          diningOptions: [],
        },
      ],
    },
    {
      title: wantsPsychology
        ? "Bloomsbury, British Museum e Freud Museum London (Hampstead)"
        : "Bloomsbury, British Museum e Soho",
      summary: wantsPsychology
        ? "Acervo mundial do British Museum pela manhã e visita temática ao Freud Museum em Hampstead à tarde."
        : "Museu enciclopédico em Bloomsbury seguido de cafés e livrarias no Soho.",
      attractions: [
        {
          orderIndex: 1,
          name: "British Museum",
          description:
            "Percorra o Great Court envidraçado, a Pedra de Roseta, as galerias egípcias e os mármores do Partenon. Entrada gratuita mediante reserva de horário online. Reserve 2h30.",
          bestTimeToVisit: "Manhã · 10h00 às 12h30",
          curiosities:
            "Inaugurado em 1759, foi o primeiro museu nacional público do mundo gratuito para todos os visitantes.",
          physicalEffortWarning: null,
          transportTip: "Underground linha Piccadilly até Holborn ou Russell Square",
          wikipediaTitle: "British Museum",
          personaMatch: "Clássico imperdível para quem gosta de história e ciências humanas",
          verificationStatus: "verified",
          latitude: 51.51941,
          longitude: -0.12696,
          address: "Great Russell St, London WC1B 3DG",
          diningOptions: [
            {
              name: "Flat Iron Soho",
              category: "cost_benefit",
              specialty:
                "Flat iron steak grelhado ao ponto com molho béarnaise, espinafre cremoso e sorvete de baunilha de cortesia",
              whyRecommended:
                "Casa especializada em um único corte bovino selecionado de fazendas britânicas, mantendo preço justo em Soho ao concentrar a cozinha na maturação precisa e na brasa.",
              closedDay: "Aberto diariamente",
              reservationTip: "Reserve online ou entre na fila virtual pelo celular.",
              verificationStatus: "verified",
              priceRange: "££",
              walkingMinutes: 12,
              latitude: 51.5136,
              longitude: -0.1384,
              address: "17 Beak St, Soho, London W1F 9RW",
            },
          ],
        },
        {
          orderIndex: 2,
          name: "Freud Museum London",
          description:
            "Localizado na casa onde Sigmund Freud e Anna Freud viveram após deixar Viena em 1938, preserva o consultório intacto com o famoso divã original e a coleção de antiguidades. Reserve 1h30.",
          bestTimeToVisit: "Tarde · 14h30 às 16h00 (confira abertura de quarta a domingo)",
          curiosities:
            "A sala de atendimento foi remontada em Hampstead exatamente na mesma disposição do endereço em Berggasse 19, em Viena.",
          physicalEffortWarning: null,
          transportTip: "Underground linha Jubilee até Finchley Road (20 min do centro)",
          wikipediaTitle: "Freud Museum, London",
          personaMatch:
            "Garimpo especial ligado diretamente ao interesse em Psicologia do grupo",
          verificationStatus: "verified",
          latitude: 51.54842,
          longitude: -0.17745,
          address: "20 Maresfield Gardens, Hampstead, London NW3 5SX",
          diningOptions: [
            {
              name: "Gail's Bakery Hampstead",
              category: "fast_food",
              specialty:
                "Cinnamon bun recém-saído do forno, pão sourdough de fermentação longa e flat white",
              whyRecommended:
                "Nascida como padaria de bairro em Hampstead em 2005, assa fornadas contínuas de pães de fermentação natural e folhados crocantes ao longo do dia.",
              closedDay: "Aberto diariamente",
              reservationTip: "Não aceita reserva; balcão ágil para viagem ou mesas no salão interno.",
              verificationStatus: "verified",
              priceRange: "£",
              walkingMinutes: 8,
              latitude: 51.5559,
              longitude: -0.1779,
              address: "64 Hampstead High St, London NW3 1QH",
            },
          ],
        },
      ],
    },
    {
      title: "South Kensington, National Gallery e Covent Garden",
      summary: "Arte clássica em Trafalgar Square e passeio de encerramento por Covent Garden.",
      attractions: [
        {
          orderIndex: 1,
          name: "National Gallery (Trafalgar Square)",
          description:
            "Acervo gratuito de pintura europeia do século XIII ao XIX com obras de Van Gogh, Turner, Da Vinci e Monet. Reserve 2h para as salas principais.",
          bestTimeToVisit: "Manhã · 10h00 às 12h00",
          curiosities:
            "Durante a Segunda Guerra Mundial, todo o acervo foi evacuado secretamente para minas de ardósia no País de Gales.",
          physicalEffortWarning: null,
          transportTip: "Underground até Charing Cross ou Leicester Square",
          wikipediaTitle: "National Gallery",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 51.50893,
          longitude: -0.1283,
          address: "Trafalgar Square, London WC2N 5DN",
          diningOptions: [],
        },
        {
          orderIndex: 2,
          name: "Covent Garden e Neal's Yard",
          description:
            "Passeio plano pelas arcadas do antigo mercado de flores, livrarias independentes e o pátio colorido de Neal's Yard para encerrar a viagem. Reserve 1h45.",
          bestTimeToVisit: "Tarde · 15h00 às 16h45",
          curiosities:
            "A praça foi a primeira planejada de Londres, desenhada por Inigo Jones em 1630 inspirada nas piazzas italianas.",
          physicalEffortWarning: null,
          transportTip: "A pé · 7 min a partir da Trafalgar Square",
          wikipediaTitle: "Covent Garden",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: 51.51173,
          longitude: -0.12401,
          address: "Covent Garden, London WC2E 8RF",
          diningOptions: [],
        },
      ],
    },
  ];

  const days: GeneratedItineraryDayDraft[] = schedules.map((sch, idx) => {
    const bp = dayBlueprints[idx % dayBlueprints.length];
    const weekdayPrefix = sch.weekday ? `${sch.weekday} · ` : "";
    return {
      dayNumber: sch.dayNumber,
      date: sch.date,
      title: `${weekdayPrefix}${bp.title}`,
      summary: bp.summary,
      sources: [
        { title: "Wikivoyage · Londres", url: "https://pt.wikivoyage.org/wiki/Londres" },
        {
          title: "Wikipedia · Freud Museum, London",
          url: "https://en.wikipedia.org/wiki/Freud_Museum,_London",
        },
      ],
      attractions: bp.attractions,
    };
  });

  return {
    summary: {
      aboutDestination:
        "Londres equilibra séculos de história real, museus gratuitos de nível mundial e bairros com identidade própria fáceis de conectar pelo metrô.",
      whatYouWillDo: `Em ${days.length} dias, o roteiro combina Big Ben, Tower of London, British Museum e o garimpo especial no Freud Museum London em Hampstead.`,
      whyDoIt:
        "Bairros agrupados por região reduzem o tempo de deslocamento e encaixam os interesses específicos do grupo com restaurantes reais verificados.",
    },
    days,
  };
}

function buildUruguayMultiCityScenario(
  input: GenerateItineraryInput,
  schedules: DayScheduleContext[]
): GeneratedItineraryBundle {
  const mvdDays: Array<{
    title: string;
    summary: string;
    attractions: GeneratedAttractionDraft[];
  }> = [
    {
      title: "Ciudad Vieja, Plaza Independencia e Teatro Solís",
      summary:
        "Centro histórico de Montevidéu a pé entre a praça principal, o teatro e o Mercado del Puerto.",
      attractions: [
        {
          orderIndex: 1,
          name: "Plaza Independencia",
          description:
            "Ponto de encontro entre o Centro e a Ciudad Vieja, cercado pelo Palácio Salvo, Puerta de la Ciudadela e o Mausoléu de José Artigas. Reserve 1h para começar o passeio.",
          bestTimeToVisit: "Manhã · 09h30 às 10h30",
          curiosities:
            "O Palácio Salvo, inaugurado em 1928, foi durante anos o edifício mais alto da América do Sul.",
          physicalEffortWarning: null,
          transportTip: "A pé pelo Centro ou táxi/Uber rápido",
          wikipediaTitle: "Plaza Independencia, Montevideo",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: -34.90655,
          longitude: -56.19977,
          address: "Plaza Independencia, 11000 Montevidéu",
          diningOptions: [
            {
              name: "Café Brasilero",
              category: "cost_benefit",
              specialty:
                "Café Galeano (café, licor de café e creme) com medialunas quentes ou alfajor artesanal de doce de leite",
              whyRecommended:
                "Café mais antigo de Montevidéu em atividade desde 1877, patrimônio cultural da Ciudad Vieja onde Eduardo Galeano escrevia quase todas as manhãs em mesas originais de mármore.",
              closedDay: "Fecha aos domingos",
              reservationTip: "Não exige reserva; vá no meio da manhã.",
              verificationStatus: "verified",
              priceRange: "$$",
              walkingMinutes: 6,
              latitude: -34.90621,
              longitude: -56.20548,
              address: "Ituzaingó 1447, Ciudad Vieja, Montevidéu",
            },
          ],
        },
        {
          orderIndex: 2,
          name: "Teatro Solís",
          description:
            "Faça a visita guiada de 50 minutos pela sala principal neoclássica e bastidores do teatro mais tradicional do Uruguai. Reserve 1h15 (atenção: visitas fecham às segundas).",
          bestTimeToVisit: "Manhã · 11h00 às 12h15 (fecha às segundas)",
          curiosities:
            "Inaugurado em 1856, foi o primeiro teatro da América do Sul a contar com iluminação elétrica no palco.",
          physicalEffortWarning: null,
          transportTip: "A pé · 3 min da Plaza Independencia",
          wikipediaTitle: "Teatro Solís",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: -34.90787,
          longitude: -56.20116,
          address: "Reconquista s/n, Ciudad Vieja, Montevidéu",
          diningOptions: [],
        },
        {
          orderIndex: 3,
          name: "Mercado del Puerto",
          description:
            "Almoço clássico sob a estrutura metálica de 1868 repleta de parrillas na brasa, música de rua e ateliês locais. Reserve 2h para almoçar com calma.",
          bestTimeToVisit: "Tarde · 12h45 às 14h45",
          curiosities:
            "A estrutura de ferro fundido foi fabricada em Liverpool e trazida de navio para Montevidéu no século XIX.",
          physicalEffortWarning: null,
          transportTip: "A pé · 12 min plano pela Peatonal Sarandí",
          wikipediaTitle: "Mercado del Puerto",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: -34.90567,
          longitude: -56.21208,
          address: "Piedras 237, Ciudad Vieja, Montevidéu",
          diningOptions: [
            {
              name: "El Palenque",
              category: "must_try",
              specialty:
                "Asado de tira na lenha, entrecot, provoleta crocante e taça de medio y medio",
              whyRecommended:
                "Parrilla mais tradicional do Mercado del Puerto desde 1966, célebre pelo balcão voltado direto para a brasa de lenha de espinillo e pela curadoria rigorosa de cortes uruguaios.",
              closedDay: "Aberto diariamente (almoço mais movimentado)",
              reservationTip:
                "Nos fins de semana de janeiro, chegue até 12h30 ou reserve mesa com antecedência.",
              verificationStatus: "verified",
              priceRange: "$$$",
              walkingMinutes: 1,
              latitude: -34.90562,
              longitude: -56.21201,
              address: "Mercado del Puerto, Local 25, Montevidéu",
            },
          ],
        },
      ],
    },
    {
      title: "Rambla de Montevidéu, Pocitos e Punta Carretas",
      summary:
        "Orla plana do Rio da Prata, arquitetura de bairros residenciais e parrilla tradicional à noite.",
      attractions: [
        {
          orderIndex: 1,
          name: "Estádio Centenario e Museu do Futebol",
          description:
            "Conheça o palco histórico da primeira Copa do Mundo de 1930, a Torre dos Homenagens e o acervo do futebol sul-americano no Parque Batlle. Reserve 1h30.",
          bestTimeToVisit: "Manhã · 10h00 às 11h30",
          curiosities:
            "Foi declarado pela FIFA o único Monumento Histórico do Futebol Mundial.",
          physicalEffortWarning: null,
          transportTip: "Uber/Táxi · 12 min do Centro ou Pocitos",
          wikipediaTitle: "Estadio Centenario",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: -34.89454,
          longitude: -56.15283,
          address: "Av. Dr. Américo Ricaldoni, Parque Batlle, Montevidéu",
          diningOptions: [
            {
              name: "Bar Arocena / Chivitería Marcos",
              category: "fast_food",
              specialty:
                "Chivito canadense na chapa (lomo bovino, queijo derretido, presunto, ovo e bacon) com batatas fritas",
              whyRecommended:
                "Casa dedicada ao sanduíche nacional do Uruguai desde a década de 1970, preparando o bife de lomo na hora sobre chapa quente com porções fartas e preço honesto.",
              closedDay: "Aberto diariamente",
              reservationTip: "Sem necessidade de reserva.",
              verificationStatus: "verified",
              priceRange: "$",
              walkingMinutes: 10,
              latitude: -34.9135,
              longitude: -56.1508,
              address: "Pocitos, Montevidéu",
            },
          ],
        },
        {
          orderIndex: 2,
          name: "Rambla de Montevidéu (Pocitos a Punta Carretas)",
          description:
            "Caminhada plana de fim de tarde pelo calçadão à beira do Rio da Prata passando pelo letreiro de Montevidéu em Kibón até o Farol de Punta Carretas. Reserve 2h.",
          bestTimeToVisit: "Fim de tarde · 17h00 às 19h15 (pôr do sol)",
          curiosities:
            "Com 22 km contínuos, a Rambla é o grande espaço de convivência dos moradores para tomar mate ao pôr do sol.",
          physicalEffortWarning: null,
          transportTip: "A pé em terreno 100% plano pela orla",
          wikipediaTitle: "Rambla of Montevideo",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: -34.91826,
          longitude: -56.14891,
          address: "Rambla República del Perú, Pocitos, Montevidéu",
          diningOptions: [
            {
              name: "La Pulpería",
              category: "must_try",
              specialty:
                "Mollejas crocantes com limão, ojo de bife na brasa e panqueca gratinada de doce de leite",
              whyRecommended:
                "Parrilla pequena em Punta Carretas com fogo a lenha aparente e clientela fiel de montevideanos, reconhecida pelo ponto preciso das carnes e pelo salão sem ostentação.",
              closedDay: "Fecha às segundas-feiras",
              reservationTip:
                "Poucas mesas e sem reserva formal para grupos pequenos; chegue às 20h.",
              verificationStatus: "verified",
              priceRange: "$$$",
              walkingMinutes: 8,
              latitude: -34.91952,
              longitude: -56.16044,
              address: "Lagunillas 448, Punta Carretas, Montevidéu",
            },
            {
              name: "Bar Tabaré",
              category: "must_try",
              specialty:
                "Milanesa de lomo a la napolitana ou pesca del día na grelha, acompanhados de Tannat uruguaio em taça",
              whyRecommended:
                "Almacén aberto em 1919 que preservou o balcão de madeira original e virou clássico boêmio de Punta Carretas, com cozinha uruguaia autoral e jardim interno concorrido no jantar.",
              closedDay: "Fecha aos domingos",
              reservationTip: "Reservar com 48h de antecedência para o jantar.",
              verificationStatus: "verified",
              priceRange: "$$$",
              walkingMinutes: 9,
              latitude: -34.92252,
              longitude: -56.15994,
              address: "Zorrilla de San Martín 152, Punta Carretas, Montevidéu",
            },
          ],
        },
      ],
    },
    {
      title: "Vinícola Bouza ou Parque Rodó e Librería Más Puro Verso",
      summary:
        "Degustação de Tannat nos arredores de Montevidéu e passeio cultural tranquilo no retorno.",
      attractions: [
        {
          orderIndex: 1,
          name: "Bodega Bouza (Degustação de Tannat)",
          description:
            "Visita guiada aos vinhedos e cave de vinhos Tannat a cerca de 25 minutos do centro, com museu de carros antigos e almoço harmonizado. Reserve 3h.",
          bestTimeToVisit: "Manhã e Almoço · 10h30 às 14h00",
          curiosities:
            "A uva Tannat tornou-se a assinatura enológica do Uruguai desde sua introdução por imigrantes bascos no século XIX.",
          physicalEffortWarning: null,
          transportTip: "Uber/Táxi ou transfer agendado (~25 min do Centro)",
          wikipediaTitle: "Uruguayan wine",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: -34.7897,
          longitude: -56.2564,
          address: "Camino de la Redención 7658 bis, Montevidéu",
          diningOptions: [
            {
              name: "Restaurante García (Punta Carretas)",
              category: "fine_dining",
              specialty:
                "Baby beef na parrilla, cordeiro uruguaio assado lentamente e taça de Tannat reserva",
              whyRecommended:
                "Clássico familiar de Montevidéu com mais de 50 anos de história, reconhecido pela curadoria de carnes de pasto uruguaio, serviço de salão tradicional e adega dedicada a vinícolas locais.",
              closedDay: "Aberto diariamente",
              reservationTip: "Reserve mesa para o jantar com 48h de antecedência em janeiro.",
              verificationStatus: "verified",
              priceRange: "$$$$",
              walkingMinutes: 8,
              latitude: -34.9228,
              longitude: -56.1586,
              address: "Luis de la Torre 668, Punta Carretas, Montevidéu",
            },
          ],
        },
        {
          orderIndex: 2,
          name: "Librería Más Puro Verso",
          description:
            "Explore os vitrais Art Nouveau e o mezanino de livros da livraria mais fotogênica da Ciudad Vieja na Peatonal Sarandí. Reserve 1h.",
          bestTimeToVisit: "Tarde · 16h00 às 17h00",
          curiosities:
            "Funciona no prédio de 1917 projetado originalmente para a antiga Óptica Pablo Ferrando.",
          physicalEffortWarning: null,
          transportTip: "A pé pela Peatonal Sarandí",
          wikipediaTitle: "Ciudad Vieja, Montevideo",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: -34.90683,
          longitude: -56.20445,
          address: "Peatonal Sarandí 675, Ciudad Vieja, Montevidéu",
          diningOptions: [],
        },
      ],
    },
  ];

  const puntaTransferDay = {
    title: "Deslocamento Montevidéu -> Punta del Este e Pôr do Sol em Casapueblo",
    summary:
      "Dia de troca de cidade pela Ruta Interbalnearia (~2h) aproveitando a chegada por Punta Ballena antes do pôr do sol.",
    attractions: [
      {
        orderIndex: 1,
        name: "Casapueblo (Punta Ballena)",
        description:
          "Pare em Punta Ballena na chegada a Punta del Este para explorar o museu-ateliê de Carlos Páez Vilaró e assistir à tradicional Cerimônia do Sol nos terraços sobre o mar. Reserve 2h.",
        bestTimeToVisit: "Fim de tarde · 17h30 às 19h45 (pôr do sol)",
        curiosities:
          "Páez Vilaró levou 36 anos modelando a construção à mão sem plantas arquitetônicas, inspirada no ninho do joão-de-barro.",
        physicalEffortWarning:
          "O museu possui escadarias e terraços em desnível; vá com calçado estável.",
        transportTip: "Carro ou transfer pela Ruta Interbalnearia (~15 min antes da península)",
        wikipediaTitle: "Casapueblo",
        personaMatch: null,
        verificationStatus: "verified" as const,
        latitude: -34.90868,
        longitude: -55.04488,
        address: "Calle Mar de Liguria, Punta Ballena, Maldonado",
        diningOptions: [
          {
            name: "Lo de Tere",
            category: "must_try" as const,
            specialty:
              "Pesca do dia na brasa, cordeiro da região de Rocha e sobremesa de doce de leite caseiro",
            whyRecommended:
              "Restaurante familiar tradicional da Rambla de Punta del Este comandado pela família da chef María Elena Marfetán, com cozinha uruguaia sazonal focada em produtores de Maldonado e vista para o porto.",
            closedDay: "Aberto diariamente na temporada de verão (janeiro)",
            reservationTip:
              "Janeiro é altíssima temporada em Punta: reserve com 3 a 5 dias de antecedência.",
            verificationStatus: "verified" as const,
            priceRange: "$$$",
            walkingMinutes: 5,
            latitude: -34.96425,
            longitude: -54.94788,
            address: "Rambla Artigas y Calle 21, Punta del Este",
          },
        ],
      },
      {
        orderIndex: 2,
        name: "Rambla de Playa Mansa",
        description:
          "Caminhada leve ao chegar na península para reconhecer a orla calma voltada para o Rio da Prata e a Ilha Gorriti. Reserve 1h.",
        bestTimeToVisit: "Noite · 20h00 às 21h00",
        curiosities:
          "A Playa Mansa recebe esse nome pelas águas calmas banhadas pelo estuário, em contraste direto com a Playa Brava atlântica.",
        physicalEffortWarning: null,
        transportTip: "A pé pela orla da Playa Mansa",
        wikipediaTitle: "Punta del Este",
        personaMatch: null,
        verificationStatus: "verified" as const,
        latitude: -34.9538,
        longitude: -54.9429,
        address: "Rambla Claudio Williman, Punta del Este",
        diningOptions: [],
      },
    ],
  };

  const puntaDays: Array<{
    title: string;
    summary: string;
    attractions: GeneratedAttractionDraft[];
  }> = [
    {
      title: "Península, La Mano (Los Dedos) e Puerto de Punta del Este",
      summary:
        "Clássicos da península a pé entre a Playa Brava, o farol e os leões-marinhos do porto.",
      attractions: [
        {
          orderIndex: 1,
          name: "La Mano (Los Dedos)",
          description:
            "Visite logo pela manhã para fotografar a escultura emergindo da areia na Parada 1 da Playa Brava com menos movimento. Reserve 45 min.",
          bestTimeToVisit: "Manhã · 09h00 às 10h00",
          curiosities:
            "O escultor chileno Mario Irarrázabal criou a obra em apenas seis dias durante o encontro de esculturas de 1982.",
          physicalEffortWarning: null,
          transportTip: "A pé pelo centrinho da Península",
          wikipediaTitle: "La Mano de Punta del Este",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: -34.95772,
          longitude: -54.93706,
          address: "Parada 1, Playa Brava, Punta del Este",
          diningOptions: [
            {
              name: "El Secreto",
              category: "cost_benefit",
              specialty:
                "Milanesa de lomo a la napolitana, lulas grelhadas na chapa e nhoque caseiro",
              whyRecommended:
                "Casa de perfil familiar na península de Punta del Este que prioriza receitas caseiras e peixes frescos do dia, mantendo qualidade constante fora dos menus inflacionados da Avenida Gorlero.",
              closedDay: "Aberto diariamente em janeiro",
              reservationTip: "Reserve para o jantar nos fins de semana de verão.",
              verificationStatus: "verified",
              priceRange: "$$",
              walkingMinutes: 7,
              latitude: -34.9628,
              longitude: -54.9445,
              address: "Calle 20, Península, Punta del Este",
            },
          ],
        },
        {
          orderIndex: 2,
          name: "Puerto de Punta del Este e Farol",
          description:
            "Caminhe pelos píeres do porto para observar os leões-marinhos que aguardam os barcos de pesca e siga até o farol histórico na ponta da península. Reserve 1h45.",
          bestTimeToVisit: "Tarde · 14h30 às 16h30",
          curiosities:
            "O Farol de Punta del Este foi construído em 1860 com argamassa de terra vulcânica trazida de Roma.",
          physicalEffortWarning: null,
          transportTip: "A pé · 12 min pela Rambla Artigas",
          wikipediaTitle: "Punta del Este",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: -34.9647,
          longitude: -54.94895,
          address: "Rambla General Artigas, Puerto de Punta del Este",
          diningOptions: [],
        },
      ],
    },
    {
      title: "Bate-volta a José Ignacio, Farol e Parador La Huella",
      summary:
        "Dia costeiro rumo a La Barra e ao vilarejo de José Ignacio com almoço icônico à beira-mar.",
      attractions: [
        {
          orderIndex: 1,
          name: "Ponte Ondulada de La Barra e Fundacion Atchugarry (MACA)",
          description:
            "Cruze a icônica ponte ondulada de La Barra e visite o Museu de Arte Contemporânea Atchugarry (MACA) e seu parque de esculturas ao ar livre. Reserve 2h.",
          bestTimeToVisit: "Manhã · 10h00 às 12h00",
          curiosities:
            "O pavilhão principal do MACA foi projetado pelo arquiteto uruguaio Carlos Ott em madeira laminada curva.",
          physicalEffortWarning: null,
          transportTip: "Carro ou Uber pela Ruta 10 e Ruta 104 (~25 min)",
          wikipediaTitle: "La Barra, Uruguay",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: -34.8648,
          longitude: -54.8194,
          address: "Ruta 104 km 4.5, Manantiales, Maldonado",
          diningOptions: [],
        },
        {
          orderIndex: 2,
          name: "Farol de José Ignacio e Playa Brava",
          description:
            "Explore o vilarejo de ruas de areia, suba ao farol de 1877 e aproveite o almoço pé na areia com peixes grelhados e frutos do mar. Reserve 3h.",
          bestTimeToVisit: "Tarde · 13h00 às 16h30",
          curiosities:
            "Antiga vila de pescadores, José Ignacio mantém regras rígidas sem prédios altos para preservar o horizonte oceânico.",
          physicalEffortWarning: null,
          transportTip: "Carro ou transfer pela Ruta 10 (~20 min do MACA)",
          wikipediaTitle: "José Ignacio, Uruguay",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: -34.84617,
          longitude: -54.63315,
          address: "Calle de los Cisnes, José Ignacio, Maldonado",
          diningOptions: [
            {
              name: "Parador La Huella",
              category: "fine_dining",
              specialty:
                "Corvina inteira na parrilla a lenha, sushi de pesca local e vulcão quente de doce de leite",
              whyRecommended:
                "Parador pé na areia aberto em 2001 em José Ignacio e presença constante na lista Latin America's 50 Best, unindo fogo a lenha uruguaio, peixes do dia e ambiente praiano despojado.",
              closedDay: "Aberto diariamente em janeiro",
              reservationTip:
                "Indispensável reservar com 2 a 4 semanas de antecedência para janeiro.",
              verificationStatus: "verified",
              priceRange: "$$$$",
              walkingMinutes: 4,
              latitude: -34.84426,
              longitude: -54.63274,
              address: "Playa Brava, José Ignacio, Maldonado",
            },
          ],
        },
      ],
    },
    {
      title: "Ilha Gorriti, Praia e Avenida Gorlero",
      summary:
        "Travessia curta de barco até a ilha arborizada pela manhã e compras leves na península à tarde.",
      attractions: [
        {
          orderIndex: 1,
          name: "Ilha Gorriti",
          description:
            "Pegue o barco no porto (15 minutos de travessia) para caminhar entre os pinheiros e aproveitar a Playa Honda de águas calmas. Reserve 3h.",
          bestTimeToVisit: "Manhã · 10h00 às 13h00",
          curiosities:
            "A ilha serviu como ponto estratégico colonial no século XVIII e ainda guarda ruínas de antigas baterias de canhões.",
          physicalEffortWarning: null,
          transportTip: "Barco de travessia saindo do Puerto de Punta del Este",
          wikipediaTitle: "Gorriti Island",
          personaMatch: null,
          verificationStatus: "verified",
          latitude: -34.9562,
          longitude: -54.9698,
          address: "Isla Gorriti, Baía de Maldonado",
          diningOptions: [
            {
              name: "Il Baretto",
              category: "cost_benefit",
              specialty:
                "Tagliatelle artesanal ao ragu, pesca do dia grelhada e tiramisù clássico da casa",
              whyRecommended:
                "Trattoria comandada pela própria família na Calle 9 da península, conhecida pelas massas feitas à mão diariamente e pelo atendimento atencioso em salão intimista.",
              closedDay: "Aberto diariamente no verão",
              reservationTip: "Reserve para o jantar a partir das 20h30.",
              verificationStatus: "verified",
              priceRange: "$$",
              walkingMinutes: 8,
              latitude: -34.9631,
              longitude: -54.9462,
              address: "Calle 9, Península, Punta del Este",
            },
          ],
        },
      ],
    },
  ];

  let mvdIdx = 0;
  let puntaIdx = 0;

  const days: GeneratedItineraryDayDraft[] = schedules.map((sch) => {
    const weekdayPrefix = sch.weekday ? `${sch.weekday} · ` : "";
    const isPunta = fold(sch.city).includes("punta");

    if (sch.isCityTransferDay && isPunta) {
      return {
        dayNumber: sch.dayNumber,
        date: sch.date,
        title: `${weekdayPrefix}${puntaTransferDay.title}`,
        summary: puntaTransferDay.summary,
        sources: [
          {
            title: "Wikivoyage · Punta del Este",
            url: "https://pt.wikivoyage.org/wiki/Punta_del_Este",
          },
        ],
        attractions: puntaTransferDay.attractions,
      };
    }

    if (isPunta) {
      const bp = puntaDays[puntaIdx % puntaDays.length];
      puntaIdx += 1;
      return {
        dayNumber: sch.dayNumber,
        date: sch.date,
        title: `${weekdayPrefix}${bp.title}`,
        summary: bp.summary,
        sources: [
          {
            title: "Wikivoyage · Punta del Este",
            url: "https://pt.wikivoyage.org/wiki/Punta_del_Este",
          },
        ],
        attractions: bp.attractions,
      };
    }

    // If Monday in Montevideo, avoid Teatro Solís (index 0) and pick Rambla/outdoors (index 1)
    if (sch.isMonday && mvdIdx === 0) {
      mvdIdx = 1;
    }
    const bp = mvdDays[mvdIdx % mvdDays.length];
    mvdIdx += 1;
    return {
      dayNumber: sch.dayNumber,
      date: sch.date,
      title: `${weekdayPrefix}${bp.title}`,
      summary: bp.summary,
      sources: [
        {
          title: "Wikivoyage · Montevidéu",
          url: "https://pt.wikivoyage.org/wiki/Montevid%C3%A9u",
        },
      ],
      attractions: bp.attractions,
    };
  });

  return {
    summary: {
      aboutDestination:
        "A combinação de Montevidéu e Punta del Este une a cultura histórica e as parrillas clássicas da capital ao verão atlântico, arquitetura costeira e gastronomia autoral de Maldonado.",
      whatYouWillDo: `Em ${days.length} dias com datas e dias da semana reais, o roteiro percorre Ciudad Vieja, Teatro Solís, Mercado del Puerto e Rambla em Montevidéu antes da troca de cidade rumo a Casapueblo, La Mano e José Ignacio.`,
      whyDoIt:
        "A distribuição respeita a troca de hospedagem entre cidades, evita fechamentos de segunda-feira e destaca reservas essenciais de janeiro em Punta del Este.",
    },
    days,
  };
}

/**
 * Resolves a rich deterministic Engine v2 scenario when destination matches one of the flagship
 * golden cities (Paris, Londres, Montevidéu + Punta del Este). Returns null for generic destinations.
 */
export function tryBuildFlagshipMockItinerary(
  input: GenerateItineraryInput
): GeneratedItineraryBundle | null {
  const schedules =
    input.daySchedules && input.daySchedules.length > 0
      ? input.daySchedules
      : buildItineraryDaySchedules({
          startDate: input.startDate,
          targetDayNumbers: input.targetDayNumbers,
          destination: input.destination,
          country: input.country,
          tripLegs: input.tripLegs ?? null,
          selectedHotels: input.selectedHotels ?? null,
        });

  const destKey = fold(
    [
      input.destination,
      input.country,
      ...(input.tripLegs?.map((l) => l.city) ?? []),
    ].join(" ")
  );

  if (destKey.includes("paris")) {
    return buildParisScenario(input, schedules);
  }
  if (destKey.includes("londres") || destKey.includes("london")) {
    return buildLondonScenario(input, schedules);
  }
  if (
    destKey.includes("montevideu") ||
    destKey.includes("montevideo") ||
    destKey.includes("punta del este")
  ) {
    return buildUruguayMultiCityScenario(input, schedules);
  }

  return null;
}
