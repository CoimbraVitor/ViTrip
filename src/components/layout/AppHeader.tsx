import Link from "next/link";
import { Compass, KeyRound, LogOut, Map, Users } from "lucide-react";

interface AppHeaderProps {
  mode: "demo" | "auth";
  userEmail?: string | null;
  signOutAction?: () => Promise<void>;
}

export function AppHeader({ mode, userEmail, signOutAction }: AppHeaderProps) {
  return (
    <header className="vitrip-glass sticky top-0 z-30 border-b border-black/[0.08]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5">
        <Link
          href={mode === "demo" ? "/demo" : "/trips"}
          className="vitrip-press flex min-h-11 items-center gap-2.5 rounded-xl pr-2 text-[#1D1D1F] hover:text-[#0066CC]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0066CC] text-white">
            <Compass className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold tracking-tight">ViTrip</span>
          {mode === "demo" ? (
            <span className="text-xs font-medium text-[#515154]">
              Demonstração
            </span>
          ) : null}
        </Link>

        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-1 sm:gap-1.5"
        >
          {mode === "demo" ? (
            <Link
              href="/login"
              className="vitrip-press inline-flex min-h-11 items-center justify-center rounded-full bg-[#0066CC] px-4 text-sm font-semibold text-white hover:bg-[#004FA3]"
            >
              Entrar
            </Link>
          ) : (
            <>
              <Link
                href="/next-trip"
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-[#1D1D1F] hover:bg-black/[0.04] hover:text-[#0066CC]"
              >
                <Map className="h-4 w-4 text-[#0066CC]" aria-hidden="true" />
                <span className="hidden md:inline">Próxima viagem</span>
              </Link>
              <Link
                href="/travelers"
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-[#1D1D1F] hover:bg-black/[0.04] hover:text-[#0066CC]"
              >
                <Users className="h-4 w-4 text-[#0066CC]" aria-hidden="true" />
                <span className="hidden sm:inline">Viajantes</span>
              </Link>
              <Link
                href="/settings"
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-[#1D1D1F] hover:bg-black/[0.04] hover:text-[#0066CC]"
              >
                <KeyRound className="h-4 w-4 text-[#0066CC]" aria-hidden="true" />
                <span className="hidden sm:inline">Chave IA</span>
              </Link>
              <Link
                href="/demo"
                className="vitrip-press inline-flex min-h-11 items-center justify-center rounded-xl px-2.5 text-sm font-medium text-[#515154] hover:bg-black/[0.04] hover:text-[#1D1D1F]"
              >
                Demo
              </Link>
              {signOutAction ? (
                <form
                  action={signOutAction}
                  className="ml-1 border-l border-black/[0.08] pl-2"
                >
                  <button
                    type="submit"
                    className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-[#515154] hover:bg-black/[0.04] hover:text-[#1D1D1F]"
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
