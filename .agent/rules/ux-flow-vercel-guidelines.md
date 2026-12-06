# ViTrip — Fluxo de UX, Superpowers & Vercel Web Interface Guidelines

Regra permanente de arquitetura de informação, planejamento prévio e qualidade de interação.

## 1. Fluxo Superpowers (Especificação & Planejamento Antes de Código)
Antes de implementar mudanças estruturais de tela, navegação ou jornada:
1. **Mapear a jornada completa (`brainstorming`):** primeiro acesso, caminho feliz, estados vazios (empty states), carregamento (skeletons), erro de rede/IA e confirmação de ações destrutivas.
2. **Registrar plano objetivo (`writing-plans`):** listar arquivos afetados, interfaces e critérios verificáveis antes de editar código (salvo em `docs/superpowers/plans/` quando houver mudanças estruturais multi-arquivo).
3. **Evidência antes de conclusão (`verification-before-completion`):** nunca declarar pronto sem saída fresca de `lint`, `tsc`, `arch:check`, `test`, `build` e QA em browser (`390x844` e `1280x800`).

## 2. Checklist Obrigatório — Vercel Web Interface Guidelines
- **Acessibilidade & Semântica:**
  - Skip-link para `<main id="main-content">` (`sr-only focus:not-sr-only`).
  - Hierarquia estrita de headings (`h1` único por página), `scroll-margin-top` em âncoras.
  - Botões somente-ícone sempre com `aria-label`; ícones decorativos com `aria-hidden="true"`.
  - Atualizações assíncronas (avisos, erros, geração de IA, salvamento) com `aria-live="polite"` ou `role="alert"`.
  - Nunca usar `<div onClick>` para ações ou navegação: `<button>` para ações, `<Link>`/`<a>` para rotas.
- **Estados de Foco & Teclado:**
  - Nunca `outline-none` sem substituição explícita `:focus-visible` (`focus-visible:ring-2`).
  - Headers/drawers/bottom-navs fixos não devem ocultar elementos focados (`scroll-padding-bottom` / `scroll-padding-top`).
- **Formulários & Prevenção de Erros:**
  - Todo input com `<label htmlFor>`, `name`, `type`/`inputMode` corretos, `autoComplete` adequado (`off` em campos não-auth) e `spellCheck={false}` em e-mails, chaves e códigos.
  - Placeholders com reticências tipográficas `…` e exemplo real.
  - Nunca bloquear `onPaste`.
  - Validação inline junto ao campo (foco no primeiro erro) e proteção contra perda de alterações não salvas quando aplicável.
  - Ações destrutivas exigem confirmação explícita ou opção de desfazer — nunca exclusão silenciosa imediata.
- **Toque, Rolagem & Animações:**
  - Alvos de toque `>= 44×44px` (`min-h-11 min-w-11`), `touch-action: manipulation` e `-webkit-tap-highlight-color` intencional.
  - `overscroll-behavior: contain` em modais, drawers e sheets; respeitar `env(safe-area-inset-*)`.
  - Nunca `transition: all` (listar propriedades explícitas); honrar `prefers-reduced-motion`.
- **Tipografia, Conteúdo & Estado na URL:**
  - Reticências `…` (não `...`) em labels de carregamento (`"Gerando…"`, `"Salvando…"`).
  - `tabular-nums` em datas, preços, distâncias e contadores; `text-wrap: balance` em títulos.
  - Filhos flex com `min-w-0` + `truncate`/`break-words` para prevenir overflow.
  - Sincronizar abas principais com query param na URL (`?tab=...`) para deep-link e botão Voltar previsível.
  - `color-scheme` sincronizado no `<html>` e `<select>` com cor/fundo explícitos em Light e Dark Mode.
