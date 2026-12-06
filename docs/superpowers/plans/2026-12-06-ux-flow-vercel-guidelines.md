# ViTrip UX Flow, Information Architecture & Vercel Web Guidelines Plan

**Goal:** Eliminate UX flow friction, missing form labels, unconfirmed destructive actions, missing URL tab sync, sub-44px touch targets, and missing password-change/travelers-skeleton edge states across ViTrip without changing DB schema or business rules.

**Architecture:** Additive, hexagonal-safe UI & accessibility improvements across layout, forms, navigation tabs, and empty/loading states, guided by Superpowers (`brainstorming` + `writing-plans` + `verification-before-completion`) and Vercel Web Interface Guidelines.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, Supabase Auth (`updateUser`), Lucide icons.

## Global Constraints
- Zero database migrations or schema/RLS changes.
- Preserve existing business rules, routes, and WCAG AA contrast (>= 4.5:1) in Light & Dark Mode.
- All touch targets >= 44×44px (`min-h-11`); zero `Sparkles`; zero automatic AI calls.
- All async loading copy ends with typographic ellipsis `…`.

## Tasks
1. **Global A11y, Focus, Touch & Scroll (`src/app/globals.css`, `src/app/layout.tsx`, `src/components/layout/MobileNavDrawer.tsx`, `src/app/travelers/loading.tsx`):**
   - Add global skip link to `#main-content`; add `id="main-content"` on all page `<main>` containers.
   - Add `touch-action: manipulation`, `-webkit-tap-highlight-color`, `scroll-padding-top/bottom`, `scroll-margin-top`, explicit `<select>` surface/text colors for Dark Mode, and `overscroll-behavior: contain` on drawer.
   - Create missing `src/app/travelers/loading.tsx`.
2. **Safe Destructive Confirmation Primitive (`src/components/ui/ConfirmActionButton.tsx`):**
   - Reusable accessible 2-step inline confirmation (`Confirmar` + `Cancelar`, Escape/timeout reset, >= 44px targets, `aria-live="polite"`) for Delete Trip, Clear BYOK Key, Delete Hotel, Delete Flight, Delete Traveler, Delete PDF.
3. **First-Access & Creation Flows (`LoginForm.tsx`, `NewTripForm.tsx`, `src/app/trips/page.tsx`):**
   - `LoginForm`: Show/hide password toggle, `spellCheck={false}`, `inputMode="email"`, distinct signup pending label (`"Criando conta…"`), compact 3-item value strip.
   - `NewTripForm`: Live `startDate`/`endDate` inline date validation (`min={startDate}`), PDF file size/type feedback, visible upload warning instead of silent swallow, redirect to `?tab=ai` if PDFs uploaded, `min-h-11` targets, `useRef` submit lock.
   - `trips/page.tsx`: Actionable empty state.
4. **In-Trip Information Architecture & Form Labels (`TripDetailClient.tsx`, `TripSettingsTab.tsx`, `TripItineraryTab.tsx`, `TripAiRagTab.tsx`, `TripTravelersTab.tsx`, `DayItineraryMapView.tsx`, `TravelWalletSection.tsx`, `HotelOptionsBoard.tsx`, `DemoTripExplorer.tsx`):**
   - Sync active tab with URL `?tab=...` and proper `role="tablist"` / `role="tab"` / `aria-selected` + item counts.
   - Add explicit `<label>` / `aria-label` + `type="tel"` / `autoComplete="off"` across Flight, Hotel, Trip Settings, Day, Attraction, Dining, and RAG forms.
   - Wire `ConfirmActionButton` to destructive actions; upgrade sub-44px targets (`min-h-9`/`h-9` -> `min-h-11`).
5. **Settings Password Change & BYOK Hardening (`src/app/settings/actions.ts`, `src/components/settings/ByokSettingsForm.tsx`, `src/components/travelers/TravelersManager.tsx`):**
   - Add `updatePasswordAction` (`supabase.auth.updateUser`) + inline-validated Change Password card in `/settings` (show/hide toggles, live mismatch/length guard).
   - Add show/hide BYOK input, `spellCheck={false}`, 2-step remove confirmation, `min-h-11` links.
6. **Verification (`verification-before-completion`):**
   - Fresh `npm run lint`, `npx tsc --noEmit`, `npm run arch:check`, `npm test`, `npm run build`, browser QA (`MOCK_AI=true`, `390x844` & `1280x800`, Teardown), commit, push, Netlify deploy, and live checks.
