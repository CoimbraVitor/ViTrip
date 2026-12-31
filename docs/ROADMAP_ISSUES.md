# ViTrip — Roadmap & Backlog de Issues (Próxima Onda)

> **Documento vivo de handoff e planejamento.**
> Estruturado como 7 Issues autocontidas (prontas para virar GitHub Issues em `CoimbraVitor/ViTrip` ou ser executadas em sequência por qualquer sessão/agente sem perda de contexto).

## Referências Globais

- **Design System & Telas Aprovadas no Stitch:** `https://stitch.google.com/projects/4347710117535480192` (`projects/4347710117535480192`)
- **Direção Visual:** Proposta A — **Sol & Terracota** (`DESIGN.md`, fontes self-hosted `Rubik` + `Plus Jakarta Sans` + `Spline Sans Mono` em `src/app/fonts/*.woff2`).
- **Mascote / Logo Oficial:** **Pino** (Conceito 1 aprovado em `screens/mascote-e-logo/MascoteConcepts.html`).
- **Stack Mantida (R$ 0):** Next.js 15 App Router na **Vercel** (`netlify.toml` preservado) + **Supabase** (Postgres, Auth, Storage, `pgvector`, RLS estrito). Sem migração para Cloudflare neste ciclo.
- **Regras Obrigatórias:**
  - `npm run arch:check`, `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build` e `scripts/verify-vitrip.mjs` (`MOCK_AI=true`, mobile `390×844` + desktop `1280×800`, Light + Dark).
  - Nunca usar `next/font/google` (quebra na Vercel com Next 15.5.29 — manter `next/font/local`).
  - Zero menção a "portfólio" na seção do criador (tom profissional, focado no produto).
  - Zero jargão técnico ("PNG") na interface do Passaporte/Stories (usar `"Compartilhar"`, `"Postar nos Stories"`, `"Postar no Instagram"`, `"Salvar imagem"`).
  - Nenhuma PII em Git; migrations sempre aditivas e com RLS por `user_id`.

---

## Ordem Sugerida de Execução

1. **Issue #1** — Mascote Pino (Logo Oficial + PWA Icon) & Landing Page Pública (`/`)
2. **Issue #2** — Mapa Editorial Limpo (CartoDB Voyager/Dark Matter) & Seletor Ícone + Rótulo
3. **Issue #3** — Download de PDF Anexado + Proteção Anti-Abuso (5 MB & Validação `%PDF-`)
4. **Issue #4** — Padronização de Autocomplete & Pré-preenchimento em Todos os Formulários
5. **Issue #5** — BYOK Multi-Provedor de IA + Fallback Automático (1ª → 2ª Prioridade) + Tutorial Direto
6. **Issue #6** — Passaporte (Lugares Visitados) + Postar no Instagram (Estilo Strava)
7. **Issue #7** — QA End-to-End, Atualização do `verify-vitrip.mjs` e Deploy em Produção

---

## Issue #1 — Mascote Pino (Logo Oficial + PWA Icon) & Landing Page Pública (`/`)

- **Labels:** `feat`, `brand`, `ui`, `landing-page`
- **Referência Stitch:**
  - `screens/mascote-e-logo/MascoteConcepts.html` (`node_4668215425779077738`) — **Pino**
  - `screens/00-landing-page/LandingPageDesktop.html` (`node_17643195930821871461`)
  - `screens/00-landing-page/LandingPageMobile.html` (`node_12389748636552730560`)

### Contexto & Objetivo
Substituir o símbolo geométrico atual pelo mascote **Pino** como ícone oficial do ViTrip e criar uma **Landing Page pública** na rota `/` para visitantes não autenticados (quem já está logado continua sendo redirecionado diretamente para `/trips`).

### Escopo Técnico
- **Mascote Pino:**
  - Atualizar `src/components/brand/ViTripLogo.tsx` com SVG leve do **Pino** (suportando estados opcionais `idle`, `happy`, `thinking` com respeito a `prefers-reduced-motion`).
  - Atualizar `src/app/icon.svg` e ícones PWA (`src/app/manifest.ts`) com o Pino em alto contraste.
