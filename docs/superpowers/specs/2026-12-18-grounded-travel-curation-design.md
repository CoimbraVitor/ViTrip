# ViTrip — Projeto 1: Curadoria Confiável com Fontes Reais, Restaurantes de Verdade e Fotos Verificadas

**Data:** 2026-12-18
**Status:** Pronto para aprovação do usuário (pós-revisão técnica)
**Escopo:** Projeto 1 de 2 (o Projeto 2 — simplificação de Hotéis e remoção da aba dedicada — será desenhado e executado separadamente após a conclusão deste).

---

## 1. Intenção e Porquê

Hoje o ViTrip gera roteiros e sugestões de *Próxima Viagem* usando o `gemini-3.5-flash-lite` puramente da memória do modelo, sem busca na internet, sem base aberta de destinos, sem fotos e sem fontes clicáveis. Na prática, isso gera dois problemas graves que destroem a confiança no aplicativo:

1. **Alucinação e sugestões sem sentido:** no *Próxima Viagem*, a IA sugeriu destinos sem apelo turístico (ex.: Três Rios) e inventou pontos turísticos inexistentes.
2. **Roteiros rasos e "inflados" com enchimento:** na viagem real de Montevidéu e Punta del Este (7 dias), para atingir o mínimo de 3 itens por dia, a IA cadastrou o próprio hotel (*Smart Hotel Montevideo*, *Hotel Romimar*) e a rodoviária (*Terminal Tres Cruces*) como "atrações", misturou bares/restaurantes no meio das atrações (*Bar Fun Fun*) e entregou recomendações gastronômicas genéricas sem comprovação de qualidade e sem fotos visuais.

O objetivo deste projeto é transformar o ViTrip em um **curador confiável** — capaz tanto de **enriquecer um roteiro de agência** (via PDF anexado) quanto de **montar um roteiro completo e rico do zero** dispensando agência — mantendo **100% de custo R\$ 0** (sem Google Cloud Billing, sem Google Places API, sem cartão de crédito).

---

## 2. Objetivos, Não-Objetivos e Anti-Objetivos

### Objetivos (Goals)
- **Curadoria ancorada na realidade (100% gratuita):** fundamentar o gerador de roteiro e o *Próxima Viagem* combinando o guia humano aberto **Wikivoyage** + **Google Search Grounding nativo do Gemini** (`tools: [{ googleSearch: {} }]`, usando a chave gratuita já existente no AI Studio).
- **Fontes verificáveis e clicáveis:** persistir e exibir os links reais consultados (`groundingChunks` + Wikivoyage) **por dia do roteiro** (filtrados por cidade/relevância em viagens multi-destino), em cada destino do *Próxima Viagem* e nos alertas de Segurança/Logística da Revalidação.
- **Zero enchimento e separação rigorosa de categorias:**
  - Proibir estritamente hotéis, pousadas, aeroportos, rodoviárias, terminais, transfers e check-in/check-out na lista de atrações (no prompt, no schema **e** em um filtro de validação pós-IA determinístico).
  - Proibir bares/restaurantes/cafés/churrascarias de entrarem como atração principal — eles pertencem exclusivamente à seção **Onde Comer & Beber** (com exceção explícita de mercados históricos/culturais reconhecidos como *Mercado del Puerto*, *Time Out Market* ou *Mercado Municipal*, que são atrações em si).
- **Personalização real por Persona:** a pesquisa na web deve buscar não apenas os clássicos obrigatórios da cidade, mas também **garimpos reais ligados aos interesses das personas** cadastradas (ex.: psicologia, tecnologia, arquitetura, gastronomia, baixa mobilidade) e destacar na UI o porquê da escolha.
- **Restaurantes confiáveis e úteis:** aumentar a qualidade das recomendações gastronômicas (2 a 3 opções reais e bem avaliadas na web por período/região, com prato típico/especialidade, faixa de preço e justificativa real do porquê ir, nunca um nome genérico solto).
- **Fotos reais verificadas (nunca foto errada):** buscar automaticamente foto real de cada atração via **Wikipedia (`pt`/`en`/`es`, título exato com redirecionamento + guarda de coordenadas)** e **Wikimedia Commons** (com guarda estrita de correspondência). Quando não houver correspondência confiável (ex.: restaurante local pequeno ou vinícola sem página própria), **não exibir nenhuma imagem** — melhor limpo do que uma foto errada ou stock genérico.
- **Possibilidade de refazer roteiros ruins já existentes:** permitir ao usuário **regerar um dia específico** ou **refazer o roteiro inteiro** de uma viagem já criada (ex.: substituir o roteiro raso atual de Montevidéu pelo novo motor curado, com confirmação de 2 passos para não perder edições acidentalmente).
- **Enriquecimento de roteiro de agência:** quando houver PDF de roteiro da agência anexado, manter os passeios já contratados como espinha dorsal, preencher lacunas reais do dia, sugerir restaurantes reais por perto e acrescentar dicas verificadas da web ligadas às personas.

