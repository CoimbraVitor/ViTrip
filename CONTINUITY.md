# ViTrip — Continuity & Progress Log

Documento vivo de estado do projeto, decisões arquiteturais, controle de fases e circuit breaker de QA.

---

## Estado Atual

- **Fase Atual:** Todas as 4 Fases (`v0.1.0` a `v0.4.0`) concluídas + IA sob demanda (Gerador de Roteiro + Revalidação 3 Pilares com Open-Meteo + Indicador de Status/Consumo de IA + Idempotência), Menu Lateral Mobile (`createPortal`), Mapa Dark Mode sem tela preta e Origem GPS/Hotel publicados em produção (`https://vitrip-app.netlify.app`).
- **Última Tag:** `v0.4.0`
- **Bloqueios / Aguardando:** Nenhum.

---

## Roadmap por Fases

- [x] **Setup Inicial (Seção 5):** Skills públicas, regras locais (`.agent/rules/`), workflow `dev-qa-loop.md`, `CONTINUITY.md`, `docs/ARCHITECTURE.md`, `.gitignore` e `.env.example`.
- [x] **Fase 1 (`v0.1.0`) — Fundação, Auth, Modo Demo e Carteira de Viagem:** Scaffolding Next.js 15 + Tailwind v4 + Zod, `arch:check`, migration Supabase + RLS (`202612060001_phase1_foundation.sql`), Login (`getUser()`), Modo Demonstração (Lisboa — `src/mocks/demo-trip.ts`), CRUD inicial de viagem (opções A/B/C de cotação com seleção) e Carteira de Viagem.
- [x] **Fase 2 (`v0.2.0`) — Personas, Mapa Interativo e Onde Comer:** CRUD `traveler_profiles` (`/travelers`) + vínculo `trip_travelers`, mapa Leaflet (`ssr: false`, OpenStreetMap, mobile scroll-safe) dia a dia com pino do hotel + rota numerada + pinos de restaurantes filtráveis (`Fast Food`, `Custo-Benefício`, `Indispensável`), deep-links Google Maps / Uber e migration SQL + RLS (`202612060002_phase2_personas_map_dining.sql`).
- [x] **Fase 3 (`v0.3.0`) — IA Auditora, Upload de PDF (Texto Local) e RAG (`pgvector`):** Extração local de PDF (`unpdf` com fallback OCR apenas se `< 80` chars úteis), estruturação via Gemini (`@google/genai` com Google Search Grounding + Zod + persistência em `trip_alerts`), RAG `pgvector` (`trip_documents`, `document_chunks`, RPC `match_document_chunks`, bucket privado `trip-documents`), suporte a BYOK criptografado em `/settings`, `MOCK_AI=true` e Chat RAG simulado no `/demo`.
- [x] **Fase 4 (`v0.4.0`) — Painel "Próxima Viagem", PWA Offline e Polimento Final:** Gerador sob demanda de 3 destinos (`/next-trip` + aba no `/demo` + persistência `next_trip_suggestions`), PWA Offline (`manifest.ts`, `public/sw.js`, `/offline`, `PwaRegistrar`, `useOfflineWalletSync`), revisão `thermo-nuclear-code-quality-review` com refatorações estruturais aplicadas, `netlify.toml` e `docs/NETLIFY_DEPLOY_CHECKLIST.md`.

---

## Skills & Governança Configuradas

- **Skills Públicas:**
  - `ponytail` (minimalismo pragmático)
  - `pstack` (rigor de engenharia, investigação e verificação)
  - `thermo-nuclear-code-quality-review` (auditoria estrutural estrita)
  - `no-ai-design-slop` + `@gessobuild/anti-slop` (higienização visual)
  - `impeccable` + `apple-design` (direção estética Apple HIG / Fluid Interfaces)
  - `obra/superpowers` (`brainstorming`, `writing-plans`, `verification-before-completion`) + `vercel-labs/agent-skills` (`web-design-guidelines`)
