# ViTrip — Domain & Engineering Standards

Regras obrigatórias para todo desenvolvimento no repositório **ViTrip**.

---

## 1. Arquitetura Hexagonal (Ports & Adapters)

O núcleo de domínio deve ser 100% agnóstico a frameworks, bibliotecas de UI, banco de dados e provedores de IA.

```text
src/
├── domain/           # Entidades, Value Objects, Regras de Negócio e interfaces de Ports
├── application/      # Casos de Uso (Use Cases) e Schemas Zod de entrada/saída
├── infrastructure/   # Adapters concretos (Supabase, Gemini, PDF local, Mock AI)
├── app/              # Next.js App Router (Pages, Layouts, Route Handlers, Server Actions)
├── components/       # UI Components (Mobile-First, WCAG AA)
└── mocks/            # Fixtures 100% fictícios (ex.: demo-trip.ts para Modo Demonstração)
```

### Regras de Dependência (Verificadas por `npm run arch:check`)
- `src/domain/**` **NÃO PODE** importar nada de `next/*`, `react`, `@supabase/*`, `@google/genai`, `leaflet`, `src/infrastructure/**`, `src/app/**` ou `src/components/**`.
- `src/application/**` pode importar apenas de `src/domain/**`, `zod` e utilitários puros.
- `src/infrastructure/**` implementa os Ports definidos em `src/domain/**`.
- `src/app/**` e `src/components/**` comunicam-se com a camada de aplicação via Use Cases / Route Handlers / Server Actions, nunca acessando o banco diretamente em Client Components.

---

## 2. Segurança, Multi-Tenancy e Autenticação

- **RLS Estrito por `user_id`:** Toda tabela do PostgreSQL/Supabase com dados de usuário DEVE ter `ENABLE ROW LEVEL SECURITY` e políticas explícitas exigindo `auth.uid() = user_id` (para `SELECT`, `INSERT`, `UPDATE`, `DELETE`), ou validação via relação pertencente ao `auth.uid()`.
- **Sessão no Servidor com `getUser()`:** Sempre autenticar requisições no servidor usando `await supabase.auth.getUser()`. **PROIBIDO** confiar em `getSession()` no servidor para decisões de autorização.
- **Validação com Zod:** Toda entrada externa (body de Route Handlers, FormData, query params, retorno de IA e variáveis de ambiente) DEVE ser validada com schemas Zod.
- **Chaves de API e BYOK:**
  - Chaves de IA (`GEMINI_API_KEY` ou chave BYOK do usuário) só existem no servidor.
  - Nunca usar prefixo `NEXT_PUBLIC_` para segredos ou chaves privadas.
  - Chaves BYOK persistidas no banco devem ser criptografadas em repouso no servidor (`APP_ENCRYPTION_KEY`) e nunca retornadas em texto plano para o cliente.

---

## 3. Identidade Visual & Acessibilidade (WCAG AA Obrigatório)

Design **Mobile-First (PWA)**, limpo, espaçado e legível sob luz solar intensa na rua.

### Paleta Oficial (Apple HIG Light Neutral + Single Accent)
| Token | Nome | Valor | Uso |
| :--- | :--- | :--- | :--- |
| `--vitrip-bg` | Off-White Apple | `#F5F5F7` | Fundo principal da página |
| `--vitrip-surface` | Branco | `#FFFFFF` | Cards e sheets (borda ultrafina `rgba(29, 29, 31, 0.09)`) |
| `--vitrip-glass` | Vidro Translúcido | `rgba(255, 255, 255, 0.84)` + `backdrop-blur-xl` | Cabeçalho, controles e inspector do mapa |
| `--vitrip-accent` | Azul Oceano Apple | `#0066CC` (`hover: #004FA3`) | Único accent principal para CTAs, abas e rota (`5.57:1` WCAG AA) |
| `--vitrip-text` | Tinta Principal | `#1D1D1F` | Texto principal (`16.8:1` sobre branco) |
| `--vitrip-muted` | Tinta Secundária | `#515154` | Metadados e legendas (`7.9:1` sobre branco) |
| `--vitrip-warning` | Âmbar Queimado | `#B94A00` sobre `#FFF7ED` | Alertas de esforço físico e destaque "Indispensável" (`5.2:1`) |

