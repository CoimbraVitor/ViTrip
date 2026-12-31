# ViTrip — Roadmap & Backlog de Issues (Próxima Onda)

> **Documento vivo de handoff e planejamento (espelhado nas GitHub Issues de `CoimbraVitor/ViTrip`).**
> Estruturado como 8 Issues autocontidas para que qualquer sessão/agente tenha 100% do contexto técnico e visual sem depender do histórico de um único chat.

## Referências Globais

- **Design System & Telas no Stitch:** `https://stitch.google.com/projects/4347710117535480192` (`projects/4347710117535480192`)
- **Direção Visual:** Proposta A — **Sol & Terracota** (`DESIGN.md`, fontes self-hosted `Rubik` + `Plus Jakarta Sans` + `Spline Sans Mono` em `src/app/fonts/*.woff2`).
- **Mascote / Logo Oficial:** **Pino** (`screens/mascote-e-logo/MascoteConcepts.html` · `node_4668215425779077738`).
- **Stack Mantida (R$ 0):** Next.js 15 App Router na **Vercel** (`netlify.toml` preservado) + **Supabase** (Postgres, Auth, Storage, `pgvector`, RLS estrito). Sem migração para Cloudflare neste ciclo.
- **Regras Obrigatórias (aplicadas em TODAS as Issues):**
  - `npm run arch:check`, `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build` e `scripts/verify-vitrip.mjs` (`MOCK_AI=true`, mobile `390×844` + desktop `1280×800`, Light + Dark).
  - **Skill `zero-lero` (`.agents/skills/zero-lero/SKILL.md`):** revisar toda copy em pt-BR (UI, botões, estados vazios, erros, prompts e docs) antes de concluir qualquer Issue. Sem travessões artificiais, sem contrastes binários, sem gerúndios vazios e pontuação >= 35/50.
  - Nunca usar `next/font/google` (quebra na Vercel com Next 15.5.29 — manter `next/font/local`).
  - Zero menção a "portfólio" na seção do criador (tom profissional, focado no produto).
  - Zero jargão técnico ("PNG") na interface do Passaporte/Stories (usar `"Compartilhar"`, `"Postar nos Stories"`, `"Postar no Instagram"`, `"Salvar"`).
  - Nenhuma PII em Git; migrations sempre aditivas e com RLS por `user_id`.

---

## Ordem Sugerida de Execução

1. **Issue #1** — Mascote Pino (Logo Oficial + PWA Icon) & Landing Page Pública (`/`)
2. **Issue #2** — Mapa Editorial Limpo (CartoDB Voyager/Dark Matter) & Seletor Ícone + Rótulo
3. **Issue #3** — Download de PDF Anexado + Proteção Anti-Abuso (5 MB & Validação `%PDF-`)
4. **Issue #4** — Substituir aba global `Viajantes` por "Perfil desta viagem" integrado + Barra Mobile 4 Abas
5. **Issue #5** — Padronização de Autocomplete & Pré-preenchimento em Todos os Formulários
6. **Issue #6** — BYOK Multi-Provedor de IA + Fallback Automático (1ª → 2ª Prioridade) + Tutorial Direto
7. **Issue #7** — Passaporte (Lugares Visitados) + Sticker Transparente "Postar no Instagram" (Estilo Strava)
8. **Issue #8** — QA End-to-End, Atualização do `verify-vitrip.mjs` e Deploy em Produção

---

## Issue #1 — Mascote Pino (Logo Oficial + PWA Icon) & Landing Page Pública (`/`)

- **Labels:** `enhancement`, `ui`
- **Referência Stitch:**
  - `screens/mascote-e-logo/MascoteConcepts.html` (`node_4668215425779077738`) — **Pino**
  - `screens/00-landing-page/LandingPageDesktop.html` (`node_17643195930821871461`)
  - `screens/00-landing-page/LandingPageMobile.html` (`node_12389748636552730560`)

