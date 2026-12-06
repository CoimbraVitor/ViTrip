# ViTrip — Checklist de Deploy na Netlify

Use este checklist antes de conectar o repositório à Netlify e publicar em produção.

---

## 1. Pré-requisitos no Supabase (Produção)
- [ ] Todas as 4 migrations aplicadas em ordem no projeto Supabase (`vposrdiuzpqubinjvcra`):
  1. `202612060001_phase1_foundation.sql`
  2. `202612060002_phase2_personas_map_dining.sql`
  3. `202612060003_phase3_ai_rag_pgvector.sql`
  4. `202612060004_phase4_next_trip.sql`
- [ ] Confirmar que **100% das tabelas** estão com `RLS enabled` (`user_settings`, `trips`, `trip_hotel_options`, `trip_flights`, `traveler_profiles`, `trip_travelers`, `itinerary_days`, `attractions`, `dining_recommendations`, `trip_alerts`, `trip_documents`, `document_chunks`, `next_trip_suggestions`).
- [ ] Confirmar bucket privado `trip-documents` (`public = false`) com políticas de Storage por `auth.uid()`.
- [ ] Em **Supabase Dashboard → Authentication → URL Configuration**:
  - Adicionar URL de produção da Netlify (`https://SEU-SITE.netlify.app`) em **Site URL** e **Redirect URLs**.

---

## 2. Variáveis de Ambiente na Netlify
Configurar em **Site configuration → Environment variables** (nunca commitar valores reais):

| Variável | Escopo | Valor em Produção |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | Público | `https://SEU-SITE.netlify.app` |
| `NEXT_PUBLIC_SUPABASE_URL` | Público | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Público | Chave `anon` pública do Supabase |
| `GEMINI_API_KEY` | **Somente servidor** | Chave do Google AI Studio (opcional se usar apenas BYOK) |
| `GEMINI_MODEL` | **Somente servidor** | `gemini-2.5-flash` |
| `MOCK_AI` | **Somente servidor** | `false` |
| `APP_ENCRYPTION_KEY` | **Somente servidor** | Segredo aleatório de 32+ bytes (`openssl rand -base64 32`) |
| `OWNER_EMAIL` | **Somente servidor** | E-mail do dono autorizado a usar `GEMINI_API_KEY` do ambiente |

---

## 3. Configuração de Build & Segurança (`netlify.toml`)
- [x] `netlify.toml` configurado com `@netlify/plugin-nextjs`, Node 22, `Cache-Control: no-cache` para `/sw.js` e headers de segurança (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`).
- [ ] Instalar `@netlify/plugin-nextjs` automaticamente via Netlify UI (ou `npm i -D @netlify/plugin-nextjs` se preferir pinado no `package.json`).

---

## 4. Validação Pós-Deploy
- [ ] `GET https://SEU-SITE.netlify.app/api/health` retorna `{"status":"ok","app":"vitrip","mockAi":false}`.
- [ ] Botão **"Ver Demonstração"** funciona sem login e sem consumir tokens.
- [ ] Login/Cadastro funciona com sessão persistente (`getUser()`).
- [ ] PWA instalável no celular (Manifest `/manifest.webmanifest` + Service Worker `/sw.js` + `/offline`).
- [ ] Mapa Leaflet + OpenStreetMap carrega sem erros de console e sem travar rolagem mobile.
