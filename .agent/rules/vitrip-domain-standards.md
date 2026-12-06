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

### Paleta Oficial
| Token | Nome | Hex | Uso |
| :--- | :--- | :--- | :--- |
| `--color-primary` | Azul Petróleo | `#0F4C5C` | Cabeçalhos, navegação, ações primárias, ênfases |
| `--color-accent` | Terracota | `#E36414` | CTAs de destaque, badges de ação, seleção ativa |
| `--color-bg` | Areia Clara | `#F8F9FA` | Fundo principal da página |
| `--color-surface` | Branco | `#FFFFFF` | Cards, modais, folhas inferiores (bordas `#E2E8F0`) |
| `--color-text` | Slate 900 | `#0F172A` | Texto principal |

### Regras de Contraste e Ergonomia Mobile
- **WCAG AA mínimo:** Contraste `>= 4.5:1` para texto normal e `>= 3:1` para texto grande (`>= 18pt` ou `14pt bold`) e componentes gráficos.
  - `#FFFFFF` sobre `#0F4C5C` tem contraste `> 9:1` (AAA).
  - `#0F172A` sobre `#FFFFFF` e `#F8F9FA` tem contraste `> 16:1` (AAA).
  - Atenção ao `#E36414` (Terracota): sobre `#FFFFFF` tem contraste ~`3.35:1`. Mantenha `#E36414` para bordas, ícones e elementos gráficos; para **botões pequenos/médios com texto branco**, use obrigatoriamente fundo `#C2510E` (`hover: #A3420A`, contraste `4.69:1` — WCAG AA estrito) e `#B84B0A` para textos pequenos terracota sobre fundo claro.
- **Alvos de toque:** Mínimo `44x44px` em botões, filtros e controles móveis.
- **Viewport prioritário:** Mobile `390x844`, sem scroll horizontal indevido.
- **Mapas Leaflet:**
  - Sempre carregados client-side (`dynamic(..., { ssr: false })`) para evitar erros de hidratação.
  - Usar OpenStreetMap (100% gratuito, sem Google Maps Billing).
  - O container do mapa deve ter altura controlada e comportamento que **não trave o scroll vertical da página** em telas móveis.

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

## 6. Governança de Autonomia & Confirmação Explícita (Regra Inviolável)

Mesmo quando o desenvolvedor estiver operando em **modo auto**, o agente **NUNCA** deve executar qualquer uma das ações abaixo sem antes apresentar o **resumo exato do que será executado** e aguardar **confirmação explícita**:

- **Ações via MCP do Supabase:** aplicar migrations, alterar schema, modificar políticas RLS, executar SQL destrutivo ou deletar dados.
- **Ações via MCP da Netlify:** disparar deploys ou criar/alterar/remover variáveis de ambiente.
- **Git remoto:** executar `git push` (branches ou tags).

### Escopo com Autonomia Total (Local)
Para edições locais de código, geração de arquivos de migration em `supabase/migrations/`, `npm run lint`, `npx tsc --noEmit`, `npm run arch:check`, `npm run build` e testes locais com `MOCK_AI=true`, o agente tem autonomia total.

---

## 7. Disciplina de Código (Skills Integradas)

- **Ponytail (Minimalismo):** Prefira a menor mudança correta. Não crie abstrações especulativas nem instale dependências pesadas sem necessidade real.
- **pstack (Rigor de Engenharia):** Reproduza antes de corrigir, valide comportamento real, não declare sucesso sem evidência de build/lint/QA.
- **Thermonuclear Code Quality Review:** Testes passando são o piso, não o teto. Evite arquivos gigantes (sinalize extração acima de ~400 linhas; nunca ultrapasse 1.000 linhas), elimine ramificações ad-hoc e mantenha tipagem forte de ponta a ponta.
