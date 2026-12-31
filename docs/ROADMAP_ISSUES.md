# ViTrip | Roadmap e Backlog de Issues (Onda 4)

> Documento vivo de handoff e planejamento, espelhado 1:1 nas 11 GitHub Issues abertas em `CoimbraVitor/ViTrip`.
> Qualquer conversa ou agente novo pode ler este arquivo e o `CONTINUITY.md` para executar qualquer Issue com contexto completo.

## Referências Globais

- **Projeto no Stitch (Telas `00` a `13` unificadas):** `https://stitch.google.com/projects/4347710117535480192` (`projects/4347710117535480192`)
- **Direção Visual:** Proposta A (Sol & Terracota, `DESIGN.md`, fontes self-hosted `Rubik`, `Plus Jakarta Sans` e `Spline Sans Mono` em `src/app/fonts/*.woff2`).
- **Mascote / Logo Oficial / PWA Icon:** **Pino** (`screens/mascote-e-logo/MascoteConcepts.html` e `screens/10-app-icon-pwa/AppIconAndSplash.html`).
- **Stack (R$ 0):** Next.js 15 App Router na Vercel (`netlify.toml` preservado) + Supabase (Postgres, Auth, Storage, `pgvector`, RLS estrito).
- **Regras Obrigatórias (em TODAS as Issues):**
  - Portões técnicos: `npm run arch:check`, `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build` e `scripts/verify-vitrip.mjs` (`MOCK_AI=true`, mobile `390×844` e desktop `1280×800`, Light e Dark).
  - **Skill `zero-lero` (`.agents/skills/zero-lero/SKILL.md`):** revisar toda copy em pt-BR (UI, labels, erros, prompts e docs) antes de fechar qualquer Issue. Sem travessões artificiais, sem contrastes binários, sem gerúndios vazios e pontuação >= 35/50.
  - Nunca usar `next/font/google` (quebra na Vercel com Next 15.5.29; manter `next/font/local`).
  - Zero menção a "portfólio" na seção do criador; zero jargão "PNG" na interface do Passaporte; **zero emojis** (`👋`, `⭐`, `✨`, `🚀`, etc.) em toda a UI e textos do app.
  - Zero dados inventados: sem preços fictícios de transporte ou locais sem confirmação.

---

## Mapa das 10 Issues no GitHub (`CoimbraVitor/ViTrip`)