- **Regras Locais:**
  - `.agent/rules/vitrip-domain-standards.md`
  - `.agent/rules/apple-hig-fluid-web.md`
  - `.agent/rules/ux-flow-vercel-guidelines.md`
  - `.agent/rules/ai-grounding-rag.md`
- **Workflow:**
  - `.agent/workflows/dev-qa-loop.md` (Circuit Breaker: máx. 3 ciclos/fase)

---

## Registro de Decisões Arquiteturais (ADRs)

| ID | Data | Decisão | Motivo |
| :--- | :--- | :--- | :--- |
| ADR-001 | 2026-12-06 | Arquitetura Hexagonal (`src/domain`, `src/application`, `src/infrastructure`) com verificação automatizada (`npm run arch:check`). | Desacoplar regras de viagem/auditoria de Next.js, Supabase e Gemini, facilitando testes e evolução open-source. |
| ADR-002 | 2026-12-06 | Leaflet + OpenStreetMap client-side (`ssr: false`). | 100% gratuito (sem Google Maps Billing) e sem erros de hidratação no Next.js App Router. |
| ADR-003 | 2026-12-06 | Extração local de texto de PDF antes do Gemini + fallback OCR apenas se vazio + persistência relacional + `MOCK_AI=true`. | Proteger cota do plano free da Gemini API e garantir QA/testes com custo zero. |
| ADR-004 | 2026-12-06 | RLS estrito por `user_id` em todas as tabelas + `supabase.auth.getUser()` no servidor + zero PII no Git. | Preparação multi-tenant e open-source segura desde o primeiro commit. |
| ADR-005 | 2026-12-06 | Criptografia em repouso de chaves BYOK usando `APP_ENCRYPTION_KEY` no servidor (AES-256-GCM). | Permitir que outros usuários usem sua própria chave do Google AI Studio sem expor segredos no banco em texto plano nem no frontend. |
| ADR-006 | 2026-12-06 | Leaflet direto (`ssr: false`, sem wrapper `react-leaflet`), `touch-action: pan-y` com botão "Mover mapa" e `zoomAnimation: false` + `map.stop()` no unmount. | Zero conflito com React 19, scroll vertical 100% livre no mobile `390x844` e eliminação do bug `_leaflet_pos` ao alternar abas durante zoom. |
| ADR-007 | 2026-12-06 | `unpdf` para extração local de texto de PDF (fallback multimodal OCR no Gemini apenas se `< 80` chars alfanuméricos) + `pgvector` `vector(768)` HNSW + bucket privado `trip-documents` com RLS por `auth.uid()`. | Economia máxima de tokens, compatibilidade limpa com Next.js 15 / Netlify serverless sem dependência de canvas e isolamento multi-tenant completo de PDFs. |
| ADR-008 | 2026-12-06 | PWA offline leve com Service Worker próprio (`public/sw.js` sem dependências pesadas) + espelhamento da Carteira ativa em `localStorage` via `useOfflineWalletSync` para consulta instantânea em `/offline`. | Garante acesso offline aos voos, hotel selecionado, seguro e agência em modo avião sem complexidade de build do Workbox e sem cachear respostas sensíveis de `/api/*`. |
| ADR-009 | 2026-12-06 | Design system **Apple HIG Light Neutral + Single Accent (`#0066CC`)** com superfícies translúcidas (`backdrop-blur-xl`), `tabular-nums`, feedback tátil (`active:scale-[0.98]`), respeito a `prefers-reduced-motion` / `prefers-reduced-transparency` e mapa Leaflet migrado para tiles **Esri World Topo Map** (sem API key — CartoDB passou a exigir API key em 2026), pinos customizados `L.divIcon`, rota de duas camadas e bottom-sheet flutuante translúcido (zero popups padrão do Leaflet). | Eleva legibilidade ao sol (WCAG AA >= 4.5:1), sensação de app nativo iOS no mobile `390x844` e mapa limpo estilo Apple Maps 100% gratuito sem API key. |
| ADR-010 | 2026-12-06 | **IA sob demanda com idempotência e clima real sem chave**: (1) Gerador de roteiro e Revalidação em 3 pilares (`Clima` via Open-Meteo 16 dias / sazonal, `Segurança` e `Logística`) mapeados nas categorias `CHECK` existentes de `trip_alerts` (zero migrations); (2) Single-flight server-side (`runIdempotent`) + `useRef`/`aria-busy` + `x-idempotency-key` no cliente; (3) Mapa Leaflet persistente sem desmontar no Dark Mode (Esri Dark Gray + fallback filtro CSS) com origem dinâmica via GPS (`navigator.geolocation`) e fallback silencioso para o hotel (`> 50 km`, negado ou checkbox marcado); (4) Drawer lateral mobile via `createPortal` (`z-50` acima da bottom nav) com Status/Consumo de IA e zero `Sparkles`. | Elimina requisições duplicadas e consumo indevido da cota Gemini, evita tela preta no mapa Dark Mode, adapta rotas à posição real do viajante e mantém navegação mobile limpa. |
| ADR-011 | 2026-12-06 | **Governança de Fluxo UX (Superpowers + Vercel Web Interface Guidelines)**: skip-link global para `#main-content`, sincronização de abas via query param `?tab=...`, confirmação inline acessível de 2 passos (`ConfirmActionButton`) para todas as exclusões, labels explícitos em formulários, validação inline de datas e troca de senha em `/settings` (`supabase.auth.updateUser`), `overscroll-behavior: contain` no drawer, `touch-action: manipulation` e alvos `>= 44×44px` + `/travelers/loading.tsx`. | Previne perda acidental de dados, torna navegação e formulários acessíveis por teclado e toque e padroniza planejamento prévio antes de mudanças de tela. |
| ADR-012 | 2026-12-06 | **Resiliência de IA (`OWNER_EMAIL`), Pré-preenchimento via PDF, Autocomplete (País/Photon) e Hotéis 1-por-vez**: (1) `resolveAiKeyDecision` centralizado com limpeza de espaços/aspas, fallback de BYOK corrompido para `GEMINI_API_KEY` do dono, erro explícito `server_env_missing`/`model_not_found`/`byok_decrypt_error`, `maxDuration = 60`, timeout `AbortSignal` 45s, `thinkingBudget: 0` no `gemini-2.5-flash` e `gemini-embedding-001` primário; (2) Extração de metadados de PDF via `POST /api/trips/extract-pdf` (texto local → OCR fallback → `responseSchema` + Zod) com revisão em 1 clique no `NewTripForm` e em `/trips/[id]`; (3) `CountryCombobox` local em PT-BR (0ms) + `PlaceAutocomplete` via proxy `GET /api/places/search` (Photon/Komoot, debounce 300ms, `lat`/`lng` automáticos e fallback texto livre); (4) Cadastro simplificado de 1 hotel principal com botão discreto `"+ Adicionar outra opção para comparar"`. | Corrige falhas silenciosas/timeouts na conta proprietária em produção, reduz atrito de preenchimento manual e melhora precisão geográfica do mapa Leaflet. |
| ADR-013 | 2026-12-06 | **Roteiro denso (3–5 atrações + 2–3 restaurantes/dia), Modo Sem Hotel, Mapa sem Polylines e Aba Editorial "Resumo"**: (1) Upgrade do modelo padrão para `gemini-3.5-flash-lite` com fallback automático em `404`/`503` e prompt/schema exigindo 3–5 atrações (Manhã/Tarde/Noite) + >= 2–3 restaurantes locais por dia + resumo editorial; (2) Sem hotel: `resolveRouteOrigin`, mapa e prompts ocultam referências a hotel fictício, centralizam nas atrações/GPS e exibem atalho discreto `"+ Adicionar hotel"`; (3) Remoção total de `L.polyline` no Leaflet (apenas pinos `L.divIcon`, camadas e bottom-sheet); (4) Aba **Resumo** (1ª aba) persistida sem migrations destrutivas em `trip_alerts` com marcador isolado (`__VITRIP_EDITORIAL_SUMMARY__`, RLS estrito). | Entrega roteiros práticos para o dia inteiro, mapa limpo sem ruído visual de linhas, comportamento honesto sem hospedagem e leitura editorial instantânea da viagem. |
| ADR-014 | 2026-12-07 | **Hotéis Multi-Cidade, Gestão Completa de Atrações, Google Maps por Nome, Refinamento de Pinos Costeiros e Roteiro Rico**: (1) Agrupamento automático de hotéis por cidade/estadia (`computeHotelStayGroup`, `groupHotelsByStay`, `getSelectedHotelForDay`) com 1 hotel principal independente por cidade e troca automática do hotel no mapa conforme o dia selecionado; (2) Gestão completa de atrações em `/trips/[id]` e `/demo`: checkbox "Visitado" com contador por dia, adição manual com autocomplete + `transportTip`, drawer de edição (`AttractionEditDrawer`), mover atração para outro dia e exclusão em 2 passos; (3) `buildGoogleMapsUrl` prioriza busca por nome + cidade/país (coordenadas só como fallback) + pós-processamento terrestre `refineCoastalAttractionCoordinates` via Photon (guardrail <= 20 km) para evitar pinos de praia no mar; (4) Prompt/schema reforçado para 4–5 atrações/dia inteiro (`minItems: 3`), 2–3 restaurantes/dia, descrições práticas ricas com progressive disclosure e campo obrigatório `transportTip` ("Como chegar"); (5) Migration aditiva local `202612070001_phase5_multistay_attractions_ux.sql` com fallback gracioso nos repositórios antes da aplicação remota via MCP. | Suporta viagens multi-destino reais (ex.: Montevidéu + Punta del Este), dá controle total sobre o roteiro no dia a dia, abre fichas oficiais no Google Maps e impede pinos costeiros dentro da água. |

