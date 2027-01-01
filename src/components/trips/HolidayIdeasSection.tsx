"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Compass,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { CountryFlag } from "@/components/ui/CountryFlag";
import {
  OPEN_NEW_TRIP_EVENT,
  buildHolidayIdeaDraft,
  buildHolidayIdeaPlanUrl,
  type HolidayIdeaItem,
} from "@/components/trips/holiday-ideas";

interface HolidayIdeasSectionProps {
  ideas: readonly HolidayIdeaItem[];
}

export function HolidayIdeasSection({ ideas }: HolidayIdeasSectionProps) {
  const router = useRouter();
  const [selectedIdea, setSelectedIdea] = useState<HolidayIdeaItem | null>(
    null
  );
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const triggerButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!selectedIdea) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setSelectedIdea(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      triggerButtonRef.current?.focus();
    };
  }, [selectedIdea]);

  function openIdeaModal(
    idea: HolidayIdeaItem,
    triggerEl: HTMLButtonElement
  ) {
    triggerButtonRef.current = triggerEl;
    setSelectedIdea(idea);
  }

  function handlePlanTrip(idea: HolidayIdeaItem) {
    const draft = buildHolidayIdeaDraft(idea);
    const planHref = buildHolidayIdeaPlanUrl(idea);

    // Clear trigger ref so closing modal does not pull focus back down to the carousel
    triggerButtonRef.current = null;
    setSelectedIdea(null);

    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent(OPEN_NEW_TRIP_EVENT, { detail: draft })
      );
      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    }

    router.replace(planHref, { scroll: false });
  }

  return (
    <section
      aria-labelledby="holiday-ideas-heading"
      className="space-y-3 pt-1"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2
          id="holiday-ideas-heading"
          className="font-display text-lg font-bold tracking-tight text-[var(--vitrip-text)]"
        >
          Ideias para o próximo feriado
        </h2>
        <Link
          href="/next-trip"
          prefetch={true}
          className="vitrip-press inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-xs font-bold text-[var(--vitrip-accent-ink)] hover:underline"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Ver todas</span>
        </Link>
      </div>

      <div className="vitrip-snap-carousel -mx-4 flex gap-3 px-4 pb-1.5">
        {ideas.map((idea) => (
          <button
            key={idea.id}
            type="button"
            data-testid={`holiday-idea-card-${idea.id}`}
            onClick={(e) => openIdeaModal(idea, e.currentTarget)}
            className="vitrip-press vitrip-card group w-[196px] shrink-0 snap-start overflow-hidden rounded-[20px] text-left transition-[border-color] hover:border-[var(--vitrip-accent-ink)] sm:w-[228px]"
          >
            <div
              className={`relative h-[122px] w-full overflow-hidden bg-gradient-to-br ${idea.gradient}`}
            >
              {idea.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={idea.photoUrl}
                  alt={`${idea.title}, ${idea.country}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-full w-full items-center justify-center"
                >
                  <Compass className="h-8 w-8 text-white/35" />
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent"
              />
              <span className="font-mono-spec absolute top-2.5 right-2.5 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md">
                {idea.daysLabel}
              </span>
              <span className="absolute right-2.5 bottom-2.5 left-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-white/95 drop-shadow-sm">
                <CountryFlag
                  code={idea.countryCode}
                  name={idea.country}
                  className="h-3.5 w-5 shrink-0 rounded-[3px]"
                />
                <span className="truncate">{idea.country}</span>
              </span>
            </div>

            <div className="p-3">
              <h3 className="truncate text-sm font-bold text-[var(--vitrip-text)] group-hover:text-[var(--vitrip-accent-ink)]">
                {idea.title}
              </h3>
              <p className="mt-0.5 truncate text-xs font-medium text-[var(--vitrip-muted)]">
                {idea.vibeTag}
              </p>
            </div>
          </button>
        ))}
      </div>

      {selectedIdea ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setSelectedIdea(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="holiday-idea-modal-title"
            data-testid="holiday-idea-modal"
            onClick={(e) => e.stopPropagation()}
            className="vitrip-modal-up vitrip-card flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] sm:rounded-[26px]"
          >
            {/* Editorial Cover Hero */}
            <div
              className={`relative h-[196px] shrink-0 overflow-hidden bg-gradient-to-br sm:h-[220px] ${selectedIdea.gradient}`}
            >
              {selectedIdea.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedIdea.photoUrl}
                  alt={`${selectedIdea.title}, ${selectedIdea.country}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-full w-full items-center justify-center"
                >
                  <Compass className="h-12 w-12 text-white/30" />
                </div>
              )}

              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/25"
              />

              <button
                ref={closeButtonRef}
                type="button"
                data-testid="holiday-idea-modal-close"
                aria-label="Fechar detalhes da ideia de feriado"
                onClick={() => setSelectedIdea(null)}
                className="vitrip-press absolute top-3 right-3 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md hover:bg-black/75"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>

              <div className="absolute right-5 bottom-4 left-5">
                <p className="font-mono-spec inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-white/90 uppercase">
                  <CountryFlag
                    code={selectedIdea.countryCode}
                    name={selectedIdea.country}
                    className="h-3.5 w-5 shrink-0 rounded-[3px]"
                  />
                  <span>
                    Ideia de feriado · {selectedIdea.country}
                  </span>
                </p>
                <h3
                  id="holiday-idea-modal-title"
                  className="font-display mt-1 text-2xl font-bold leading-tight tracking-tight text-white"
                >
                  {selectedIdea.title}
                </h3>
              </div>
            </div>

            {/* Scrollable Editorial Body */}
            <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-5">
              {/* Fact Pills (Zero invented prices) */}
              <div className="flex flex-wrap gap-2">
                <span className="font-mono-spec inline-flex items-center gap-1.5 rounded-full bg-[var(--vitrip-surface-low)] px-3 py-1.5 text-xs font-bold text-[var(--vitrip-text)]">
                  <CalendarDays
                    className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                    aria-hidden="true"
                  />
                  <span>{selectedIdea.daysLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vitrip-surface-low)] px-3 py-1.5 text-xs font-semibold text-[var(--vitrip-text)]">
                  <Sun
                    className="h-3.5 w-3.5 shrink-0 text-[var(--vitrip-accent-ink)]"
                    aria-hidden="true"
                  />
                  <span>Melhor época: {selectedIdea.bestSeason}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--vitrip-muted)]">
                  <Compass
                    className="h-3.5 w-3.5 shrink-0 text-[var(--vitrip-secondary)]"
                    aria-hidden="true"
                  />
                  <span>{selectedIdea.vibeTag}</span>
                </span>
              </div>

              {/* Por que ir */}
              <div className="space-y-1.5">
                <h4 className="font-display text-sm font-bold text-[var(--vitrip-text)]">
                  Por que ir
                </h4>
                <p className="text-sm leading-relaxed text-[var(--vitrip-muted)]">
                  {selectedIdea.whyGo}
                </p>
              </div>

              {/* Destaques */}
              <div className="space-y-2">
                <h4 className="font-display text-sm font-bold text-[var(--vitrip-text)]">
                  Destaques imperdíveis
                </h4>
                <ul className="space-y-2">
                  {selectedIdea.highlights.map((highlight) => (
                    <li
                      key={highlight}
                      className="flex items-start gap-2.5 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)]/60 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[var(--vitrip-text)]"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vitrip-accent-ink)]"
                        aria-hidden="true"
                      />
                      <span>{highlight}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Footer CTA Bar */}
            <div className="vitrip-safe-pb-4 flex flex-col-reverse gap-2 border-t border-[var(--vitrip-divider)] bg-[var(--vitrip-surface)] px-5 pt-3.5 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={() => setSelectedIdea(null)}
                className="vitrip-press inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--vitrip-border-strong)] px-5 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
              >
                Fechar
              </button>
              <button
                type="button"
                data-testid="holiday-idea-plan-cta"
                onClick={() => handlePlanTrip(selectedIdea)}
                className="vitrip-press inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--vitrip-accent)] px-6 text-sm font-bold text-white shadow-sm hover:bg-[var(--vitrip-accent-hover)]"
              >
                <span>Planejar esta viagem</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