1. **[#1](https://github.com/CoimbraVitor/ViTrip/issues/1) — Mascote Pino (Logo Oficial + Kit PWA Mobile) e Landing Page Pública (`/`):**
   - Telas Stitch `00` (Desktop/Mobile) e `10` (Ícones PWA `180`/`192`/`512`/`maskable` + Splash Claro/Escuro).
   - Logo do Pino no topo de todas as telas principais (`01`, `04`, `05`, `06`), H1 animado `Monte seu roteiro com o [Provedor]` e seção profissional do criador (`github.com/CoimbraVitor.png`).
2. **[#2](https://github.com/CoimbraVitor/ViTrip/issues/2) — Mapa Editorial Limpo (CartoDB Voyager/Dark Matter) e Seletor Unificado de 5 Abas:**
   - Telas Stitch `02`, `03` e `12`.
   - Tiles CartoDB Voyager (Light) e Dark Matter (Dark) com fallback automático; mapa edge-to-edge no mobile sem lista duplicada; seletor ícone + rótulo unificado (`Mapa`, `Restaurantes`, `Essenciais`, `Carteira`, `Docs`).
3. **[#3](https://github.com/CoimbraVitor/ViTrip/issues/3) — Download de PDF Anexado + Proteção Anti-Abuso (5 MB e Validação `%PDF-`):**
   - Endpoint autenticado `GET /api/trips/[id]/documents/[docId]/download` + botão `Baixar PDF` na aba `Docs`.
   - Limite de 5 MB + verificação de magic bytes `%PDF-` no cliente e no servidor. PDF permanece como atalho opcional.
4. **[#4](https://github.com/CoimbraVitor/ViTrip/issues/4) — Substituir aba global `Viajantes` por Perfil desta Viagem (Passo 2 de 2) + Barra Mobile 4 Abas:**
   - Telas Stitch `09` (Passo 2 de 2) e barra inferior unificada em `01`, `04`, `05`, `06` (`Viagens`, `Passaporte`, `Próxima`, `Ajustes`).
   - Coluna aditiva `trip_profile JSONB` em `trips` com reuso em 1 toque da última viagem e fallback para viagens antigas.
5. **[#5](https://github.com/CoimbraVitor/ViTrip/issues/5) — Nova Viagem Multi-Destino (Eurotrip) + Autocomplete em Todos os Formulários:**
   - Tela Stitch `13` (Passo 1 de 2): suporte nativo a 1 cidade ou N cidades em países diferentes (`trip_legs JSONB`) com datas encadeadas, bandeira/país automático, deslocamentos automáticos entre paradas e PDF como atalho discreto opcional.
   - Padronização de autocomplete em `NextTripPanel`, `AddDiningForm` (sem lat/lng manual), `WalletHotelForm`, `TripDetailClient` (novo `AirportCombobox` + `datetime-local`) e `Passaporte`.
6. **[#6](https://github.com/CoimbraVitor/ViTrip/issues/6) — BYOK Multi-Provedor de IA + Fallback Automático + Acordeão Inline:**
   - Tela Stitch `05`: suporte a Google Gemini, OpenAI, Claude, Groq e OpenRouter (criptografia AES-256-GCM + `FallbackAiAdapter`), barra limpa `Reserva automática` e acordeão inline abrindo chave + dropdown `"Como pegar sua chave"` + `Testar` / `Salvar` dentro do próprio card do provedor.
7. **[#7](https://github.com/CoimbraVitor/ViTrip/issues/7) — Passaporte (Bandeiras Reais) + Sticker Transparente "Postar no Instagram" (Estilo Strava):**
   - Telas Stitch `06` (bandeiras SVG reais por país, sem siglas `UY`/`PT`), `07` (Última viagem) e `08` (Mapa completo).
   - Adesivo 100% transparente (`1080×1920`, zero caixa/borda/fundo escuro) com cor `Terracota` ou `Branco`, `Postar nos Stories` e `Salvar`.
8. **[#8](https://github.com/CoimbraVitor/ViTrip/issues/8) — QA End-to-End, Golden Evals, `verify-vitrip.mjs` e Deploy em Produção:**
   - Cobertura completa das Issues `#1` a `#10`, testes unitários, Golden Evals, Playwright mobile/desktop Light + Dark, migrations no Supabase remoto e validação em produção na Vercel.
9. **[#9](https://github.com/CoimbraVitor/ViTrip/issues/9) — Motor de Roteiro, Gastronomia e Próxima Viagem v2 (Buscas Reais, Porteiro de Existência, Golden Evals e Tela do Pino):**
   - Tela Stitch `11`: Clássicos obrigatórios via Wikidata/Wikipedia + cache Supabase, busca Wikipedia/Wikidata por interesse (ex.: *Freud Museum* para Psicologia), correção do corte da seção `Comer` no Wikivoyage, remoção do ruído aleatório do OSM, busca web real por provedor, Porteiro de Existência pós-geração, consciência de dia da semana, `trip_legs`, **Golden Evals** (`npm run eval:itinerary`) e tela de carregamento editorial do Pino.
10. **[#10](https://github.com/CoimbraVitor/ViTrip/issues/10) — Aba `Essenciais` da Viagem (Avisos Descartáveis, Lista de Mala, Reservas e Trajetos OSRM):**
    - Tela Stitch `12`: Catálogo estático verificado de países (`country-essentials.ts`) + clima Open-Meteo na faixa descartável (`Marcar como lido` apaga bolinha da aba), **Lista de Mala** em 1º lugar (filtros, marcar, adicionar e excluir), **Reservar antes** (marcar, adicionar e excluir) e **Trajetos da viagem** reais via OSRM a partir de `trip_legs` + Voos/Hotéis da Carteira com links para Google Maps e Rome2Rio.
11. **[#11](https://github.com/CoimbraVitor/ViTrip/issues/11) — SEO Técnico, Open Graph, iOS PWA Fix e Páginas Legais (Privacidade LGPD e Termos):**
    - Metadados completos (`metadataBase`, canonical, Open Graph `1200×630` com Pino, `robots.ts`, `sitemap.ts`, JSON-LD `WebApplication`), correção do `apple-touch-icon.png` real `180×180` para Safari/iOS e páginas públicas `/privacidade` (LGPD, sem banner chato de cookies pois só usa sessão Auth) e `/termos` ligadas no rodapé da Landing e no `/login`.
