import Link from "next/link";
import { LogOut } from "lucide-react";
import { ViTripWordmark } from "@/components/brand/ViTripLogo";
import { ThemeHeaderButton } from "@/components/theme/ThemeToggle";
import { DesktopNavLinks } from "@/components/layout/DesktopNavLinks";
import { MobileNavDrawer } from "@/components/layout/MobileNavDrawer";

interface AppHeaderProps {
  mode: "demo" | "auth";
  userEmail?: string | null;
  signOutAction?: () => Promise<void>;
}

export function AppHeader({ mode, userEmail, signOutAction }: AppHeaderProps) {
  const homeHref = mode === "auth" ? "/trips" : "/";

  return (
    <header className="vitrip-glass sticky top-0 z-30 border-b border-[var(--vitrip-border)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2.5">
        <Link
          href={homeHref}
          prefetch={true}
          data-testid="header-logo-link"
          aria-label={
            mode === "auth"
              ? "ViTrip, voltar para minhas viagens"
              : "ViTrip, voltar para a página inicial"
          }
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
          data-testid="desktop-nav"
          className="hidden items-center gap-1.5 md:flex"
        >
          <ThemeHeaderButton />

          {mode === "demo" ? (
            <Link
              href="/login"
              prefetch={true}
              className="vitrip-press inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--vitrip-accent)] px-4 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
            >
              Entrar
            </Link>
          ) : (
            <>
              <DesktopNavLinks />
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
