"use client";

import { useRef, type KeyboardEvent } from "react";

export interface TripTabItem<T extends string> {
  id: T;
  label: string;
  count?: number | null;
}

interface TripTabsProps<T extends string> {
  ariaLabel: string;
  items: readonly TripTabItem<T>[];
  activeTab: T;
  onSelect: (id: T) => void;
  idPrefix?: string;
}

/**
 * Accessible horizontal pill tab bar (Proposta A — Sol & Terracota) implementing WAI-ARIA Tabs:
 * roving tabindex, ArrowLeft/ArrowRight/Home/End keyboard navigation,
 * and a subtle right-edge fade cue on horizontal overflow.
 */
export function TripTabs<T extends string>({
  ariaLabel,
  items,
  activeTab,
  onSelect,
  idPrefix = "vitrip-tab",
}: TripTabsProps<T>) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") {
      nextIndex = (index + 1) % items.length;
    } else if (e.key === "ArrowLeft") {
      nextIndex = (index - 1 + items.length) % items.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = items.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      const target = items[nextIndex];
      onSelect(target.id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div className="relative mt-4">
      <nav
        aria-label={ariaLabel}
        role="tablist"
        className="vitrip-tabs-scroll flex gap-1.5 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] p-1 pr-6"
      >
        {items.map((item, idx) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`${idPrefix}-${item.id}`}
              type="button"
              role="tab"
              tabIndex={active ? 0 : -1}
              aria-selected={active}
              aria-controls={`${idPrefix}-panel-${item.id}`}
              onClick={() => onSelect(item.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`vitrip-press vitrip-tab-slide inline-flex min-h-10 shrink-0 snap-start items-center gap-1.5 rounded-full px-3.5 text-xs font-bold sm:text-sm ${
                active
                  ? "bg-[var(--vitrip-accent)] text-white shadow-sm"
                  : "text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface)]/70 hover:text-[var(--vitrip-text)]"
              }`}
            >
              <span>{item.label}</span>
              {typeof item.count === "number" && item.count > 0 ? (
                <span
                  className={`font-mono-spec rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-[var(--vitrip-surface)] text-[var(--vitrip-muted)]"
                  }`}
                >
                  {item.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>
      {/* Subtle right-edge scroll cue on mobile when tabs overflow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-1 right-1 w-7 rounded-r-full bg-gradient-to-l from-[var(--vitrip-surface-low)] to-transparent md:hidden"
      />
    </div>
  );
}
