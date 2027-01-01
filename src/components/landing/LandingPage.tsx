/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight, Check, ExternalLink, ShieldCheck } from "lucide-react";
import { getSiteUrl } from "@/app/site-url";
import { PinoMascot, ViTripWordmark } from "@/components/brand/ViTripLogo";
import { ThemeHeaderButton } from "@/components/theme/ThemeToggle";
import { AI_PROVIDERS, ProviderVectorLogo } from "./ProviderLogos";
import { ProviderTickerHeading } from "./ProviderTickerHeading";
import { ProductShowcase } from "./ProductShowcase";

const INCLUDED_ITEMS = [
  "Mapa limpo e rotas no Google Maps",
  "Guia de restaurantes em 4 faixas",
  "Passaporte e adesivo para Stories",
  "Carteira offline e leitura de PDFs",
] as const;

export function LandingPage() {
  const siteUrl = getSiteUrl();
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "ViTrip",
    url: siteUrl,
    inLanguage: "pt-BR",
    applicationCategory: "TravelApplication",
    operatingSystem: "Web, iOS, Android",
    isAccessibleForFree: true,
    description:
      "Planejador de viagens open-source com mapa interativo, guia gastronômico, passaporte e carteira offline usando sua própria chave de IA.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "BRL",
    },
    author: {
      "@type": "Person",
      name: "Vitor Coimbra",
      url: "https://github.com/CoimbraVitor",
    },
  };
  const serializedStructuredData = JSON.stringify(structuredData).replace(
    /</g,
    "\\u003c"
  );

  return (
    <div className="min-h-screen bg-[var(--vitrip-bg)] text-[var(--vitrip-text)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializedStructuredData }}
      />
      {/* Header Público */}
      <header className="vitrip-glass sticky top-0 z-30 border-b border-[var(--vitrip-border)]">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="vitrip-press inline-flex min-h-11 items-center rounded-xl pr-1"
            aria-label="ViTrip, início"
          >
            <ViTripWordmark />
          </Link>

          <nav
            aria-label="Seções da página"
            className="hidden items-center gap-6 text-sm font-semibold text-[var(--vitrip-muted)] md:flex"
          >
            <a
              href="#recursos"
              className="inline-flex min-h-11 items-center hover:text-[var(--vitrip-text)]"
            >
              Recursos
            </a>
            <a
              href="#byok"
              className="inline-flex min-h-11 items-center hover:text-[var(--vitrip-text)]"
            >
              Multi-IA (BYOK)
            </a>
            <a
              href="#criador"
              className="inline-flex min-h-11 items-center hover:text-[var(--vitrip-text)]"
            >
              Sobre o criador
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <ThemeHeaderButton />
            <Link
              href="/login"
              className="vitrip-press inline-flex min-h-11 items-center rounded-full px-3 text-xs font-bold text-[var(--vitrip-text)] hover:text-[var(--vitrip-accent-ink)] sm:px-4 sm:text-sm"
            >
              Entrar
            </Link>
            <Link
              href="/login"
              className="vitrip-press inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--vitrip-accent)] px-4 text-xs font-bold text-white shadow-sm hover:bg-[var(--vitrip-accent-hover)] sm:px-5 sm:text-sm"
            >
              <span className="sm:hidden">Começar</span>
              <span className="hidden sm:inline">Começar grátis</span>
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pt-9 pb-12 text-center sm:px-6 sm:pt-14 lg:px-8">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3.5 py-1.5 text-[11px] font-bold text-[var(--vitrip-muted)] shadow-xs sm:text-xs">
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-[var(--vitrip-success)]"
              aria-hidden="true"
            />
            <span>Código aberto · BYOK Multi-IA · Funciona offline</span>
          </div>

          <ProviderTickerHeading />

          {/* Equação BYOK + Fallback em 2 Cards */}
          <div className="mx-auto mt-8 flex max-w-[820px] flex-col items-stretch justify-center gap-3 sm:mt-9 md:flex-row md:items-center md:gap-5">
            <div className="flex flex-1 flex-row items-center gap-3.5 rounded-[24px] border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] p-4 text-left shadow-[var(--vitrip-shadow-card)] md:flex-col md:p-6 md:text-center">
              <div
                className="flex shrink-0 items-center justify-center -space-x-2 md:mb-1"
                aria-label="Provedores compatíveis: Gemini, OpenAI, Claude, Groq e OpenRouter"
              >
                {AI_PROVIDERS.map((provider) => (
                  <span
                    key={provider.id}
                    title={provider.name}
                    className={`flex h-9 w-9 items-center justify-center rounded-full ring-2 ring-[var(--vitrip-surface)] shadow-xs md:h-10 md:w-10 ${provider.badgeBgClass}`}
                  >
                    <ProviderVectorLogo
                      id={provider.id}
                      className="h-4 w-4 md:h-5 md:w-5"
                    />
                  </span>
                ))}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[var(--vitrip-text)] md:text-[15px]">
                  Suas chaves de IA (BYOK + Fallback)
                </p>
                <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                  Gemini, OpenAI, Claude, Groq ou OpenRouter
                </p>
              </div>
            </div>

            <span
              className="font-display text-xl font-bold text-[var(--vitrip-outline)] md:text-2xl"
              aria-hidden="true"
            >
              +
            </span>

            <div className="flex flex-1 flex-row items-center gap-3.5 rounded-[24px] border-2 border-[var(--vitrip-accent)] bg-[var(--vitrip-surface)] p-4 text-left shadow-[0_8px_24px_rgba(177,36,0,0.12)] md:flex-col md:p-6 md:text-center">
              <PinoMascot
                mood="happy"
                floating
                className="h-11 w-11 shrink-0 md:h-12 md:w-12"
              />
              <div className="min-w-0">
                <p className="font-display text-base font-extrabold text-[var(--vitrip-text)]">
                  Vi
                  <span className="text-[var(--vitrip-accent-ink)]">Trip</span>
                </p>
                <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                  Mapa, restaurantes, passaporte e carteira offline
                </p>
              </div>
            </div>
          </div>

          {/* CTAs do Hero */}
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:mt-8 sm:flex-row sm:gap-4">
            <Link
              href="/login"
              data-testid="landing-cta-primary"
              className="vitrip-press inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[var(--vitrip-accent)] px-7 py-3 text-[15px] font-bold text-white shadow-[0_6px_18px_rgba(177,36,0,0.28)] hover:bg-[var(--vitrip-accent-hover)] sm:w-auto"
            >
              Começar grátis
            </Link>
            <Link
              href="/demo"
              data-testid="landing-cta-demo"
              className="vitrip-press inline-flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-6 py-3 text-[15px] font-bold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)] hover:text-[var(--vitrip-accent-ink)] sm:w-auto"
            >
              <span>Ver demonstração</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {/* Selo de autoria */}
          <div className="mt-6 inline-flex max-w-full items-center gap-2 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)]/90 px-3.5 py-1.5 sm:gap-2.5 sm:px-4">
            <img
              src="https://github.com/CoimbraVitor.png"
              alt="Foto de Vitor Coimbra"
              width={24}
              height={24}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="h-6 w-6 shrink-0 rounded-full object-cover ring-1 ring-[var(--vitrip-border)]"
            />
            <span className="text-left text-xs font-medium text-[var(--vitrip-muted)]">
              Desenvolvido por{" "}
              <strong className="text-[var(--vitrip-text)]">
                Vitor Coimbra
              </strong>{" "}
              · Código aberto<span className="hidden sm:inline"> no GitHub</span>
            </span>
          </div>

          {/* Preview Editorial Real do Produto */}
          <ProductShowcase />
        </section>

        {/* Seção BYOK + Card Inclinado R$ 0 */}
        <section
          id="byok"
          className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
        >
          <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12 md:gap-10">
            <div className="md:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vitrip-accent-soft)] px-3 py-1 text-xs font-bold text-[var(--vitrip-accent-ink)]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Sua chave, seu controle
              </span>
              <h2 className="mt-3 font-display text-[28px] font-extrabold leading-[1.14] tracking-tight text-[var(--vitrip-text)] sm:text-[36px]">
                Você escolhe a sua IA. Com reserva automática se a cota acabar.
              </h2>
              <p className="mt-4 max-w-[540px] text-[15px] leading-relaxed text-[var(--vitrip-muted)] sm:text-base">
                Conecte sua chave do{" "}
                <strong className="text-[var(--vitrip-text)]">Gemini</strong>{" "}
                (plano grátis),{" "}
                <strong className="text-[var(--vitrip-text)]">OpenAI</strong>,{" "}
                <strong className="text-[var(--vitrip-text)]">Claude</strong>,{" "}
                <strong className="text-[var(--vitrip-text)]">Groq</strong> ou{" "}
                <strong className="text-[var(--vitrip-text)]">
                  OpenRouter
                </strong>
                . Todas as credenciais ficam criptografadas com AES-256 no
                servidor. Se o provedor principal atingir o limite, o ViTrip
                muda para a sua segunda chave na hora.
              </p>
            </div>

            <div className="px-1 py-2 md:col-span-5">
              <div className="rounded-[26px] border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] p-6 shadow-[var(--vitrip-shadow-float)] md:rotate-[1.5deg]">
                <div className="border-b border-[var(--vitrip-divider)] pb-3.5">
                  <p className="text-[11px] font-bold tracking-wider text-[var(--vitrip-outline)] uppercase">
                    Você traz
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[var(--vitrip-text)]">
                      Chave principal e reserva
                    </span>
                    <span className="font-mono-spec text-xs font-semibold text-[var(--vitrip-success)]">
                      Seu controle
                    </span>
                  </div>
                </div>

                <ul className="space-y-2.5 border-b border-[var(--vitrip-divider)] py-4 text-sm">
                  {INCLUDED_ITEMS.map((item) => (
                    <li
                      key={item}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="flex items-center gap-2 text-[var(--vitrip-muted)]">
                        <Check
                          className="h-4 w-4 shrink-0 text-[var(--vitrip-success)]"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </span>
                      <span className="shrink-0 font-mono-spec text-xs font-semibold text-[var(--vitrip-text)]">
                        Incluído
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex items-baseline justify-between gap-3 pt-4">
                  <div>
                    <p className="font-display text-lg font-extrabold text-[var(--vitrip-text)]">
                      Grátis para sempre
                    </p>
                    <p className="text-xs text-[var(--vitrip-muted)]">
                      Código aberto · Sem cartão
                    </p>
                  </div>
                  <span
                    data-testid="landing-price-zero"
                    className="font-display text-3xl font-extrabold text-[var(--vitrip-accent-ink)]"
                  >
                    R$ 0
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Seção Quem está por trás do ViTrip */}
        <section
          id="criador"
          className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
        >
          <div className="grid grid-cols-1 items-center gap-7 rounded-[28px] border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] p-6 shadow-[var(--vitrip-shadow-card)] sm:p-8 md:grid-cols-12 md:gap-8 md:p-10">
            <div className="flex flex-col items-center text-center md:col-span-4">
              <div className="relative">
                <img
                  src="https://github.com/CoimbraVitor.png"
                  alt="Vitor Coimbra"
                  width={160}
                  height={160}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-28 w-28 rounded-[24px] border-4 border-[var(--vitrip-surface-low)] object-cover shadow-[var(--vitrip-shadow-float)] sm:h-36 sm:w-36 md:h-40 md:w-40"
                />
                <div className="absolute -right-2.5 -bottom-2.5 flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] shadow-md">
                  <PinoMascot mood="happy" className="h-8 w-8" />
                </div>
              </div>
              <p className="mt-4 font-display text-lg font-extrabold text-[var(--vitrip-text)]">
                Vitor Coimbra
              </p>
              <p className="font-mono-spec text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                @CoimbraVitor · Engenheiro de Software
              </p>
            </div>

            <div className="space-y-4 md:col-span-8">
              <span className="inline-flex items-center rounded-full bg-[var(--vitrip-accent-soft)] px-3 py-1 text-xs font-bold text-[var(--vitrip-accent-ink)]">
                Quem está por trás do ViTrip
              </span>
              <h2 className="font-display text-[26px] font-extrabold leading-tight tracking-tight text-[var(--vitrip-text)] sm:text-[32px]">
                Oi, eu sou o Vitor.
              </h2>
              <p className="text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
                Criei o{" "}
                <strong className="text-[var(--vitrip-text)]">ViTrip</strong>{" "}
                para reunir num só lugar o que eu sentia falta ao viajar:
                roteiros com lugares reais, restaurantes organizados por faixa
                de preço, mapa limpo e carteira offline no modo avião. Tudo
                gratuito, usando a chave de IA que você já tem.
              </p>
              <p className="text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
                O código fica aberto no GitHub. Cada conta mantém os próprios
                dados isolados, as chaves ficam criptografadas no servidor e o
                aplicativo abre direto da tela inicial do celular.
              </p>

              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                <a
                  href="https://github.com/CoimbraVitor"
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="landing-creator-github"
                  className="vitrip-press flex min-h-14 items-center justify-between rounded-[18px] border border-[var(--vitrip-border)] bg-[var(--vitrip-bg)] px-4 py-3 hover:border-[var(--vitrip-accent)]"
                >
                  <div>
                    <p className="font-mono-spec text-[11px] font-bold text-[var(--vitrip-outline)] uppercase">
                      GitHub
                    </p>
                    <p className="font-display text-sm font-bold text-[var(--vitrip-text)]">
                      @CoimbraVitor
                    </p>
                  </div>
                  <ExternalLink
                    className="h-4 w-4 text-[var(--vitrip-accent-ink)]"
                    aria-hidden="true"
                  />
                </a>

                <Link
                  href="/demo"
                  className="vitrip-press flex min-h-14 items-center justify-between rounded-[18px] border border-[var(--vitrip-border)] bg-[var(--vitrip-bg)] px-4 py-3 hover:border-[var(--vitrip-secondary)]"
                >
                  <div>
                    <p className="font-mono-spec text-[11px] font-bold text-[var(--vitrip-outline)] uppercase">
                      Teste sem cadastro
                    </p>
                    <p className="font-display text-sm font-bold text-[var(--vitrip-text)]">
                      Explorar viagem de exemplo
                    </p>
                  </div>
                  <ArrowRight
                    className="h-4 w-4 text-[var(--vitrip-secondary)]"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Final Terracota */}
        <section className="mx-auto max-w-5xl px-4 pt-4 pb-14 sm:px-6 sm:pb-16 lg:px-8">
          <div className="relative overflow-hidden rounded-[30px] bg-[#B12400] px-6 py-10 text-center text-white shadow-[0_14px_36px_rgba(177,36,0,0.28)] sm:px-10 sm:py-12">
            <div className="relative z-10 flex flex-col items-center">
              <div className="mb-4 flex h-[76px] w-[76px] items-center justify-center rounded-full bg-white shadow-lg">
                <PinoMascot mood="happy" floating className="h-12 w-12" />
              </div>
              <h2 className="max-w-lg font-display text-[26px] font-extrabold leading-tight tracking-tight sm:text-[34px]">
                Pronto para organizar sua próxima viagem?
              </h2>
              <p className="mt-2.5 max-w-md text-sm text-[#FFE9E4]">
                Crie sua conta gratuita ou abra o roteiro de demonstração para
                ver mapa, restaurantes e carteira funcionando agora.
              </p>
              <div className="mt-6 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
                <Link
                  href="/login"
                  className="vitrip-press inline-flex min-h-12 w-full items-center justify-center rounded-full bg-white px-7 py-3 text-sm font-bold text-[#B12400] shadow-sm hover:bg-[#FFF8F6] sm:w-auto"
                >
                  Começar grátis
                </Link>
                <Link
                  href="/demo"
                  className="vitrip-press inline-flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full border border-white/35 bg-white/12 px-6 py-3 text-sm font-bold text-white hover:bg-white/20 sm:w-auto"
                >
                  <span>Ver demonstração</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Rodapé */}
      <footer className="border-t border-[var(--vitrip-border)] bg-[var(--vitrip-surface)]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-[var(--vitrip-muted)] sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <PinoMascot className="h-7 w-7" />
            <span>
              <strong className="font-display text-sm text-[var(--vitrip-text)]">
                ViTrip
              </strong>{" "}
              · Código aberto por Vitor Coimbra
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 font-semibold">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center hover:text-[var(--vitrip-text)]"
            >
              Entrar
            </Link>
            <Link
              href="/demo"
              className="inline-flex min-h-11 items-center hover:text-[var(--vitrip-text)]"
            >
              Ver demonstração
            </Link>
            <Link
              href="/privacidade"
              className="inline-flex min-h-11 items-center hover:text-[var(--vitrip-text)]"
            >
              Privacidade
            </Link>
            <Link
              href="/termos"
              className="inline-flex min-h-11 items-center hover:text-[var(--vitrip-text)]"
            >
              Termos
            </Link>
            <a
              href="https://github.com/CoimbraVitor"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center hover:text-[var(--vitrip-text)]"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
