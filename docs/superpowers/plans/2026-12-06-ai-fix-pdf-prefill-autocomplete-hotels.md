# ViTrip — Plano de Execução: Fix IA (`OWNER_EMAIL`), Pré-preenchimento PDF, Autocomplete & Fluxo de Hotéis

Data: 2026-12-06

## Diagnóstico da Causa Raiz (Entrega 1 — Erro de IA em Produção na conta `OWNER_EMAIL`)

Auditoria completa de `resolve-ai-config.ts`, `gemini-ai-adapter.ts`, `ai-errors.ts`, `test-key/route.ts` e das rotas `/api/trips/[id]/*`:

1. **Resolução de variáveis de ambiente sem higienização de aspas/múltiplos e-mails e erro opaco quando `GEMINI_API_KEY` falta:**
   - `OWNER_EMAIL`, `GEMINI_API_KEY`, `GEMINI_MODEL` e `MOCK_AI` não removiam aspas acidentais (`"..."`/`'...'`) nem normalizavam `GEMINI_MODEL` / `MOCK_AI`.
   - Quando `userEmail` batia com `OWNER_EMAIL`, mas `GEMINI_API_KEY` estava ausente no servidor, retornava o genérico `missing_key` em vez de apontar claramente que `GEMINI_API_KEY` está ausente no servidor.
   - Se o usuário dono tinha uma chave BYOK antiga que falhava na descriptografia (`APP_ENCRYPTION_KEY` diferente/ausente em produção), o fluxo travava com `502 service_error` sem cair no fallback `GEMINI_API_KEY`.
   - `/api/settings/test-key` duplicava a lógica de `OWNER_EMAIL` e não validava se o `GEMINI_MODEL` configurado existe/está disponível para a chave.
2. **Timeout / Thinking Budget / Parsing no `GeminiAiAdapter` e rotas serverless:**
   - Nenhuma rota de IA exportava `maxDuration = 60`, causando timeout em funções serverless (~10s) durante chamadas do `gemini-2.5-flash` (que ativa *thinking tokens* por padrão, aumentando a latência para 15–30s).
   - Nenhuma chamada `generateContent`/`embedContent` usava `AbortSignal` de timeout.
   - `embedText` tentava primeiro `text-embedding-004` (descontinuado) antes de `gemini-embedding-001`.
   - `suggestNextTrips` usava `JSON.parse` cru em vez de `extractJsonObject`.
3. **Classificação incompleta em `classifyAiError`:**
   - Erros `404 NOT_FOUND` (modelo inválido/indisponível), `400 INVALID_ARGUMENT` (payload), `APP_ENCRYPTION_KEY` ausente/falha de descriptografia e `GEMINI_API_KEY` ausente no servidor caíam no genérico `"O serviço de IA está temporariamente indisponível."` (`service_error`).

## Arquivos Planejados

### Entrega 1 — Correção da Integração de IA (`OWNER_EMAIL` + Diagnóstico)
- `src/domain/ai-errors.ts` & `src/domain/ai-errors.test.ts`
- `src/domain/ai.ts` (estender `UserAiKeyStatus` com diagnóstico seguro sem segredos + `ExtractedTripPdfData`)
- `src/infrastructure/ai/resolve-ai-config.ts` & `src/infrastructure/ai/resolve-ai-config.test.ts` (novo)
- `src/infrastructure/ai/gemini-ai-adapter.ts`
- `src/app/api/settings/test-key/route.ts`
- `src/app/api/settings/ai-status/route.ts`
- `src/app/api/trips/[id]/audit/route.ts`, `generate-itinerary/route.ts`, `chat/route.ts`, `documents/route.ts`, `src/app/api/next-trip/route.ts` (`maxDuration = 60` + logs seguros)
- `src/components/settings/ByokSettingsForm.tsx` & `src/components/ai/AiStatusWidget.tsx`

### Entrega 2 — Pré-preenchimento Automático da Viagem via PDF
- `src/domain/ai.ts` (`ExtractedTripPdfData` + porta `extractTripDetailsFromPdfText`)
- `src/application/phase3-schemas.ts` (`extractedTripPdfSchema`)
- `src/application/phase3-use-cases.ts` (`extractTripMetadataFromPdf`)
- `src/infrastructure/ai/gemini-ai-adapter.ts` & `src/infrastructure/ai/mock-ai-adapter.ts`
- `src/app/api/trips/extract-pdf/route.ts` (novo, `maxDuration = 60`)
- `src/app/trips/actions.ts` (`applyTripPdfExtractionAction` e persistência de hotéis/voos extras na criação)
- `src/components/trips/NewTripForm.tsx` (upload + extração + revisão/edição 1 clique + envio do PDF para Storage/RAG)
- `src/components/trips/TripPdfPrefillPanel.tsx` (novo, botão e painel de revisão dentro de `/trips/[id]`)
- `src/components/trips/TripDetailClient.tsx`

### Entrega 3 — Autocomplete de País, Cidade/Destino e Endereço
- `src/domain/countries.ts` (novo — lista completa em PT-BR + busca sem acentos)
- `src/app/api/places/search/route.ts` (novo — proxy Photon/Komoot com fallback resiliente e mock em `MOCK_AI=true`)
- `src/components/ui/CountryCombobox.tsx` (novo — combobox pesquisável com teclado)
- `src/components/ui/PlaceAutocomplete.tsx` (novo — debounce 300ms, teclado, preenche `lat`/`lng`, fallback texto livre)
- Integração em `NewTripForm.tsx`, `TripSettingsTab.tsx`, `TripHotelsSection.tsx` e `TripItineraryTab.tsx`.

### Entrega 4 — Refatoração do Fluxo de Hotéis (1 hotel por vez)
- `src/application/trip-schemas.ts` & `src/app/trips/actions.ts` (auto-label + auto-seleção do 1º hotel)
- `src/components/wallet/TripHotelsSection.tsx` (novo — formulário limpo 1 hotel por vez + botão discreto `"+ Adicionar outra opção para comparar"`)
- `src/components/wallet/HotelOptionsBoard.tsx` (visualização 1 hotel principal vs modo comparação)
- `src/components/wallet/TravelWalletSection.tsx` & `src/components/trips/TripDetailClient.tsx` & `src/components/demo/DemoTripExplorer.tsx`

## Critérios de Validação
- `npm run lint`, `npx tsc --noEmit`, `npm run arch:check`, `npm test`, `npm run build` com exit code 0.
- QA em browser (`MOCK_AI=true`, `390x844` e `1280x800`) cobrindo: resolução `OWNER_EMAIL`, pré-preenchimento via PDF em modo mock, autocomplete de país/endereço, cadastro simples de 1 hotel e adição opcional do segundo hotel + teardown completo (porta 3000 livre).