### Escopo Técnico
- Atualizar `src/components/brand/ViTripLogo.tsx`, `src/app/icon.svg` e `src/app/manifest.ts` com o mascote **Pino** (suportando estados opcionais `idle`, `happy`, `thinking` com respeito a `prefers-reduced-motion`).
- Criar Landing Page pública na rota `/` (`src/app/page.tsx` + `src/components/landing/*`):
  - Visitante deslogado vê a Landing Page; usuário autenticado vai direto para `/trips`.
  - **Hero com animação BYOK no H1:** `"Planeje viagens incríveis com o [Gemini / OpenAI / Claude / Groq / OpenRouter]"` alternando nome + logo oficial a cada ~2,5s (estático em `prefers-reduced-motion`).
  - Equação BYOK + Fallback em 2 cards, preview real do produto, card inclinado `R$ 0`, seção **"Quem está por trás do ViTrip"** (`Vitor Coimbra`, `@CoimbraVitor`, `https://github.com/CoimbraVitor.png`, copy séria/profissional **sem mencionar portfólio**) e banner final terracota.

### Critérios de Aceitação
- [ ] Logo do **Pino** aparece no Header, Login, Landing, Favicon e PWA Manifest.
- [ ] `/` renderiza Landing Page em 200 OK para visitantes deslogados em Light e Dark (`390×844` e `1280×800`, 0 overflow).
- [ ] H1 cicla provedores de IA suavemente e respeita `prefers-reduced-motion`.
- [ ] Seção do criador exibe avatar do GitHub e texto profissional sem menção a "portfólio".
- [ ] Usuário logado em `/` continua redirecionado para `/trips`.

---

## Issue #2 — Mapa Editorial Limpo (CartoDB Voyager/Dark Matter) & Seletor Ícone + Rótulo

- **Labels:** `enhancement`, `ui`
- **Referência Stitch:**
  - `screens/02-roteiro-mapa/RoteiroMapa.html` (`node_7749523496474675083`)
  - `screens/03-guia-restaurantes/GuiaRestaurantes.html` (`node_5441600489413828574`)

### Escopo Técnico
- Migrar tiles em `src/components/map/TripDayMapClient.tsx` para **CartoDB Voyager** (Light) e **CartoDB Dark Matter** (Dark) gratuitos sem API key, mantendo fallback automático (`tileerror`) para Esri/OSM.
- Exibir mapa edge-to-edge no mobile (`< lg`) ocultando o trilho redundante abaixo do mapa (mantido no desktop `lg:`).
- Atualizar `src/components/ui/TripTabs.tsx` para o seletor estilo Airbnb (**ícone acima do rótulo**, halo terracota suave no ícone ativo, indicador sublinhado, alvos `>= 44×44px`, WAI-ARIA intacto).

### Critérios de Aceitação
- [ ] Tiles CartoDB Voyager (Light) e Dark Matter (Dark) carregam sem erros e com fallback testado.
- [ ] Mobile `390×844` sem lista duplicada de paradas abaixo do mapa.
- [ ] Seletor ícone + rótulo ativo em `/trips/[id]` e `/demo`, preservando `?tab=` e teclado WAI-ARIA.

---

## Issue #3 — Download de PDF Anexado + Proteção Anti-Abuso (5 MB & Validação `%PDF-`)

- **Labels:** `enhancement`, `security`

### Escopo Técnico
- Criar `src/app/api/trips/[id]/documents/[docId]/download/route.ts` validando `supabase.auth.getUser()` + ownership via RLS e entregando o PDF via URL assinada curta (60s) ou stream com `Content-Disposition: attachment` + `X-Content-Type-Options: nosniff`.
- Adicionar botão acessível **"Baixar PDF"** (ícone `Download`, `>= 44px`) em cada documento listado em `src/components/trips/TripAiRagTab.tsx`.
- Reduzir limite para `MAX_PDF_BYTES = 5 * 1024 * 1024` (5 MB) no cliente e no servidor e validar assinatura real de magic bytes `%PDF-` no buffer enviado em:
  - `src/app/api/trips/[id]/documents/route.ts`
  - `src/app/api/trips/extract-pdf/route.ts`
  - `src/components/trips/TripAiRagTab.tsx`, `NewTripForm.tsx`, `TripPdfPrefillPanel.tsx`.