### Não-Objetivos (Non-Goals)
- Não integrar Google Places API, TripAdvisor API paga, Foursquare pago ou qualquer serviço que exija cadastro de cartão de crédito.
- Não alterar a aba de Hotéis nem remover o fluxo A/B/C neste projeto (isso pertence exclusivamente ao **Projeto 2**).
- Não rodar nenhuma chamada automática de IA ao abrir páginas — toda geração/regeração continua 100% sob demanda no clique do usuário com idempotência.
- Não buscar fotos aleatórias em bancos genéricos (Unsplash/Pexions por palavra-chave solta), pois tendem a mostrar fotos de outros lugares.

### Anti-Objetivos (Anti-Goals — o que tornaria o projeto um fracasso mesmo funcionando tecnicamente)
- Exibir foto que não corresponde ao local real (ex.: capa de álbum ou outro prédio da cidade).
- Continuar colocando hotel, aeroporto, rodoviária ou bar comum na lista de atrações.
- Quebrar o orçamento de tempo da Vercel (`maxDuration = 60` segundos) causando timeout `504` em viagens de 7 dias.
- Exibir "fontes falsas" fabricadas pelo LLM (URLs inventadas ou genéricas como `"Revalidação ViTrip (Gemini)"`). Toda URL exibida deve vir de `groundingMetadata.groundingChunks`, do Wikivoyage/Wikipedia ou do Google Maps Search oficial.

---

## 3. Restrições Técnicas & Produto

- **Custo zero:** apenas `GEMINI_API_KEY` existente (AI Studio free tier / BYOK) + APIs públicas abertas sem chave (`wikivoyage.org`, `wikipedia.org`, `commons.wikimedia.org`, `photon.komoot.io`).
- **Tempo limite serverless:** `maxDuration = 60` nas rotas da Vercel (`/api/trips/[id]/generate-itinerary`, `/api/next-trip`). O pipeline de 2 etapas + Wikivoyage + fotos deve completar com folga abaixo de 45 segundos (usando timeouts curtos nas fontes externas, concorrência controlada e fallback gracioso se o Wikivoyage ou Wikimedia demorarem).
- **Arquitetura Hexagonal:** novas integrações (`wikivoyage-client.ts`, `wikimedia-photo-client.ts`) ficam em `src/infrastructure/`, abstraídas por interfaces/ports em `src/domain/`, mantendo `npm run arch:check` 100% limpo.
- **Compatibilidade com Supabase / Migrations aditivas:** novas colunas no banco (`itinerary_days.sources` JSONB, `attractions.image_url`, `attractions.image_attribution`, `attractions.persona_match`, `dining_recommendations.why_recommended`) devem ter migration aditiva com RLS mantido **e** fallback gracioso (`isMissingColumnError`) nos repositórios caso a migration ainda não tenha sido aplicada.
- **Modo `MOCK_AI=true` e `/demo`:** devem continuar funcionando com 0 tokens e incluir exemplos realistas de fotos (URLs estáveis da Wikimedia Commons dos monumentos de Lisboa/Sintra) e fontes reais (Wikivoyage/Wikipedia) para QA visual e testes automatizados.
- **Zero PII / zero segredos no Git.**

---

## 4. Abordagens Consideradas e Escolha

