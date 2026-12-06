# ViTrip — AI, Grounding, PDF & RAG Standards

Regras obrigatórias para qualquer integração com IA (Gemini API), extração de PDF e busca vetorial (`pgvector`) no **ViTrip**.

---

## 1. Execução Exclusiva no Servidor & BYOK

- Toda comunicação com a Gemini API deve ocorrer exclusivamente no servidor (Next.js Route Handlers ou Server Actions).
- **Nunca** instanciar SDK de IA em Client Components nem expor chaves com `NEXT_PUBLIC_`.
- **Ordem de resolução do provedor de IA (`resolveAiConfig`):**
  1. Se `process.env.MOCK_AI === "true"`: usar `MockAiAdapter` imediatamente (zero chamadas de rede, zero consumo de cota).
  2. Caso contrário, consultar se o usuário autenticado possui chave BYOK configurada em `user_settings` (descriptografada em memória apenas para a requisição atual).
  3. Se não houver BYOK do usuário, verificar se o usuário é elegível à chave do ambiente (`GEMINI_API_KEY` — dono do app ou configuração permitida).
  4. Se nenhuma chave estiver disponível, retornar erro estruturado (`402` / `400` amigável) orientando o usuário a configurar sua chave do Google AI Studio em Configurações.

---

## 2. Economia de Tokens — Extração Local de PDF (Regra Crítica)

Ao receber um PDF da agência (cotação, roteiro, voucher, apólice de seguro):

1. **Extração local primeiro:** Utilizar `pdf-parse` ou `pdfjs-dist` no servidor para extrair o texto do PDF.
2. **Limpeza/Compactação:** Normalizar espaços em branco, remover linhas vazias redundantes e caracteres de controle antes de enviar qualquer texto ao Gemini.
3. **Fallback Multimodal (OCR) apenas quando necessário:** Só enviar o arquivo PDF bruto (base64/inlineData) ao Gemini se o texto extraído localmente for vazio ou contiver menos de **80 caracteres alfanuméricos úteis** (indicando documento escaneado/imagem).
4. **Registro de auditoria interno:** Registrar nos logs do servidor (sem PII) qual estratégia foi usada (`local-text` vs `ocr-fallback`) e o tamanho aproximado do payload.

---

## 3. JSON Estrito (`responseSchema`) + Validação Zod

Todo endpoint de IA que gera dados estruturados para persistência no Postgres DEVE:

- Configurar `responseMimeType: "application/json"` e `responseSchema` explícito na chamada ao Gemini.
- Validar o JSON retornado com **Zod** antes de gravar no banco.
- Persistir o resultado nas tabelas relacionais correspondentes (`trips`, `trip_hotel_options`, `itinerary_days`, `attractions`, `dining_recommendations`, `trip_alerts`, `next_trip_suggestions`) para que consultas futuras leiam do Postgres sem gastar tokens novamente.
- Exigir ação explícita do usuário (ex.: botão "Auditar Roteiro", "Extrair PDF", "Gerar Sugestões") para disparar ou re-executar uma chamada de IA.

---

## 4. Auditoria de Roteiros com Google Search Grounding

Na funcionalidade **IA Auditora de Roteiros**:

- **Peso de Fontes:**
  - Se houver PDF de passeios/roteiro da agência anexado à viagem, suas atividades e restrições têm **peso primário** na estruturação do roteiro.
  - Se não houver PDF, a IA tem liberdade total para propor o roteiro conforme destino, datas e personas.
- **Google Search Grounding:**
  - Habilitar a ferramenta de busca (`googleSearch`) para verificar fatos atualizados em tempo real:
    - Fechamentos sazonais, reformas ou dias de folga no mês/datas da viagem.
    - Eventos pontuais, feriados locais ou alta lotação nas datas da viagem.
- **Cruzamento com Personas (`traveler_profiles`):**
  - Analisar idade, nível de mobilidade/esforço físico (ex.: escadarias, ladeiras íngremes), profissão/interesses temáticos e preferências alimentares.
  - Gerar alertas acionáveis com severidade (`info`, `warning`, `critical`), descrição clara e alternativa sugerida.
- **Persistência de Citações:** Salvar URLs/títulos de fontes retornados pelo Grounding junto aos alertas no banco.

---

## 5. RAG com `pgvector` (Chat de Documentos da Viagem)

- **Armazenamento seguro:** PDFs ficam em bucket privado do Supabase Storage com política RLS vinculada ao `user_id`.
- **Ingestão sob demanda:**
  1. Extrair texto localmente (fallback OCR se vazio).
  2. Dividir em *chunks* coerentes (ex.: ~600–900 caracteres com overlap de ~120 caracteres, preservando parágrafos).
  3. Gerar embeddings (dimensão fixa compatível com `vector(768)` no Postgres) em lote.
  4. Salvar em `document_chunks` com `user_id`, `trip_id`, `document_id`, `chunk_index`, `content`, `metadata` e `embedding`.
- **Recuperação mínima de tokens (Retrieval):**
  1. Vetorizar apenas a pergunta do usuário.
  2. Chamar função SQL `match_document_chunks` com filtro obrigatório por `trip_id` e `user_id` (`auth.uid()`), retornando apenas os **top 4 a 6 chunks** acima do limiar de similaridade.
  3. Enviar ao Gemini apenas os trechos recuperados + pergunta + instrução explícita para citar a origem e admitir quando a informação não consta nos documentos anexados (evitando alucinações sobre bagagem ou cobertura de seguro).

---

## 6. Modo `MOCK_AI=true`

- Quando `MOCK_AI=true`:
  - `MockAiAdapter` responde todas as operações de IA (extração de PDF, auditoria com grounding, chat RAG e painel "Próxima Viagem") de forma determinística, rápida e aderente aos schemas Zod.
  - O QA em browser, testes unitários/integração e CI DEVEM rodar com `MOCK_AI=true`.
  - Nunca quebrar a UI quando `MOCK_AI=true`; exibir indicador discreto opcional de modo simulado apenas em ambiente de desenvolvimento se útil.