### Critérios de Aceitação
- [ ] Qualquer PDF anexado pode ser baixado em 1 clique na aba `IA & Docs` em qualquer dispositivo.
- [ ] Endpoint de download retorna `401` sem sessão e `404` para documentos de outro usuário.
- [ ] Upload > 5 MB ou arquivo não-PDF renomeado para `.pdf` é bloqueado com erro claro no servidor e no cliente.
- [ ] Testes unitários cobrindo magic bytes `%PDF-` e limite de 5 MB.

---

## Issue #4 — Substituir aba global `Viajantes` por "Perfil desta viagem" integrado + Barra Mobile 4 Abas

- **Labels:** `enhancement`, `ui`, `database`
- **Referência Stitch:** `screens/09-perfil-viagem/PerfilDaViagem.html` (`node_12170062621076791276`)

### Contexto & Objetivo
Cada viagem tem companhia e interesses diferentes (casal, amigos, família, ritmo leve ou intenso). Substituir o cadastro global obrigatório de `Viajantes` (`/travelers` + aba `Viajantes` dentro da viagem) por um **Perfil desta viagem** integrado direto na criação da viagem (e editável na aba `Editar`), liberando a barra inferior mobile para **4 abas limpas (`Viagens`, `Passaporte`, `Próxima`, `Ajustes`)** e simplificando o banco de dados.

### Escopo Técnico
- **Banco de Dados (Migration Aditiva):**
  - Adicionar coluna `trip_profile JSONB DEFAULT NULL` em `trips` armazenando:
    - `companions`: `"solo" | "couple" | "family" | "friends" | "with_kids" | "with_seniors"`
    - `groupSize`: número de pessoas (opcional)
    - `ageRange`: faixa etária livre/estruturada (ex.: `"28–32 anos"`, opcional)
    - `interests`: array de tags (`Gastronomia`, `Cafés & Padarias`, `História & Museus`, `Vinhos & Bares`, `Praias & Natureza`, `Arquitetura`, `Vida noturna`, `Compras`, `Fotografia`, `Tecnologia`, `Bate-volta`, + custom)
    - `pace`: `"light" | "balanced" | "intense"`
    - `mobility`: array (`Caminha bem`, `Evitar escadas`, `Prefere Uber/Táxi`, `Acessível`)
    - `dietary`: array (`Vegetariano`, `Vegano`, `Sem glúten`, `Sem lactose`)
    - `notes`: observação livre opcional para a IA
  - Manter fallback de leitura para viagens antigas que tinham `trip_travelers` (sem quebra durante transição; limpeza opcional das tabelas antigas após migrar dados existentes).
- **UI & Navegação:**
  - Integrar **Passo 2 ("Qual é o estilo desta viagem?")** opcional no `NewTripForm.tsx` (com botão `"Pular por agora"` e atalho 1-clique `"Usar estilo da última viagem"`), seguindo a tela `09` do Stitch.
  - Exibir e permitir edição do `trip_profile` na aba `Editar` (`TripSettingsTab.tsx`) e passar o `trip_profile` diretamente para os prompts de Roteiro, Restaurantes e Revalidação.
  - No `/next-trip`, substituir seleção de `traveler_profiles` por chips rápidos de companhia + interesses + observações direto no formulário.
  - Remover `/travelers` da barra inferior mobile e do header desktop → **4 abas limpas: `Viagens`, `Passaporte`, `Próxima`, `Ajustes`** (mantendo redirect suave de `/travelers` → `/trips` para não quebrar links antigos).

