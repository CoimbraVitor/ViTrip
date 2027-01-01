"use client";

import { useEffect, useState } from "react";
import { AI_PROVIDERS, ProviderVectorLogo } from "./ProviderLogos";

const CYCLE_MS = 2600;

export function ProviderTickerHeading() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches || isPaused) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % AI_PROVIDERS.length);
    }, CYCLE_MS);

    return () => window.clearInterval(timer);
  }, [isPaused]);

  const current = AI_PROVIDERS[activeIndex];

  return (
    <div className="mx-auto max-w-[840px]">
      <h1 className="font-display text-[32px] font-extrabold leading-[1.14] tracking-tight text-[var(--vitrip-text)] sm:text-[44px] md:text-[54px]">
        <span className="block">Monte seu roteiro</span>
        <span className="mt-1 inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-2">
          <span>com o</span>
          <span
            key={current.id}
            data-testid="landing-provider-pill"
            data-provider={current.id}
            className={`inline-flex items-center gap-2 rounded-[15px] px-3.5 py-1 align-middle transition-[background-color,transform,opacity] duration-300 ease-out sm:rounded-[18px] sm:px-4 sm:py-1.5 ${current.pillBgClass}`}
          >
            <ProviderVectorLogo
              id={current.id}
              monochrome
              className="h-6 w-6 shrink-0 sm:h-7 sm:w-7 md:h-8 md:w-8"
            />
            <span className="font-display font-extrabold tracking-tight">
              {current.name}
            </span>
          </span>
        </span>
      </h1>

      <div
        className="mt-4 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-xs text-[var(--vitrip-muted)]"
        role="group"
        aria-label="Escolha um provedor de inteligência artificial"
      >
        <span className="font-mono-spec text-[11px] text-[var(--vitrip-muted)]">
          Compatível com:
        </span>
        {AI_PROVIDERS.map((provider, index) => {
          const active = index === activeIndex;
          return (
            <button
              key={provider.id}
              type="button"
              onClick={() => {
                setActiveIndex(index);
                setIsPaused(true);
              }}
              aria-pressed={active}
              className={`vitrip-press inline-flex min-h-11 items-center rounded-full px-3 py-1 font-mono-spec text-xs font-semibold transition-colors ${
                active
                  ? `bg-[var(--vitrip-surface-subtle)] ${provider.textClass} ring-1 ring-[var(--vitrip-border)]`
                  : "text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-low)] hover:text-[var(--vitrip-text)]"
              }`}
            >
              {provider.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