- **Landing Page Pública (`src/app/page.tsx` + `src/components/landing/*`):**
  - Visitante deslogado vê a Landing Page completa; usuário autenticado (`supabase.auth.getUser()`) vai direto para `/trips`.
  - **Hero com animação BYOK no H1** (inspirado em `glendy.ai`): `"Planeje viagens incríveis com o [Gemini / OpenAI / Claude / Groq / OpenRouter]"` alternando suavemente nome + ícone oficial do provedor a cada ~2,5s (estático quando `prefers-reduced-motion: reduce`).
  - CTAs principais: `"Começar grátis"` (`/login`) e `"Explorar demonstração"` (`/demo`).
  - **Equação BYOK + Fallback em 2 cards** (sua chave criptografada em AES-256-GCM + reserva automática se acabar cota).
  - **Preview real do produto** (Mapa + Roteiro, Guia de Restaurantes em 4 faixas, Carteira Offline e Passaporte).
  - **Card inclinado `R$ 0`** (software gratuito, sem assinatura, sem anúncios).
  - **Seção "Quem está por trás do ViTrip":** avatar `https://github.com/CoimbraVitor.png`, nome **Vitor Coimbra** (`@CoimbraVitor`), links para GitHub e LinkedIn, texto profissional e sério sobre engenharia e produto (**sem nenhuma menção a "portfólio"**).
  - Banner final terracota com Pino acenando + CTA.

### Critérios de Aceitação
- [ ] Logo do **Pino** aparece no Header, Login, Landing, Favicon e PWA Manifest.
- [ ] Rota `/` renderiza Landing Page em 200 OK para visitantes deslogados em Light e Dark Mode (`390×844` e `1280×800`, 0 overflow horizontal).
- [ ] H1 cicla os nomes e logos dos 5 provedores de IA suavemente (e congela se `prefers-reduced-motion` estiver ativo).
- [ ] Seção do criador exibe foto real do GitHub (`CoimbraVitor.png`) e copy profissional sem mencionar "portfólio".
- [ ] Usuário autenticado acessando `/` continua indo para `/trips`.

---

## Issue #2 — Mapa Editorial Limpo (CartoDB Voyager/Dark Matter) & Seletor Ícone + Rótulo

- **Labels:** `feat`, `ui`, `map`, `ux`
- **Referência Stitch:**
  - `screens/02-roteiro-mapa/RoteiroMapa.html` (`node_7749523496474675083`)
  - `screens/03-guia-restaurantes/GuiaRestaurantes.html` (`node_5441600489413828574`)

### Contexto & Objetivo
Elevar a legibilidade do mapa interativo (que hoje usa Esri Street com excesso de ruído visual) e atualizar a barra de abas internas da viagem para o seletor estilo Airbnb (**ícone acima do rótulo**) aprovado no Stitch.

### Escopo Técnico
- **Mapa Cartográfico Limpo (`src/components/map/TripDayMapClient.tsx`, `src/components/itinerary/DayItineraryMapView.tsx`):**
  - Trocar tiles padrão para **CartoDB Voyager** (`https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png`) no Light Mode e **CartoDB Dark Matter** (`dark_all`) no Dark Mode — gratuitos, sem API key, visual editorial limpo estilo Apple Maps.
  - Manter fallback automático (`tileerror` listener) para Esri World Street / Esri Dark Gray caso algum tile Carto falhe.
  - No mobile (`< lg`), exibir o mapa edge-to-edge com o bottom sheet arrastável por baixo e ocultar a lista redundante de paradas embaixo do mapa (mantendo o trilho lateral no desktop `lg:`).
- **Seletor Ícone + Rótulo (`src/components/ui/TripTabs.tsx`):**
  - Atualizar todas as abas internas da viagem (`Mapa`, `Restaurantes`, `Resumo`, `Carteira`, `Viajantes`, `IA & Docs`, `Editar`) para o padrão ícone acima do texto, com halo terracota suave no ícone ativo, indicador sublinhado animado, alvos >= `44×44px` e acessibilidade WAI-ARIA (`ArrowLeft`/`ArrowRight`/`Home`/`End`) preservada.

### Critérios de Aceitação
- [ ] Mapa carrega tiles CartoDB Voyager (Light) e CartoDB Dark Matter (Dark) sem erros de console, com fallback automático testado.
- [ ] Mobile `390×844` exibe mapa limpo + bottom sheet arrastável sem duplicação do trilho de paradas abaixo do mapa.
- [ ] Seletor ícone + rótulo funciona igualmente em `/trips/[id]` e `/demo`, preservando sincronização `?tab=...` e teclado WAI-ARIA.

