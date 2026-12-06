import Link from "next/link";
import { Compass, KeyRound, LogOut, Sparkles, Users } from "lucide-react";

interface AppHeaderProps {
  mode: "demo" | "auth";
  userEmail?: string | null;
  signOutAction?: () => Promise<void>;
}

export function AppHeader({ mode, userEmail, signOutAction }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link
          href={mode === "demo" ? "/demo" : "/trips"}
          className="flex min-h-11 items-center gap-2.5 rounded-lg pr-2"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F4C5C] text-white shadow-sm">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-[#0F172A]">
              ViTrip
            </span>
            <span className="block text-xs font-medium text-[#475569]">
              {mode === "demo" ? "Modo Demonstração" : "Minhas Viagens"}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          {mode === "demo" ? (
            <>
              <span className="hidden items-center gap-1 rounded-full bg-[#FFF4EC] px-3 py-1 text-xs font-semibold text-[#B84B0A] sm:inline-flex">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />0 tokens
              </span>
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0F4C5C] px-4 text-sm font-semibold text-white transition hover:bg-[#0A3642]"
              >
                Entrar / Criar conta
              </Link>
            </>
          ) : (
            <>
              {userEmail ? (
                <span className="hidden max-w-[200px] truncate text-xs font-medium text-[#475569] sm:inline">
                  {userEmail}
                </span>
              ) : null}
              <Link
                href="/next-trip"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F4C5C] transition hover:bg-[#F8F9FA]"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span className="hidden md:inline">Próxima</span>
              </Link>
              <Link
                href="/travelers"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F4C5C] transition hover:bg-[#F8F9FA]"
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Viajantes</span>
              </Link>
              <Link
                href="/settings"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F4C5C] transition hover:bg-[#F8F9FA]"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">IA / BYOK</span>
              </Link>
              <Link
                href="/demo"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F4C5C] transition hover:bg-[#F8F9FA]"
              >
                Demo
              </Link>
              {signOutAction ? (
                <form action={signOutAction}>
                  <button
                    type="submit"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F172A] transition hover:bg-[#F8F9FA]"
                    aria-label="Sair da conta"
                  >
                    <LogOut className="h-4 w-4 text-[#475569]" aria-hidden="true" />
                    <span className="hidden sm:inline">Sair</span>
                  </button>
                </form>
              ) : null}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
