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
 * Accessible horizontal underline tab bar implementing WAI-ARIA Tabs:
 * roving tabindex, ArrowLeft/ArrowRight/Home/End keyboard navigation,
 * and a right-edge fade cue on horizontal overflow.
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
    <div className="relative mt-5">
      <nav
        aria-label={ariaLabel}
        role="tablist"
        className="vitrip-tabs-scroll flex gap-1 border-b border-[var(--vitrip-border)] pr-8"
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
              className={`vitrip-press inline-flex min-h-11 shrink-0 snap-start items-center gap-1.5 border-b-2 px-3.5 text-sm font-semibold transition-colors ${
                active
                  ? "border-[var(--vitrip-accent-ink)] text-[var(--vitrip-accent-ink)]"
                  : "border-transparent text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
              }`}
            >
              <span>{item.label}</span>
              {typeof item.count === "number" && item.count > 0 ? (
                <span className="rounded-full bg-[var(--vitrip-surface-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--vitrip-muted)] tabular-nums">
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
        className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[var(--vitrip-bg)] to-transparent md:hidden"
      />
    </div>
  );
}