### Regras de Contraste e Ergonomia Mobile
- **WCAG AA mínimo:** Contraste `>= 4.5:1` para texto normal e botões; `>= 3:1` para componentes gráficos.
  - `#FFFFFF` sobre `#0066CC` tem contraste `5.57:1` (WCAG AA estrito); sobre `#1D1D1F` tem `16.8:1` (AAA).
  - `#1D1D1F` sobre `#FFFFFF` e `#F5F5F7` tem contraste `> 15:1` (AAA).
  - `#FFFFFF` sobre `#B94A00` tem contraste `5.2:1` (WCAG AA estrito).
- **Tipografia e Movimento:** Consulte [`.agent/rules/apple-hig-fluid-web.md`](./apple-hig-fluid-web.md) (`tabular-nums`, `active:scale-[0.98]`, `prefers-reduced-motion`).
- **Alvos de toque:** Mínimo `44x44px` em botões, filtros e controles móveis.
- **Viewport prioritário:** Mobile `390x844`, sem scroll horizontal indevido.
- **Mapas Leaflet (estilo Apple Maps):**
  - Sempre carregados client-side (`dynamic(..., { ssr: false })`) para evitar erros de hidratação.
  - Tiles gratuitos **CartoDB Voyager** (`basemaps.cartocdn.com`), pinos customizados (`L.divIcon`), rotas com pontas arredondadas e bottom-sheet translúcido (zero popups padrão do Leaflet).
  - O container do mapa deve ter altura controlada e trava de rolagem (`touch-action: pan-y`) que **não trave o scroll vertical da página** em telas móveis.

---

## 4. Economia de Tokens & Modo Demonstração

- **Zero chamadas automáticas de IA:** Nenhuma chamada ao Gemini pode disparar em `useEffect`, carregamento de página ou digitação. Sempre sob clique explícito do usuário.
- **Persistência obrigatória:** Todo resultado gerado pela IA deve ser salvo no Postgres para reuso sem consumir tokens novamente.
- **Modo Demonstração (0 Tokens):** O botão **"Ver Demonstração"** no login carrega dados 100% locais e fictícios (`src/mocks/demo-trip.ts`), sem exigir conta e sem acionar APIs externas.
- **Modo `MOCK_AI=true`:** Obrigatório em desenvolvimento local sem chave, testes automatizados e QA em browser.

---

## 5. Política Estrita de Privacidade (Open-Source Ready / Zero PII no Git)

Este repositório é preparado para se tornar open-source desde o dia 1.

- **PROIBIDO commitar:**
  - Dados pessoais reais (nomes completos reais, e-mails, telefones, endereços residenciais, documentos, reservas reais, números de voo ou apólices reais).
  - PDFs reais de viagens ou agências.
  - Arquivos `.env`, `.env.local`, `.env.*.local`, `.mcp.json`, chaves privadas (`*.pem`, `*.key`).
- Apenas `.env.example` (com placeholders vazios) e fixtures 100% fictícios (`src/mocks/demo-trip.ts`) podem ser versionados.

---

## 6. Governança de Autonomia & Confirmação Explícita

### Trava de Confirmação Obrigatória (Mesmo em Modo Auto)
O agente **NUNCA** deve executar as ações abaixo sem apresentar o resumo exato e aguardar confirmação explícita do desenvolvedor:

- **Supabase via MCP:** migrations destrutivas, alterações de schema, modificação de políticas RLS ou deleção de dados.

### Escopo Liberado Automaticamente (Após Passar no Portão Técnico + QA)
Assim que `npm run lint`, `npx tsc --noEmit`, `npm run arch:check`, `npm test`, `npm run build` e o QA em browser (`MOCK_AI=true`, com Teardown) passarem com sucesso, o agente está autorizado a executar automaticamente sem pedir confirmação prévia:

- Edições locais de código, testes e geração de migrations locais.
- `git commit`, criação de tags e `git push origin main`.
- Deploy de produção na **Netlify via MCP** (preferência do desenvolvedor por testar direto em produção).

---

## 7. Disciplina de Código (Skills Integradas)

- **Ponytail (Minimalismo):** Prefira a menor mudança correta. Não crie abstrações especulativas nem instale dependências pesadas sem necessidade real.
- **pstack (Rigor de Engenharia):** Reproduza antes de corrigir, valide comportamento real, não declare sucesso sem evidência de build/lint/QA.
- **Thermonuclear Code Quality Review:** Testes passando são o piso, não o teto. Evite arquivos gigantes (sinalize extração acima de ~400 linhas; nunca ultrapasse 1.000 linhas), elimine ramificações ad-hoc e mantenha tipagem forte de ponta a ponta.
