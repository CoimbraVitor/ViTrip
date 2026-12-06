import Link from "next/link";
import { Compass, KeyRound, LogOut, Map, Users } from "lucide-react";

interface AppHeaderProps {
  mode: "demo" | "auth";
  userEmail?: string | null;
  signOutAction?: () => Promise<void>;
}

export function AppHeader({ mode, userEmail, signOutAction }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5">
        <Link
          href={mode === "demo" ? "/demo" : "/trips"}
          className="flex min-h-11 items-center gap-2.5 rounded-lg pr-2 text-[#0F172A] transition-colors hover:text-[#0F4C5C]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F4C5C] text-white">
            <Compass className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-base font-bold tracking-tight">ViTrip</span>
          {mode === "demo" ? (
            <span className="text-xs font-medium text-[#475569]">
              Demonstração
            </span>
          ) : null}
        </Link>

        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-1.5 sm:gap-2"
        >
          {mode === "demo" ? (
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#0F4C5C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0A3642]"
            >
              Entrar
            </Link>
          ) : (
            <>
              <Link
                href="/next-trip"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8F9FA] hover:text-[#0F4C5C]"
              >
                <Map className="h-4 w-4 text-[#0F4C5C]" aria-hidden="true" />
                <span className="hidden md:inline">Próxima viagem</span>
              </Link>
              <Link
                href="/travelers"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8F9FA] hover:text-[#0F4C5C]"
              >
                <Users className="h-4 w-4 text-[#0F4C5C]" aria-hidden="true" />
                <span className="hidden sm:inline">Viajantes</span>
              </Link>
              <Link
                href="/settings"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8F9FA] hover:text-[#0F4C5C]"
              >
                <KeyRound className="h-4 w-4 text-[#0F4C5C]" aria-hidden="true" />
                <span className="hidden sm:inline">Chave IA</span>
              </Link>
              <Link
                href="/demo"
                className="inline-flex min-h-11 items-center justify-center rounded-lg px-2.5 text-sm font-medium text-[#475569] transition-colors hover:bg-[#F8F9FA] hover:text-[#0F4C5C]"
              >
                Demo
              </Link>
              {signOutAction ? (
                <form action={signOutAction} className="ml-1 border-l border-[#E2E8F0] pl-2">
                  <button
                    type="submit"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-[#475569] transition-colors hover:bg-[#F8F9FA] hover:text-[#0F172A]"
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
