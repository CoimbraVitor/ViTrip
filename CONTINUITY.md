# ViTrip — Continuity & Progress Log

Documento vivo de estado do projeto, decisões arquiteturais, controle de fases e circuit breaker de QA.

---

## Estado Atual

- **Fase Atual:** Fase 2 (`v0.2.0`) concluída e migration aplicada no Supabase → iniciando **Fase 3 (`v0.3.0`)**
- **Última Tag:** `v0.2.0` (local, sem push)
- **Bloqueios / Aguardando:** Nenhum.

---

## Roadmap por Fases

- [x] **Setup Inicial (Seção 5):** Skills públicas, regras locais (`.agent/rules/`), workflow `dev-qa-loop.md`, `CONTINUITY.md`, `docs/ARCHITECTURE.md`, `.gitignore` e `.env.example`.
- [x] **Fase 1 (`v0.1.0`) — Fundação, Auth, Modo Demo e Carteira de Viagem:** Scaffolding Next.js 15 + Tailwind v4 + Zod, `arch:check`, migration Supabase + RLS (`202612060001_phase1_foundation.sql`), Login (`getUser()`), Modo Demonstração (Lisboa — `src/mocks/demo-trip.ts`), CRUD inicial de viagem (opções A/B/C de cotação com seleção) e Carteira de Viagem.
- [x] **Fase 2 (`v0.2.0`) — Personas, Mapa Interativo e Onde Comer:** CRUD `traveler_profiles` (`/travelers`) + vínculo `trip_travelers`, mapa Leaflet (`ssr: false`, OpenStreetMap, mobile scroll-safe) dia a dia com pino do hotel + rota numerada + pinos de restaurantes filtráveis (`Fast Food`, `Custo-Benefício`, `Indispensável`), deep-links Google Maps / Uber e migration SQL + RLS (`202612060002_phase2_personas_map_dining.sql`).
- [ ] **Fase 3 (`v0.3.0`) — IA Auditora, Upload de PDF (Texto Local) e RAG (`pgvector`):** Extração local de PDF (`pdf-parse` / `pdfjs-dist` com fallback OCR), estruturação via Gemini `responseSchema` + Google Search Grounding (alertas sazonais + personas), chat RAG com `pgvector` e suporte a BYOK.
- [ ] **Fase 4 (`v0.4.0`) — Painel "Próxima Viagem", PWA Offline e Polimento Final:** Gerador sob demanda de próximas viagens, cache offline (PWA), auditoria `thermo-nuclear-code-quality-review` e checklist de deploy na Netlify.

---

## Skills & Governança Configuradas

- **Skills Públicas:**
  - `ponytail` (minimalismo pragmático)
  - `pstack` (rigor de engenharia, investigação e verificação)
  - `thermo-nuclear-code-quality-review` (auditoria estrutural estrita)
- **Regras Locais:**
  - `.agent/rules/vitrip-domain-standards.md`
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

---

## Registro de Ciclos QA / Circuit Breaker

| Fase | Ciclo | Portão Técnico | QA Mobile (`390x844`) | QA Desktop (`1280x800`) | Status |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Fase 1 | 2 / 3 | PASS (`lint`, `tsc`, `arch:check`, `test` 8/8, `build`) | PASS (`390x844`, 0 erros console/hidratação, 0 overflow) | PASS (`1280x800`, 0 erros console/hidratação, 0 overflow) | Concluída (Teardown OK, porta 3000 livre) |
| Fase 2 | 2 / 3 | PASS (`lint`, `tsc`, `arch:check`, `test` 14/14, `build`) | PASS (`390x844`, Leaflet 9→5 pinos, scrollY=450, 0 erros) | PASS (`1280x800`, Leaflet 9→5 pinos, hotel sync HA, 0 erros) | Concluída (Teardown OK, porta 3000 livre; migration aguarda aprovação) |
| Fase 3 | - | Pendente | Pendente | Pendente | Aguardando Fase 2 |
| Fase 4 | - | Pendente | Pendente | Pendente | Aguardando Fase 3 |