| Abordagem | Resumo | Trade-offs | Status |
| :--- | :--- | :--- | :--- |
| **1. Curadoria em 2 Etapas (Wikivoyage + Google Search Grounding + Fotos Verificadas)** | Passo 1 coleta Wikivoyage + pesquisa real na web via `googleSearch` (clássicos, garimpos por persona e restaurantes reais) guardando URLs reais. Passo 2 estrutura o JSON com travas anti-enchimento e filtro pós-IA. Passo 3 enriquece com fotos verificadas da Wikipedia/Wikimedia e refina coordenadas. | ~12–20s por geração (2 chamadas Gemini), mas entrega roteiro completo de uma vez, sem alucinações, com fontes reais e fotos verificadas a R\$ 0. | **Escolhida pelo usuário** |
| **2. Apenas Google Search Grounding + Prompt Rígido** | Só ativa `googleSearch` nas chamadas atuais sem Wikivoyage nem fotos. | Mais rápido de construir, mas não resolve a ausência de fotos visuais e perde a âncora humana do Wikivoyage. | Descartada |
| **3. Curadoria Interativa em 2 Telas ("Aprovar lugares antes de montar dias")** | Mostra primeiro um catálogo curado com foto/fonte para o usuário marcar o que quer antes de distribuir nos dias. | Máximo controle, mas adiciona tela intermediária e maior complexidade de fluxo agora. | Descartada (pode evoluir depois sobre a Abordagem 1) |

---

## 5. Arquitetura e Comportamento da Solução (Abordagem 1)

### 5.1. Pipeline de Curadoria do Roteiro (`generateAndPersistItinerary`)

1. **Coleta de Base Aberta (paralelo, timeout 3,5s, fail-safe):**
   - `WikivoyageClient` consulta `pt.wikivoyage.org` (com fallback para `en.wikivoyage.org`) para cada cidade do destino (ex.: `"Montevidéu"` e `"Punta del Este"` via `splitCompositeDestinations`), extraindo resumos concisos das seções *Ver / See*, *Fazer / Do* e *Comer / Eat* (limitado a ~4.000 caracteres totais para economizar tokens).
2. **Etapa 1 da IA — Pesquisa & Curadoria com `googleSearch` Grounding (Gemini):**
   - Chamada ao Gemini com `tools: [{ googleSearch: {} }]` (sem `responseSchema` estrito nessa etapa, pois o `googleSearch` grounding funciona com máxima qualidade e confiabilidade em texto estruturado/markdown antes da conversão em JSON).
   - O prompt instrui o pesquisador a buscar na web **separadamente**:
     - **Atrações clássicas obrigatórias** de substância (passeios de 1h–3h cada, agrupáveis por bairro).
     - **Garimpos alinhados às Personas** (ex.: se há viajante interessado em psicologia ou tecnologia, pesquisar museus temáticos, cafés literários, centros culturais/inovação ou experiências reais do destino ligados a esses interesses).
     - **Restaurantes e cafés reais bem avaliados** por região (com prato/especialidade e faixa de preço).
     - **Incorporação do PDF da agência** (se anexado): preserva os passeios contratados e pesquisa melhorias, lacunas e restaurantes ao redor deles.
   - O adaptador extrai todas as URLs reais de `response.candidates[0].groundingMetadata.groundingChunks` (deduplicadas, com título legível e domínio), descartando qualquer URL inválida ou redirecionamento quebrado.
3. **Etapa 2 da IA — Estruturação Estrita em JSON + Travas Anti-Enchimento:**
   - Recebe o dossiê pesquisado da Etapa 1 + lista de hotéis cadastrados (explicitamente marcada como **"PROIBIDO usar como atração — apenas referência geográfica"**) + datas + personas.
   - Produz o JSON estrito (`responseSchema` + Zod) com:
     - **4 a 5 atrações reais por dia inteiro** (3 em dia de chegada/partida), cada uma com `description` prática (o que fazer lá dentro, tempo de visita, dica real), `curiosities`, `transportTip`, `bestTimeToVisit`, `wikipediaTitle` (opcional — nome canônico limpo do monumento para facilitar a busca exata de foto), `personaMatch` (breve tag opcional explicando se foi escolhida por causa de uma persona, ex.: *"Indicado para interesse em tecnologia"*), e `diningOptions` (2 a 3 restaurantes/bares reais e verificados por dia distribuídos nas paradas certas).
   - **Filtro Determinístico Pós-IA (`src/domain/itinerary-guardrails.ts`):**
     - Remove automaticamente qualquer atração cujo nome bata com um hotel cadastrado na viagem ou contenha padrões de enchimento puro (`terminal rodoviário`, `aeroporto`, `check-in`, `check-out`, `transfer`, `hotel`, `pousada`, `hostel` — salvo monumentos históricos como *Hotel Nacional* / *Palácio*).
     - Detecta se algum bar/restaurante vazou como atração principal (ex.: nome começa com `Bar `, `Restaurante `, `Parrilla `, `Café ` sem ser ponto cultural) e o rebaixa ou sinaliza/remove da lista de atrações, movendo-o para `diningOptions` da atração vizinha quando cabível.