---

## Issue #3 — Download de PDF Anexado + Proteção Anti-Abuso (5 MB & Validação `%PDF-`)

- **Labels:** `feat`, `security`, `documents`, `storage`

### Contexto & Objetivo
Hoje o usuário consegue anexar PDFs (roteiro da agência, vouchers, apólice), mas não consegue **baixá-los novamente** em outro computador/dispositivo. Além disso, precisamos endurecer o upload contra abuso de armazenamento no Supabase Storage (limite de 5 MB + validação real de magic bytes `%PDF-`).

### Escopo Técnico
- **Endpoint Seguro de Download (`src/app/api/trips/[id]/documents/[docId]/download/route.ts`):**
  - Autenticar com `supabase.auth.getUser()` (401 se deslogado).
  - Buscar registro em `trip_documents` sujeito a RLS (`id = docId` e `trip_id = id`), retornando 404 se não pertencer ao usuário.
  - Gerar URL assinada curta (60s) com `supabase.storage.from("trip-documents").createSignedUrl(storagePath, 60, { download: fileName })` ou transmitir o stream com `Content-Type: application/pdf` e `Content-Disposition: attachment; filename="..."` + `X-Content-Type-Options: nosniff`.
- **Botão "Baixar PDF" (`src/components/trips/TripAiRagTab.tsx`):**
  - Adicionar botão acessível `"Baixar PDF"` (com ícone `Download`, alvo >= 44px) em cada documento anexado na lista da aba `IA & Docs` (e feedback claro caso dê erro).
- **Proteção Anti-Abuso no Upload:**
  - Centralizar constante `MAX_PDF_BYTES = 5 * 1024 * 1024` (5 MB) e validador puro `validatePdfUpload(file, bytes)` em `src/domain/` ou `src/infrastructure/pdf/`:
    - Rejeitar arquivos > 5 MB no cliente **e** no servidor (`413 Payload Too Large` com mensagem clara em PT-BR).
    - Validar extensão `.pdf`, MIME permitido e **assinatura real de magic bytes `%PDF-`** nos primeiros 5 bytes do buffer (`400 Bad Request` se arquivo renomeado/forjado).
  - Aplicar em:
    - `src/app/api/trips/[id]/documents/route.ts`
    - `src/app/api/trips/extract-pdf/route.ts`
    - `src/components/trips/TripAiRagTab.tsx`
    - `src/components/trips/NewTripForm.tsx`
    - `src/components/trips/TripPdfPrefillPanel.tsx`

### Critérios de Aceitação
- [ ] Qualquer PDF anexado pode ser baixado em 1 clique na aba `IA & Docs` (inclusive a partir de outro dispositivo).
- [ ] Endpoint de download retorna `401` sem sessão e `404` para documentos de outro usuário (isolamento multi-tenant).
- [ ] Upload de arquivo > 5 MB ou arquivo `.txt`/`.jpg` renomeado para `.pdf` é bloqueado com erro claro no servidor e no cliente.
- [ ] Testes unitários cobrindo magic bytes `%PDF-`, tamanho > 5 MB e sanitização de nome de arquivo.

---

## Issue #4 — Padronização de Autocomplete & Pré-preenchimento em Todos os Formulários

- **Labels:** `feat`, `ux`, `forms`

### Contexto & Objetivo
Garantir que **nenhum** formulário do aplicativo obrigue o usuário a digitar na mão cidades, países, aeroportos, endereços, coordenadas cruas ou datas em texto livre quando existe sugestão/seletor estruturado.

