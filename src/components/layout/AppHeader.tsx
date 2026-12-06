import Link from "next/link";
import {
  LogOut,
  Luggage,
  Route,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { ViTripWordmark } from "@/components/brand/ViTripLogo";
import { ThemeHeaderButton } from "@/components/theme/ThemeToggle";
import { MobileNavDrawer } from "@/components/layout/MobileNavDrawer";

interface AppHeaderProps {
  mode: "demo" | "auth";
  userEmail?: string | null;
  signOutAction?: () => Promise<void>;
}

export function AppHeader({ mode, userEmail, signOutAction }: AppHeaderProps) {
  return (
    <header className="vitrip-glass sticky top-0 z-30 border-b border-[var(--vitrip-border)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2.5">
        <Link
          href={mode === "demo" ? "/demo" : "/trips"}
          prefetch={true}
          className="vitrip-press flex min-h-11 items-center rounded-xl pr-2"
        >
          <ViTripWordmark
            subtitle={mode === "demo" ? "Demonstração" : undefined}
          />
        </Link>

        {/* Mobile: ONLY clean hamburger trigger for the fluid slide-over drawer */}
        <MobileNavDrawer
          mode={mode}
          userEmail={userEmail}
          signOutAction={signOutAction}
        />

        {/* Desktop navigation */}
        <nav
          aria-label="Navegação principal"
          className="hidden items-center gap-1.5 md:flex"
        >
          <ThemeHeaderButton />

          {mode === "demo" ? (
            <Link
              href="/login"
              prefetch={true}
              className="vitrip-press inline-flex min-h-11 items-center justify-center rounded-full bg-[#0066CC] px-4 text-sm font-semibold text-white hover:bg-[#004FA3]"
            >
              Entrar
            </Link>
          ) : (
            <>
              <Link
                href="/trips"
                prefetch={true}
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] hover:text-[var(--vitrip-accent-ink)]"
              >
                <Luggage
                  className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
                  aria-hidden="true"
                />
                <span>Viagens</span>
              </Link>
              <Link
                href="/next-trip"
                prefetch={true}
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] hover:text-[var(--vitrip-accent-ink)]"
              >
                <Route
                  className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
                  aria-hidden="true"
                />
                <span>Próxima</span>
              </Link>
              <Link
                href="/travelers"
                prefetch={true}
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] hover:text-[var(--vitrip-accent-ink)]"
              >
                <Users
                  className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
                  aria-hidden="true"
                />
                <span>Viajantes</span>
              </Link>
              <Link
                href="/settings"
                prefetch={true}
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] hover:text-[var(--vitrip-accent-ink)]"
              >
                <SlidersHorizontal
                  className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
                  aria-hidden="true"
                />
                <span>Ajustes</span>
              </Link>
              {signOutAction ? (
                <form
                  action={signOutAction}
                  className="ml-0.5 border-l border-[var(--vitrip-divider)] pl-1.5"
                >
                  <button
                    type="submit"
                    className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)] hover:text-[var(--vitrip-text)]"
                    aria-label={
                      userEmail ? `Sair da conta ${userEmail}` : "Sair da conta"
                    }
                    title={userEmail ?? "Sair"}
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden lg:inline">Sair</span>
                  </button>
                </form>
              ) : null}
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