4. **Etapa 3 — Enriquecimento de Fotos Reais Verificadas + Coordenadas em Terra Firme (paralelo, concorrência 4, timeout 3s/item, fail-safe):**
   - `WikimediaPhotoClient` busca foto real **apenas** por correspondência confiável:
     1. Consulta exata por título (`titles=...&redirects=1`) na Wikipedia (`pt` → `es` → `en`) usando `wikipediaTitle` / nome limpo da atração.
     2. **Guarda de veracidade:** valida se o artigo retornado tem coordenadas próximas (≤ 25 km da atração, quando disponíveis no artigo) **ou** se o título normalizado corresponde ao nome da atração (nunca aceita páginas genéricas da cidade inteira como *"Montevidéu"* nem arquivos não-fotográficos como `.svg`, logos ou capas).
     3. Se encontrar foto válida, grava `imageUrl` (thumbnail `800px` Wikimedia) e `imageAttribution` (ex.: `"Wikimedia Commons · Teatro Solís"`). Se não houver certeza, deixa `imageUrl = null`.
   - Mantém `refineCoastalAttractionCoordinates` (Photon/OSM) para coordenadas costeiras em terra firme.
5. **Política de Degradação Transparente (Decisão 2-A):**
   - Se `googleSearch` grounding falhar, exceder cota diária ou retornar `0` fontes web válidas em todos os modelos candidatos, o pipeline **não trava o usuário**: degrada de forma explícita usando o guia **Wikivoyage** (no roteiro) + travas anti-enchimento e retorna `degraded: true` + `degradedReason` para a UI exibir um banner amarelo honesto (*"Busca web indisponível agora — roteiro montado com Wikivoyage/IA sem fontes web verificadas; revise os locais"*). Nunca fabrica URLs falsas nem finge verificação.
6. **Persistência & Modos de Geração / Regeração (Decisão 1-A):**
   - **Fontes por dia (`itinerary_days.sources` — decisão técnica do construtor):** os `groundingChunks` da Etapa 1 + URL(s) do Wikivoyage são filtrados por cidade/relevância de cada dia (ex.: dias de Montevidéu recebem fontes de Montevidéu + Wikivoyage Montevidéu; dias de Punta del Este recebem fontes de Punta del Este + Wikivoyage Punta del Este) e exibidos num acordeão discreto `"Fontes consultadas (N)"` abaixo do título do dia.
   - **3 modos explícitos em `POST /api/trips/[id]/generate-itinerary`** (`mode?: "fill_missing" | "replace_all" | "replace_day"`, `targetDayNumber?: number`):
     - `fill_missing` (padrão atual): idempotente, preenche apenas dias ausentes/vazios.
     - `replace_all` (**"Refazer roteiro"** — com `ConfirmActionButton` em 2 passos avisando que substitui todo o roteiro atual): gera o novo roteiro completo primeiro; somente após o sucesso da geração substitui os dias gerados (`1..totalTripDays`) de forma limpa, mantendo intactos eventuais dias extras cadastrados manualmente além do limite de 7 dias.
     - `replace_day` (**"Refazer este dia"** — com `ConfirmActionButton` em 2 passos no cabeçalho do dia): preserva atrações marcadas como **`visited = true`** ou criadas manualmente (**`source = "manual"`**) naquele dia, envia essas paradas bloqueadas + a lista de atrações dos demais dias ao Gemini para preencher apenas as lacunas restantes sem duplicatas, remove apenas as atrações antigas de IA não visitadas (`source = "ai" AND visited = false`) e reordena `order_index` de forma contígua após sucesso.

### 5.2. Pipeline Grounded do *Próxima Viagem* (`suggestNextTrips`)

- Passa a usar o mesmo padrão de **2 etapas com `googleSearch` Grounding** (com a mesma política de degradação transparente `degraded` / `degradedReason` caso a busca web falhe):
  1. **Pesquisa real:** busca destinos turísticos reais compatíveis com cidade de origem, orçamento, carro/sem carro, duração e personas — com regra explícita de **nunca sugerir a própria cidade de origem nem cidades sem infraestrutura turística real**.
  2. **Estruturação + Fontes:** retorna os 3 destinos com os 4–5 lugares concretos verificados + **fontes clicáveis (`sources`)** filtradas por destino (fallback para fontes da pesquisa geral quando o match por texto for parcial), salvas no `jsonb` existente + foto verificada do destino via Wikipedia quando houver correspondência exata.