### Mapa de Lacunas Auditadas no Código Atual
| Formulário / Arquivo | Campo Atual (Gap) | Melhoria Obrigatória |
| :--- | :--- | :--- |
| `src/components/next-trip/NextTripPanel.tsx` | `#next-origin` ("Cidade de saída") é `<input>` simples; `#next-season` é texto livre | Trocar `#next-origin` por `PlaceAutocomplete mode="city"`; adicionar chips rápidos de sugestão em `#next-season` (`Verão`, `Outono`, `Inverno`, `Primavera`, `Feriado prolongado`) mantendo texto livre |
| `src/components/trips/TripItineraryTab.tsx` (`AddDiningForm`, L84–146) | `name` é `<input>` simples; `latitude` e `longitude` obrigam digitação manual; `priceRange` é texto livre | Substituir por `PlaceAutocomplete mode="address"` (preenchendo nome + `lat`/`lng` automaticamente e ocultando coordenadas atrás de toggle opcional "Ajustar coordenadas") + `<select>` para `priceRange` (`$`, `$$`, `$$$`, `$$$$`) |
| `src/components/trips/TripItineraryTab.tsx` (`AddAttraction`, L807–817) | `#attr-best-time` é texto livre | Adicionar chips rápidos de período (`Manhã`, `Tarde`, `Noite`, `Pôr do sol`) que preenchem ou complementam o campo |
| `src/components/wallet/WalletHotelForm.tsx` (L125–140, L218–230) | `#wallet-hotel-city` é `<input>` simples; `#wallet-hotel-meal` é texto livre | Trocar `#wallet-hotel-city` por `PlaceAutocomplete mode="city"` (sincronizando com a cidade vinda do endereço); adicionar sugestões rápidas para `#wallet-hotel-meal` (`Café da manhã incluído`, `Sem café`, `Meia pensão`, `All inclusive`) |
| `src/components/trips/TripDetailClient.tsx` (Add Flight, L575–684) | `#flight-dep-airport` / `#flight-arr-airport` são inputs crus de 3 letras; `#flight-dep-at` / `#flight-arr-at` são texto livre; `#flight-airline` e `#flight-baggage` são texto livre | Criar `AirportCombobox` local leve (top aeroportos BR + América do Sul + Europa + EUA + Ásia, busca por cidade ou código IATA, permitindo código IATA customizado de 3 letras), trocar horários para `type="datetime-local"` e adicionar sugestões rápidas para companhia aérea e franquia de bagagem |
| `src/components/trips/NewTripForm.tsx` & `TripSettingsTab.tsx` | Já usam `PlaceAutocomplete` + `CountryCombobox` + `type="date"` | Revisar consistência visual, acessibilidade por teclado e comportamento mobile (zero regressões) |

