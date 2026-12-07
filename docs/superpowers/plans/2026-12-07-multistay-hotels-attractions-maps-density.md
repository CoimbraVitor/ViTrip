# ViTrip — Plano: Hotéis Multi-cidade, Gestão de Atrações, Google Maps por Nome & Roteiro Rico

Data: 2026-12-07

## 1. Migration Estritamente Aditiva (Aguardará Confirmação p/ Supabase Remoto)
- `supabase/migrations/202612070001_phase5_multistay_attractions_ux.sql`:
  - `trip_hotel_options`: `ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT ''`, `ADD COLUMN IF NOT EXISTS stay_group text NOT NULL DEFAULT ''`.
  - Substituição do índice parcial único `idx_trip_hotel_options_one_selected` por `idx_trip_hotel_options_one_selected_per_group ON (trip_id, stay_group) WHERE is_selected = true`.
  - Atualização da RPC `select_trip_hotel_option(p_trip_id, p_option_id)` para desmarcar apenas opções do mesmo `stay_group`.
  - `attractions`: `ADD COLUMN IF NOT EXISTS visited boolean NOT NULL DEFAULT false`, `ADD COLUMN IF NOT EXISTS transport_tip text NOT NULL DEFAULT ''`.
- Fallback resiliente nos repositórios Supabase caso as novas colunas ainda não tenham sido aplicadas remotamente.

## 2. Entregas por Camada
1. **Hotéis por Destino/Estadia:**
   - `src/domain/trip.ts`: `city`, `stayGroup`, `computeHotelStayGroup`, `groupHotelsByStay`, `getSelectedHotels`, `getSelectedHotelForDay`, `getSelectedHotelMapPointForDay`, `selectHotelOptionInList` por grupo.
   - `src/components/wallet/HotelOptionsBoard.tsx`, `TripHotelsSection.tsx`, `TravelWalletSection.tsx`: agrupamento automático (simples quando há 1 destino; agrupado por cidade/período quando há 2+ destinos).
   - `TripItineraryTab` / `DayItineraryMapView`: seleciona automaticamente no mapa o hotel da cidade/data do dia ativo.
2. **Gestão de Atrações (Visited + Add + Edit + Move Day + Delete):**
   - `src/domain/itinerary.ts`, `phase2-schemas.ts`, `phase2-use-cases.ts`, `itinerary-repository.ts`, `phase2-actions.ts`: `visited`, `transportTip`, `updateAttraction`, `toggleAttractionVisited`, `moveAttractionToDay`.
   - `src/components/itinerary/AttractionEditDrawer.tsx` (novo) + `DayItineraryMapView.tsx` + `TripItineraryTab.tsx`.
3. **Google Maps por Nome do Lugar + Pinos em Terra Firme:**
   - `buildGoogleMapsUrl` prioriza `nome + cidade/país` (coordenadas apenas como fallback).
   - Prompt reforçado para praias/orla em terra firme + refinamento opcional server-side via Photon (`src/infrastructure/places/refine-coordinates.ts`).
4. **Roteiro Denso (4–5 atrações + 2–3 restaurantes/dia), Descrições Ricas & Como Chegar:**
   - Prompt + `responseSchema` (`minItems: 3`, `transportTip`, descrições práticas com tempo médio + dica) + suporte a múltiplos hotéis por cidade no prompt.
   - Atualização de `MockAiAdapter` e `DEMO_TRIP_BUNDLE` (multi-cidade Lisboa + Sintra, 4 atrações/dia, `transportTip` e `visited`).