### Critérios de Aceitação
- [ ] Barra inferior mobile exibe exatamente 4 abas: `Viagens`, `Passaporte`, `Próxima`, `Ajustes`.
- [ ] Criação de nova viagem permite preencher o "Perfil desta viagem" (ou pular / reaproveitar da última viagem) e editá-lo depois.
- [ ] Geração de roteiro e restaurantes consome `trip_profile` com fallback seguro para viagens antigas.
- [ ] Aba redundante `Viajantes` removida de dentro das viagens.

---

## Issue #5 — Padronização de Autocomplete & Pré-preenchimento em Todos os Formulários

- **Labels:** `enhancement`, `ui`

### Escopo Técnico (Lacunas Auditadas no Código)
- `src/components/next-trip/NextTripPanel.tsx`: trocar `#next-origin` por `PlaceAutocomplete mode="city"` + chips rápidos em `#next-season`.
- `src/components/trips/TripItineraryTab.tsx` (`AddDiningForm`, L84–146): trocar nome + `latitude`/`longitude` manuais por `PlaceAutocomplete mode="address"` (ocultando coords atrás de toggle opcional) + `<select>` para `priceRange` (`$`, `$$`, `$$$`, `$$$$`); adicionar chips de período (`Manhã`, `Tarde`, `Noite`, `Pôr do sol`) em `#attr-best-time`.
- `src/components/wallet/WalletHotelForm.tsx` (L125–140, L218–230): trocar `#wallet-hotel-city` por `PlaceAutocomplete mode="city"` + sugestões rápidas em `#wallet-hotel-meal`.
- `src/components/trips/TripDetailClient.tsx` (Add Flight, L575–684): criar `AirportCombobox` local leve (busca por cidade ou código IATA + fallback livre de 3 letras), trocar horários para `type="datetime-local"` e adicionar sugestões para companhia aérea e franquia de bagagem.
- Revisar consistência de `NewTripForm.tsx` e `TripSettingsTab.tsx` (`CountryCombobox` + `PlaceAutocomplete` + `type="date"`).

### Critérios de Aceitação
- [ ] Todos os formulários de cidade, país, endereço, restaurante e aeroporto usam autocomplete/combobox com fallback livre.
- [ ] Nenhum formulário exige digitação manual de latitude/longitude no fluxo padrão.

---

## Issue #6 — BYOK Multi-Provedor de IA + Fallback Automático (1ª → 2ª Prioridade) + Tutorial Direto

- **Labels:** `enhancement`, `ai`, `database`
- **Referência Stitch:** `screens/05-ajustes-ia/AjustesIaByok.html` (`node_13560575608363672113`)

### Escopo Técnico
- Migration aditiva `user_ai_providers` (RLS estrito por `user_id`, chaves criptografadas em AES-256-GCM com `APP_ENCRYPTION_KEY`, retrocompatível com `user_settings.gemini_api_key_encrypted`).
- Adaptadores hexagonais em `src/infrastructure/ai/`:
  - `OpenAiCompatibleAiAdapter` via `fetch` nativo (cobre **OpenAI, Groq e OpenRouter** sem SDKs pesados).
  - `AnthropicAiAdapter` leve via `fetch` para **Claude**.
  - `FallbackAiAdapter` decorando `AiProviderPort`: tenta Principal (1ª prioridade) e cai automaticamente para Reserva (2ª prioridade) em `429`/timeout/`503`, retornando `usedProvider` + `fallbackFrom`.
- UI `/settings` (`ByokSettingsForm.tsx`) idêntica à tela `05` do Stitch: logos oficiais dos 5 provedores, card limpo `"Reserva automática (Fallback)"` exibindo **apenas `[Logo Principal] → [Logo Reserva]` + `Inverter`** (sem setas azuis ou badges `1º`/`2º`), tutorial inline de 30s + links diretos para gerar a chave e botão `Testar`.

### Critérios de Aceitação
- [ ] Usuário configura 1 ou 2 provedores criptografados (nunca devolvidos em texto plano à UI).
- [ ] Falha simulada no Principal dispara automaticamente o Reserva sem travar o fluxo.
- [ ] Tela `/settings` com logos oficiais, fallback limpo e links diretos de todos os 5 provedores.