### Critérios de Aceitação
- [ ] Todos os 6 formulários acima usam autocomplete / combobox / seletor estruturado em campos de entidade fixa.
- [ ] Nenhum formulário exige digitação manual de latitude/longitude no fluxo padrão.
- [ ] Busca por cidade/país/aeroporto continua permitindo entrada livre/customizada como fallback (não trava destinos raros).
- [ ] Novo formulário do Passaporte (Issue #6) já nasce usando `CountryCombobox` + `PlaceAutocomplete mode="city"`.

---

## Issue #5 — BYOK Multi-Provedor de IA + Fallback Automático (1ª → 2ª Prioridade) + Tutorial Direto

- **Labels:** `feat`, `ai`, `byok`, `settings`, `database`
- **Referência Stitch:** `screens/05-ajustes-ia/AjustesIaByok.html` (`node_13560575608363672113`)

### Contexto & Objetivo
Expandir o BYOK do ViTrip além do Gemini, permitindo que o usuário configure **Google Gemini, OpenAI, Anthropic (Claude), Groq ou OpenRouter** usando sua própria chave criptografada, com **tutorial em 30 segundos + link direto** para a página de criação da chave e **fallback automático** da 1ª prioridade para a 2ª prioridade caso ocorra erro de cota (`429`), timeout ou indisponibilidade (`503`).

### Escopo Técnico
- **Banco de Dados (Migration Aditiva + RLS):**
  - Nova tabela `user_ai_providers` (ou extensão retrocompatível de `user_settings`): `id`, `user_id`, `provider` (`gemini` | `openai` | `anthropic` | `groq` | `openrouter`), `model`, `encrypted_api_key` (AES-256-GCM com `APP_ENCRYPTION_KEY`), `priority` (`1` = Principal, `2` = Reserva, `null` = inativo), `enabled`, `created_at`, `updated_at`.
  - Migração transparente de quem já tem `gemini_api_key_encrypted` em `user_settings` (sem quebrar contas existentes).
  - RLS estrito (`auth.uid() = user_id`), chave descriptografada **apenas** no servidor.
- **Arquitetura Hexagonal (`src/infrastructure/ai/`):**
  - Manter `GeminiAiAdapter` existente (incluindo Search Grounding e embeddings quando Gemini estiver disponível).
  - Criar `OpenAiCompatibleAiAdapter` com `fetch` nativo (zero SDKs pesados) — cobre **OpenAI, Groq e OpenRouter** com um único adaptador parametrizado por `baseUrl` e headers.
  - Criar `AnthropicAiAdapter` leve via `fetch` para **Claude**.
  - Criar `FallbackAiAdapter` decorando `AiProviderPort`:
    - Executa o provedor Principal (1ª prioridade).
    - Em falhas recuperáveis (`429 RESOURCE_EXHAUSTED`, timeout, `503`, `401/403` quando há reserva), dispara automaticamente o provedor Reserva (2ª prioridade).
    - Retorna metadados `usedProvider` e `fallbackFrom` para transparência na UI (ex.: `"Gerado com OpenAI (fallback automático do Gemini)"`).
  - Manter `MOCK_AI=true` 100% determinístico e funcional.
- **UI `/settings` (`src/components/settings/ByokSettingsForm.tsx`):**
  - Seguir exatamente a tela `05` aprovada no Stitch:
    - Lista de provedores com **logos oficiais** (Gemini, OpenAI, Claude, Groq, OpenRouter), badge de status (`Principal`, `Reserva`, `Não configurado`) e seleção de modelo recomendado.
    - Card limpo **"Reserva automática (Fallback)"** exibindo **apenas os logos oficiais** `[Principal] → [Reserva]` + botão `Inverter` + toggle ativar/desativar (sem ícones azuis ou quadrados numerados `1º`/`2º`).
    - Acordeão/bloco inline **"Como pegar sua chave em 30 segundos"** com passo a passo curto + botão externo direto para cada console oficial (Google AI Studio, OpenAI Platform, Anthropic Console, Groq Console, OpenRouter Keys).
    - Botão `Testar chave` (valida e mostra latência em ms sem gastar cota desnecessária) + `Salvar`.

### Critérios de Aceitação
- [ ] Usuário configura 1 ou 2 provedores com chaves criptografadas em repouso (nunca devolvidas em texto plano à UI).
- [ ] Falha simulada no provedor Principal (ex.: `429` ou timeout) aciona automaticamente o Reserva e conclui a geração de roteiro / próxima viagem / auditoria sem travar o usuário.
- [ ] Tela `/settings` exibe logos oficiais dos provedores, card de fallback limpo e links diretos + tutorial para todos os 5 provedores.
- [ ] Testes unitários validando `FallbackAiAdapter`, criptografia AES-256-GCM e `OpenAiCompatibleAiAdapter`.

---

## Issue #6 — Passaporte (Lugares Visitados) + Postar no Instagram (Estilo Strava)

- **Labels:** `feat`, `passport`, `social-share`, `database`
- **Referência Stitch:**
  - `screens/06-passaporte/Passaporte.html` (`node_6539760596004575581`)
  - `screens/07-passaporte-story/PassaporteStoryExport.html` (`node_5939023776069746559`)
  - `screens/08-passaporte-mapa-completo/PassaporteMapaCompleto.html` (`node_10794078638937774732`)

### Contexto & Objetivo
Criar a aba **Passaporte** (`/passport`), onde o usuário visualiza em um mapa-múndi editorial todos os lugares que já visitou (unificando automaticamente viagens já concluídas do ViTrip com registros adicionados diretamente, **sem qualquer etiqueta/distinção "Manual" vs "ViTrip"**) e gera uma arte pronta estilo Strava para **Postar no Instagram / Stories**.

### Escopo Técnico
- **Banco de Dados (Migration Aditiva + RLS):**
  - Nova tabela `visited_places`: `id`, `user_id`, `country_code` (ISO-2/ISO-3), `country_name`, `city`, `visited_month` (1..12, opcional), `visited_year` (opcional), `trip_id` (UUID nullable FK `trips.id` `ON DELETE SET NULL`), `created_at`.
  - RLS estrito (`auth.uid() = user_id`).
  - Helper de domínio (`src/domain/passport.ts`): unifica viagens concluídas (`end_date < hoje`) + `visited_places` deduplicados por `(country_code, city)` em uma única lista ordenada cronologicamente, calculando `países`, `cidades`, `% do mundo` (sobre 195 países) e `continentes` (`/7`).
- **Página `/passport` (`src/app/passport/page.tsx` + `src/components/passport/*`):**
  - Mapa-múndi vetorial leve usando `world-atlas` TopoJSON (~45 KB, R$ 0, zero API key) pintando países visitados em Sol & Terracota (`#FD5832`) e o resto em superfície neutra.
  - Cards de progresso: `Países`, `Cidades`, `% do mundo`, `Continentes`.
  - Lista unificada `"Lugares visitados"` (sem badges de origem) com busca rápida e botão `"Adicionar lugar"` usando `CountryCombobox` + `PlaceAutocomplete mode="city"` + Mês/Ano.
  - Disponibilizar versão demonstrativa no `/demo` ou link de preview.
- **Modal "Postar no Instagram" (Telas `07` e `08` do Stitch):**
  - Linguagem 100% humana: `"Postar no Instagram"`, `"Compartilhar nos Stories"`, `"Salvar imagem"` (zero termo técnico "PNG").
  - Alternador de 2 modos:
    1. **`Última viagem`** (destaca o destino mais recente com mapa focado/silhueta + estatísticas limpas estilo Strava).
    2. **`Mapa completo`** (mapa-múndi completo pintado + métricas globais `países · cidades · % do mundo · continentes`).
  - Toggle **`Fundo transparente`** (sticker limpo para colar por cima de qualquer foto nos Stories) vs **`Fundo escuro editorial`** (pronto para postar direto).
  - Renderização client-side em alta resolução (`1080×1920`, HTML5 `<canvas>`) com assinatura discreta do **Pino + ViTrip**, botão primário `Compartilhar nos Stories` (`navigator.share` com arquivo quando suportado) e fallback 1-clique `Salvar imagem`.

### Critérios de Aceitação
- [ ] `/passport` renderiza mapa-múndi interativo, estatísticas corretas e lista unificada (sem distinguir manual vs viagem cadastrada).
- [ ] Adicionar e remover lugar visitado funciona com `CountryCombobox` + `PlaceAutocomplete` e atualiza mapa + métricas instantaneamente.
- [ ] Modal `"Postar no Instagram"` gera imagem `1080×1920` nítida nos 2 modos (`Última viagem` e `Mapa completo`) e com opção de fundo transparente ou sólido, contendo marca discreta do Pino + ViTrip.
- [ ] Funciona em Light e Dark Mode sem overflow em `390×844` e `1280×800`.

---

## Issue #7 — QA End-to-End, Atualização do `verify-vitrip.mjs` e Deploy em Produção

- **Labels:** `qa`, `tests`, `release`

### Contexto & Objetivo
Fechar o ciclo com verificação real ponta a ponta (zero mocks de tela quebrada, zero regressão de mobile/desktop e produção validada na Vercel + Supabase).

### Escopo Técnico
- Estender testes unitários (`npm test`) para cobrir:
  - Validação `%PDF-` + limite 5 MB.
  - `FallbackAiAdapter` + `OpenAiCompatibleAiAdapter`.
  - Estatísticas e deduplicação do Passaporte (`src/domain/passport.ts`).
  - Combobox de aeroportos IATA e validadores de formulário.
- Atualizar `scripts/verify-vitrip.mjs` (`MOCK_AI=true`, `390×844` + `1280×800`, Light + Dark) para validar:
  - Landing Page pública `/` + animação BYOK + seção Vitor Coimbra.
  - Mapa CartoDB + Seletor ícone + rótulo.
  - Fluxo de `/settings` Multi-IA + Fallback.
  - Fluxo de `/passport` + modal `"Postar no Instagram"` (ambos os modos).
  - Guardas de autenticação (`401`) nos novos endpoints (`/download`, `/passport`, `/settings`).
- Rodar `npm run arch:check`, `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build` e `impeccable detect = []`.
- Aplicar migrations pendentes no Supabase remoto, atualizar `CONTINUITY.md` e publicar na Vercel (`main`).

### Critérios de Aceitação
- [ ] Todos os portões técnicos (`arch:check`, `tsc`, `lint`, `test`, `build`) passam com 0 erros.
- [ ] `verify-vitrip.mjs` passa 100% em mobile `390×844` e desktop `1280×800` (0 erros de console, 0 overflow).
- [ ] Build na Vercel concluído com sucesso e rotas validadas em produção.
