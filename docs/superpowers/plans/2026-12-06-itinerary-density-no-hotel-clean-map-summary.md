# ViTrip — Plano: Roteiro Completo, Sem Hotel, Mapa Limpo & Aba Resumo

Data: 2026-12-06

## Escopo (Zero Migrations Destrutivas)

1. **Roteiro IA mais completo (`3–5` atrações + `2–3` restaurantes/dia + Resumo Editorial):**
   - `src/domain/ai.ts`: `TripEditorialSummary`, `GeneratedItineraryBundle` (retornado por `generateItinerary`) e `hasSelectedHotel` em `AuditContextInput`.
   - `src/application/phase3-schemas.ts`: `tripEditorialSummarySchema` e atualização de `generatedItineraryResponseSchema`.
   - `src/infrastructure/ai/gemini-ai-adapter.ts`: prompt & `responseSchema` exigindo 3–5 atrações/dia (Manhã, Tarde, Noite por proximidade), >= 2–3 restaurantes locais/dia e bloco editorial `summary` (`aboutDestination`, `whatYouWillDo`, `whyDoIt`).
   - `src/infrastructure/ai/mock-ai-adapter.ts`: 4 atrações (Manhã/Almoço/Tarde/Noite) e 3–4 restaurantes locais por dia + resumo editorial realista.

2. **Tratamento correto quando não há hotel cadastrado:**
   - `src/domain/trip.ts`: `getSelectedHotelMapPoint` ignora coordenadas `0,0` / não finitas.
   - `src/domain/itinerary.ts`: `resolveRouteOrigin` nunca exibe mensagem "usando o hotel como origem" quando `hotel === null`.
   - `src/components/map/TripDayMapClient.tsx`: quando `hotel === null`, oculta checkbox de origem pelo hotel e legenda/camada de hotel, centraliza nas atrações/GPS e exibe aviso discreto com atalho `"+ Adicionar hotel"`.
   - `src/infrastructure/ai/gemini-ai-adapter.ts` + `audit/route.ts` + `generate-itinerary/route.ts`: instrução explícita para não inventar hotel e organizar pelas regiões centrais.

3. **Mapa Leaflet sem linhas conectando pinos:**
   - `src/components/map/TripDayMapClient.tsx`: remoção total de `L.polyline` (halo e linha azul/tracejada). Mantém apenas pinos `L.divIcon`, filtros de camadas e destaque/bottom-sheet ao clicar.

4. **Aba editorial "Resumo" em `/trips/[id]` e `/demo`:**
   - Persistência sem migration via registro marcado (`__VITRIP_EDITORIAL_SUMMARY__`) em `trip_alerts` (RLS estrito por `user_id`, `ON DELETE CASCADE`, isolado de `listAlerts`/`replaceAlerts` em `SupabaseAiRepository`).
   - Novo componente `src/components/trips/TripSummaryTab.tsx`: layout editorial único (65–75ch, divisores hairline, sem eyebrow pills ou cards aninhados) com 3 blocos ("Sobre o destino", "O que vai ser feito", "Por que fazer") + estado vazio com CTA `"Gerar roteiro e resumo com IA"`.
   - Integrado como 1ª aba em `TripDetailClient.tsx` e `DemoTripExplorer.tsx` (`DEMO_TRIP_BUNDLE.summary`).
   - Preserva integralmente o botão de excluir nos cards de `/trips`.