### 5.2.1. Revalidação do Roteiro (`auditItinerary` — decisão técnica do construtor)

- Para cumprir integralmente o Anti-Objetivo #4 (zero fonte genérica `"Revalidação ViTrip (Gemini)"`), `auditItinerary` também recebe uma etapa leve de **`googleSearch` Grounding** para os pilares **Segurança** e **Logística** (mantendo **Open-Meteo** como fonte real do pilar **Clima**). Em caso de falha/cota da busca web, degrada transparentemente omitindo URLs falsas e marcando `degraded: true`.

### 5.3. Apresentação Visual (alinhada ao `DESIGN.md` Editorial)

- **Card de Atração (`DayItineraryMapView.tsx`):**
  - Quando `attr.imageUrl` existir, exibe uma foto editorial horizontal limpa (`aspect-[16/9]` ou `h-44 sm:h-48`, `object-cover`, `rounded-xl`, `loading="lazy"`) no topo/cabeçalho do card com crédito discreto (`Wikimedia Commons`). Quando `imageUrl` for `null`, o card continua limpo sem placeholder feio.
  - Quando houver ligação com uma persona (`personaMatch`), exibe um selo discreto editorial (`Para o grupo: ...`).
  - Na seção **Onde comer perto**, mostra nome, categoria, preço, tempo a pé, especialidade, **`whyRecommended`** (por que vale ir) e link direto para o Google Maps.
- **Barra de Fontes do Dia:**
  - Acordeão discreto abaixo do título do dia (`Fontes consultadas (N)`) listando chips clicáveis com título e domínio (ex.: `Wikivoyage · Montevidéu`, `Viaje na Viagem`, `TripAdvisor`, etc.) abrindo em nova aba.
- **Banner de Degradação Transparente:**
  - Quando a resposta da API retornar `degraded: true`, exibe um aviso amarelo claro no topo da seção informando que a pesquisa web estava indisponível naquele momento.
- **Card de *Próxima Viagem* (`NextTripOptionCard.tsx`):**
  - Exibe foto verificada do destino (quando disponível) e bloco recolhível `Fontes da pesquisa (N)` com links clicáveis reais.

### 5.4. Mudanças de Banco de Dados (Migration Aditiva + Fallback Gracioso)

Nova migration `supabase/migrations/202612180001_phase7_grounded_curation_photos_sources.sql`:
- `itinerary_days`:
  - `ADD COLUMN IF NOT EXISTS sources jsonb NOT NULL DEFAULT '[]'::jsonb`
- `attractions`:
  - `ADD COLUMN IF NOT EXISTS image_url text`
  - `ADD COLUMN IF NOT EXISTS image_attribution text`
  - `ADD COLUMN IF NOT EXISTS persona_match text`
- `dining_recommendations`:
  - `ADD COLUMN IF NOT EXISTS why_recommended text NOT NULL DEFAULT ''`
- `next_trip_suggestions`: nenhum DDL obrigatório (a coluna `suggestions` já é `jsonb`; cada opção ganha `sources?: AlertSource[]` e `imageUrl?: string | null` retrocompatíveis).
- RLS existente por `user_id` já cobre todas as novas colunas sem nenhuma alteração de política.
- `SupabaseItineraryRepository` mantém detecção `isMissingColumnError` em leitura e escrita (`createDay`, `createAttraction`, `createDining`) para continuar funcionando sem quebrar antes da migration ser aplicada no Supabase remoto.

---

## 6. O que Fica a Cargo do Construtor (Decisões de Implementação)

- Escolha exata do modelo Gemini na etapa de pesquisa vs. estruturação (ex.: tentar `gemini-2.5-flash` / `gemini-3-flash-preview` para `googleSearch` grounding com fallback seguro caso o modelo principal não suporte a tool naquela conta).
- Estratégia de cache em memória curto para consultas ao Wikivoyage/Wikipedia durante a mesma requisição e concorrência de chamadas externas.
- Detalhes de CSS/spacing das fotos nos cards mobile `390×844` e desktop `1280×800` seguindo `DESIGN.md` (zero overflow, `aspect-video` / `object-cover`, `alt` descritivo).
- Detalhes da UI do botão `Refazer este dia` / `Refazer roteiro` e cobertura de testes unitários para os guardrails anti-enchimento, extração de `groundingChunks`, validação de fotos Wikimedia e `replace_day` / `replace_all`.