---

## Issue #7 — Passaporte (Lugares Visitados) + Sticker Transparente "Postar no Instagram" (Estilo Strava)

- **Labels:** `enhancement`, `passport`, `database`
- **Referência Stitch:**
  - `screens/06-passaporte/Passaporte.html` (`node_6539760596004575581`)
  - `screens/07-passaporte-story/PassaporteStoryExport.html` (`node_5939023776069746559`) — **Sticker Transparente Strava (Última viagem)**
  - `screens/08-passaporte-mapa-completo/PassaporteMapaCompleto.html` (`node_10794078638937774732`) — **Sticker Transparente Strava (Mapa completo)**

### Escopo Técnico
- Migration aditiva `visited_places` (`user_id`, `country_code`, `country_name`, `city`, `visited_month`, `visited_year`, `trip_id` nullable, RLS estrito).
- Domínio `src/domain/passport.ts`: unifica viagens concluídas + `visited_places` em **uma única lista sem badges "Manual"/"ViTrip"**, calculando `Países`, `Cidades`, `% do mundo` e `Continentes`.
- Página `/passport`: mapa-múndi vetorial leve com `world-atlas` TopoJSON (~45 KB, R$ 0), cadastro com `CountryCombobox` + `PlaceAutocomplete mode="city"` + Mês/Ano e lista unificada.
- Modal **"Postar no Instagram"** fiel às telas `07` e `08` (estilo Strava):
  - **Adesivo 100% transparente (ZERO caixa, ZERO borda, ZERO card escuro ao redor!)** exportado em `1080×1920` via HTML5 `<canvas>` para colar direto por cima de qualquer foto nos Stories.
  - 2 modos: **`Última viagem`** (contorno vetorial real do país + pontos das cidades + 3 métricas brancas + marca `Pino + VITRIP`) e **`Mapa completo`** (mapa-múndi vetorial real do `world-atlas` com países visitados em Terracota ou Branco + 3 métricas + `Pino + VITRIP`).
  - Seletor de cor do traço (`Terracota` / `Branco`), preview em tempo real sobre foto de exemplo (com opção `"Trocar foto"` local opcional), botões **`Postar nos Stories`** (`navigator.share`) e **`Salvar`** (sem jargão técnico `"PNG"`).

### Critérios de Aceitação
- [ ] `/passport` renderiza mapa-múndi interativo, estatísticas e lista unificada sem distinção "Manual" vs "ViTrip".
- [ ] Adesivo exportado tem fundo verdadeiramente transparente (alpha = 0), zero caixas/molduras, nítido em `1080×1920` nos 2 modos (`Última viagem` e `Mapa completo`).
- [ ] Zero jargão `"PNG"` na UI; funciona em Light e Dark sem overflow em `390×844` e `1280×800`.

---

## Issue #8 — QA End-to-End, Atualização do `verify-vitrip.mjs` e Deploy em Produção

- **Labels:** `qa`, `enhancement`

### Escopo Técnico
- Testes unitários para: `%PDF-` + 5 MB, `trip_profile` schema/prompt, `AirportCombobox`, `FallbackAiAdapter` + `OpenAiCompatibleAiAdapter`, e `src/domain/passport.ts`.
- Atualizar `scripts/verify-vitrip.mjs` (`MOCK_AI=true`, `390×844` + `1280×800`, Light + Dark) cobrindo Landing `/`, Mapa CartoDB + Seletor ícone+rótulo, Perfil da Viagem + Barra 4 Abas, Multi-IA `/settings`, `/passport` + Sticker Strava e guardas `401`.
- Rodar `arch:check`, `tsc`, `lint`, `test`, `build`, `impeccable detect = []`, aplicar migrations no Supabase remoto e validar build na Vercel.

### Critérios de Aceitação
- [ ] Todos os portões técnicos e `verify-vitrip.mjs` passam 100% em mobile e desktop.
- [ ] Migrations aplicadas no Supabase e produção live na Vercel sem erros.
