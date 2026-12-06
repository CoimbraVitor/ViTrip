# Workflow — ViTrip Dev & QA Loop (`dev-qa-loop`)

Este workflow governa a execução e validação de **cada fase** do ViTrip (`v0.1.0` a `v0.4.0`).

---

## Circuit Breaker (Regra de Parada Obrigatória)

- **Limite máximo:** **3 ciclos consecutivos** (Etapa 1 → Etapa 2 → Etapa 3) por fase.
- Se um erro de build, arquitetura, regressão funcional ou falha de QA persistir após o **Ciclo 3**:
  1. **PARE IMEDIATAMENTE** novas tentativas cegas.
  2. Documente o erro exato, os comandos executados, as evidências de console/DOM e as hipóteses em `CONTINUITY.md`.
  3. Solicite intervenção/decisão do desenvolvedor antes de prosseguir.

---

## Etapa 1 — Dev (Implementação)

1. Ler `CONTINUITY.md`, `docs/ARCHITECTURE.md` e as regras em `.agent/rules/`.
2. Aplicar as skills do projeto conforme o momento:
   - **`Ponytail`:** menor mudança correta, sem over-engineering nem dependências desnecessárias.
   - **`pstack`:** investigar causa raiz antes de editar, validar comportamento real.
3. Implementar estritamente o escopo da fase atual respeitando:
   - Arquitetura Hexagonal (`src/domain` isolado).
   - RLS estrito por `user_id` e `supabase.auth.getUser()` no servidor.
   - Schemas Zod em entradas e saídas.
   - Paleta WCAG AA e layout Mobile-First (`390x844`).
   - Economia de tokens (`MOCK_AI=true`, zero chamadas automáticas, extração local de PDF).
   - Política estrita de **zero PII e zero segredos no Git**.

---

## Etapa 2 — Portão Técnico (Automated Gate)

Todos os comandos abaixo DEVEM finalizar com **exit code 0**:

```bash
npm run lint
npx tsc --noEmit
npm run arch:check
npm run build
```

- Se houver testes unitários configurados para a fase, executá-los também (`npm test`).
- **Falhou?** Corrigir na Etapa 1 antes de avançar para a Etapa 3 (dentro do orçamento do Circuit Breaker).

---

## Etapa 3 — QA Subagent em Browser (`MOCK_AI=true`)

Executar a aplicação localmente com `MOCK_AI=true` (nunca gastar cota real da Gemini API em QA) e validar via browser nos dois viewports obrigatórios:

1. **Mobile `390x844` (Prioritário)**
2. **Desktop `1280x800`**

### Checklist Obrigatório de QA
- [ ] **Console & Hidratação:** Zero erros de console (`console.error`), zero exceções não tratadas e zero warnings/errors de hidratação SSR/CSR.
- [ ] **Contraste & Layout (WCAG AA):** Paleta oficial (`#0F4C5C`, `#E36414`, `#F8F9FA`, `#FFFFFF`, `#0F172A`) legível, botões com área de toque confortável no mobile e zero overflow horizontal indesejado em `390x844`.
- [ ] **Mapa Leaflet (quando aplicável à fase):** Carregamento client-side (`ssr: false`), marcadores e rotas renderizados corretamente sem travar o scroll vertical no viewport mobile `390x844`.
- [ ] **Modo Demonstração (0 Tokens):** Botão **"Ver Demonstração"** acessível na tela de login, carregando a viagem fictícia de Lisboa (4 dias) sem conta e sem chamadas externas de IA.
- [ ] **Fluxos da Fase Corrente:** Todos os requisitos funcionais da fase testados ponta a ponta (incluindo estados vazios, loading e erro).

### Teardown / Cleanup Obrigatório (Sucesso ou Falha)
- Assim que os testes em browser terminarem (**com sucesso ou falha**), **encerre imediatamente**:
  1. O servidor local (`npm run dev` / `npm run start`).
  2. Qualquer instância de browser ou processo em background iniciado durante o QA.
- Confirme que a porta utilizada (ex.: `3000`) ficou completamente livre **antes** de avançar para a próxima etapa ou encerrar o turno.

- **Falhou algum item?** Após concluir o Teardown/Cleanup acima, registrar evidências (prints/erros), voltar à Etapa 1 e incrementar o contador do Circuit Breaker (máx. 3 ciclos).

---

## Etapa 4 — Finish Line (Fechamento da Fase)

1. Na **Fase 4** (ou sempre que houver refatoração estrutural grande), executar auditoria com a skill **`thermo-nuclear-code-quality-review`**.
2. Conferir `git status` e `git diff` para garantir **zero PII, zero arquivos `.env*` reais, zero `.mcp.json` e zero PDFs reais**.
3. Atualizar `CONTINUITY.md` (status da fase, ciclo de QA, decisões e próximos passos) e `docs/ARCHITECTURE.md` (caso schema ou arquitetura tenha evoluído).
4. Apresentar ao desenvolvedor:
   - Resumo objetivo do que foi entregue.
   - Evidências do Portão Técnico (exit code 0) e do QA em `390x844` e `1280x800`.
   - Proposta de commit e tag semântica da fase (`v0.1.0`, `v0.2.0`, `v0.3.0` ou `v0.4.0`).
5. **Aguardar aprovação explícita do desenvolvedor** antes de avançar para a fase seguinte.