---

## Registro de Ciclos QA / Circuit Breaker

| Fase | Ciclo | Portão Técnico | QA Mobile (`390x844`) | QA Desktop (`1280x800`) | Status |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Fase 1 | 2 / 3 | PASS (`lint`, `tsc`, `arch:check`, `test` 8/8, `build`) | PASS (`390x844`, 0 erros console/hidratação, 0 overflow) | PASS (`1280x800`, 0 erros console/hidratação, 0 overflow) | Concluída (Teardown OK, porta 3000 livre) |
| Fase 2 | 2 / 3 | PASS (`lint`, `tsc`, `arch:check`, `test` 14/14, `build`) | PASS (`390x844`, Leaflet 9→5 pinos, scrollY=450, 0 erros) | PASS (`1280x800`, Leaflet 9→5 pinos, hotel sync HA, 0 erros) | Concluída (Teardown OK, porta 3000 livre; migration aguarda aprovação) |
| Fase 3 | 1 / 3 | PASS (`lint`, `tsc`, `arch:check`, `test` 22/22, `build`) | PASS (`390x844`, RAG citações OK, `/settings` + API 401, 0 erros) | PASS (`1280x800`, RAG citações OK, Leaflet OK, 0 erros) | Concluída (Teardown OK, porta 3000 livre; migration aguarda aprovação) |
| Fase 4 | 2 / 3 | PASS (`lint`, `tsc`, `arch:check`, `test` 24/24, `build`) | PASS (`390x844`, `MOCK_AI=true` forçado, 3 destinos, `/offline` OK, 0 erros) | PASS (`1280x800`, Manifest/SW 200, `/api/next-trip` 401, 0 erros) | Concluída (Teardown OK, porta 3000 livre; migration aplicada & produção live) |
| UI Apple HIG + Maps | 1 / 3 | PASS (`lint`, `tsc`, `arch:check`, `test` 24/24, `build`) | PASS (`390x844`, contraste 5.57 / 16.83, Esri Topo + floating sheet OK, scrollY=400, 0 erros) | PASS (`1280x800`, 0 popups padrão, 0 overflow, 0 erros) | Concluída (Teardown OK, porta 3000 livre; commit, push e deploy Netlify) |
| UX/Dark/Resiliência | 1 / 3 | PASS (`lint`, `tsc`, `arch:check`, `test` 29/29, `build`) | PASS (`390x844`, Light+Dark WCAG AA, camadas mapa, Curiosidades, bottom nav, fallback 429 + retry, 0 erros) | PASS (`1280x800`, Light+Dark tiles Esri, reload zero-FOUC, 0 erros) | Concluída (Teardown OK, porta 3000 livre; commit, push e deploy Netlify) |
| IA On-Demand + Mapa GPS + Drawer | 1 / 3 | PASS (`lint`, `tsc`, `arch:check`, `test` 32/32, `build`) | PASS (`390x844`, drawer portal z-50, Dark Map 8 tiles + GPS/Hotel toggle, single-flight duplo clique = 1 req, 3 pilares, 0 erros) | PASS (`1280x800`, Dark Map 20 tiles + GPS/Hotel toggle, single-flight = 1 req, `/api/settings/ai-status` 200, auth 401, 0 erros) | Concluída (Teardown OK, porta 3000 livre; commit, push e deploy Netlify) |
| UX Flow (Superpowers + Vercel) | 1 / 3 | PASS (`lint`, `tsc`, `arch:check`, `test` 32/32, `build`) | PASS (`390x844`, skip-link, password toggle >= 44px, URL `?tab=` reload sync, drawer overscroll-contain, single-flight, 0 erros) | PASS (`1280x800`, skip-link, URL `?tab=` reload sync, dark map safe, single-flight, auth 401, 0 erros) | Concluída (Teardown OK, porta 3000 livre; push `main` → deploy automático Vercel) |
| Fix IA `OWNER_EMAIL` + PDF Prefill + Autocomplete + Hotéis 1-por-vez | 1 / 3 | PASS (`lint`, `tsc`, `arch:check`, `test` 45/45, `build`) | PASS (`390x844`, 0 erros console/overflow, 1-hotel→2-hotel, CountryCombobox + PlaceAutocomplete + coords, PDF prefill mock, Leaflet OK) | PASS (`1280x800`, 0 erros console/overflow, 1-hotel→2-hotel, CountryCombobox + PlaceAutocomplete + coords, PDF prefill mock, auth 401) | Concluída (Teardown OK, porta 3000 livre; push `main` → deploy automático Vercel) |
| Roteiro Denso + Sem Hotel + Mapa Limpo + Aba Resumo | 1 / 3 | PASS (`lint`, `tsc`, `arch:check`, `test` 47/47, `build`) | PASS (`390x844`, Resumo Light+Dark OK, Dia 5 AI 4 atrações + 4 restaurantes, 0 polylines, modo sem hotel OK, 0 erros) | PASS (`1280x800`, Resumo Light+Dark OK, Dia 5 AI 4 atrações + 4 restaurantes, 0 polylines, modo sem hotel OK, 0 erros) | Concluída (Teardown OK, porta 3000 livre; push `main` → deploy automático Vercel) |
| Multi-Cidade Hotéis + CRUD Atrações + Maps por Nome + Densidade IA | 1 / 3 | PASS (`lint`, `tsc`, `arch:check`, `test` 51/51, `build`) | PASS (`390x844`, 2 grupos Lisboa+Sintra independentes, troca hotel Dia 1→Dia 3, visited/edit/move/add OK, Maps por nome, 5 atrações + tips, 0 polylines, 0 erros) | PASS (`1280x800`, 2 grupos Lisboa+Sintra independentes, troca hotel Dia 1→Dia 3, visited/edit/move/add OK, Maps por nome, 5 atrações + tips, 0 polylines, auth 401, 0 erros) | Concluída (Teardown OK, porta 3000 livre; migration `20261207030517` aplicada no Supabase remoto & push `main`) |
