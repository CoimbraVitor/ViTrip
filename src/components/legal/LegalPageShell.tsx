import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PinoMascot, ViTripWordmark } from "@/components/brand/ViTripLogo";
import { ThemeHeaderButton } from "@/components/theme/ThemeToggle";

interface LegalPageShellProps {
  currentPage: "privacidade" | "termos";
  eyebrow: string;
  title: string;
  summary: string;
  updatedLabel: string;
  children: React.ReactNode;
}

export function LegalPageShell({
  currentPage,
  eyebrow,
  title,
  summary,
  updatedLabel,
  children,
}: LegalPageShellProps) {
  const siblingHref = currentPage === "privacidade" ? "/termos" : "/privacidade";
  const siblingLabel =
    currentPage === "privacidade" ? "Termos de Uso" : "Privacidade";

  return (
    <div className="flex min-h-screen flex-col bg-[var(--vitrip-bg)] text-[var(--vitrip-text)]">
      <header className="vitrip-glass sticky top-0 z-30 border-b border-[var(--vitrip-border)]">
        <div className="mx-auto flex h-[68px] max-w-4xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link
            href="/"
            className="vitrip-press inline-flex min-h-11 items-center rounded-xl pr-2"
            aria-label="ViTrip, voltar para a página inicial"
          >
            <ViTripWordmark />
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <Link
              href={siblingHref}
              className="vitrip-press hidden min-h-11 items-center rounded-full px-3 text-xs font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)] sm:inline-flex sm:text-sm"
            >
              {siblingLabel}
            </Link>
            <ThemeHeaderButton />
            <Link
              href="/login"
              className="vitrip-press inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--vitrip-accent)] px-4 text-xs font-bold text-white shadow-xs hover:bg-[var(--vitrip-accent-hover)] sm:px-5 sm:text-sm"
            >
              Entrar
            </Link>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-3xl flex-1 px-4 pt-8 pb-16 sm:px-6 sm:pt-12"
      >
        <Link
          href="/"
          className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full pr-3 text-sm font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-accent-ink)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Voltar para o início</span>
        </Link>

        <div className="mt-4 border-b border-[var(--vitrip-border)] pb-7">
          <span className="inline-flex items-center rounded-full bg-[var(--vitrip-accent-soft)] px-3 py-1 text-xs font-bold text-[var(--vitrip-accent-ink)]">
            {eyebrow}
          </span>
          <h1 className="mt-3 font-display text-[30px] font-extrabold leading-tight tracking-tight text-[var(--vitrip-text)] sm:text-[38px]">
            {title}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[var(--vitrip-muted)]">
            {summary}
          </p>
          <p className="mt-4 font-mono-spec text-xs font-medium text-[var(--vitrip-outline)]">
            {updatedLabel}
          </p>
        </div>

        <article className="mt-8 space-y-6">{children}</article>
      </main>

      <footer className="border-t border-[var(--vitrip-border)] bg-[var(--vitrip-surface)]">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-[var(--vitrip-muted)] sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5">
            <PinoMascot className="h-7 w-7" />
            <span>
              <strong className="font-display text-sm text-[var(--vitrip-text)]">
                ViTrip
              </strong>{" "}
              · Código aberto por Vitor Coimbra
            </span>
          </div>
          <nav
            aria-label="Links legais e de navegação"
            className="flex flex-wrap items-center justify-center gap-4 font-semibold"
          >
            <Link
              href="/"
              className="inline-flex min-h-11 items-center hover:text-[var(--vitrip-text)]"
            >
              Início
            </Link>
            <Link
              href="/demo"
              className="inline-flex min-h-11 items-center hover:text-[var(--vitrip-text)]"
            >
              Demonstração
            </Link>
            <Link
              href="/privacidade"
              aria-current={currentPage === "privacidade" ? "page" : undefined}
              className={`inline-flex min-h-11 items-center ${
                currentPage === "privacidade"
                  ? "text-[var(--vitrip-accent-ink)]"
                  : "hover:text-[var(--vitrip-text)]"
              }`}
            >
              Privacidade
            </Link>
            <Link
              href="/termos"
              aria-current={currentPage === "termos" ? "page" : undefined}
              className={`inline-flex min-h-11 items-center ${
                currentPage === "termos"
                  ? "text-[var(--vitrip-accent-ink)]"
                  : "hover:text-[var(--vitrip-text)]"
              }`}
            >
              Termos
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
