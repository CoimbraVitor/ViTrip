"use client";

import { useRef, type KeyboardEvent } from "react";
import type { LucideIcon } from "lucide-react";

export interface TripTabItem<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
  count?: number | null;
  hasNotification?: boolean;
}

interface TripTabsProps<T extends string> {
  ariaLabel: string;
  items: readonly TripTabItem<T>[];
  activeTab: string;
  onSelect: (id: T) => void;
  idPrefix?: string;
}

/**
 * Unified 5-tab icon-over-label selector (Proposta A — Sol & Terracota) implementing WAI-ARIA Tabs:
 * roving tabindex, ArrowLeft/ArrowRight/Home/End keyboard navigation, >= 44x44px touch targets,
 * optional counter badge, and optional terracotta notification dot.
 */
export function TripTabs<T extends string>({
  ariaLabel,
  items,
  activeTab,
  onSelect,
  idPrefix = "vitrip-tab",
}: TripTabsProps<T>) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasActiveInList = items.some((item) => item.id === activeTab);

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
    <div className="mt-4">
      <nav
        aria-label={ariaLabel}
        role="tablist"
        className="flex w-full items-stretch gap-0.5 rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] p-1 shadow-[var(--vitrip-shadow-card)] sm:gap-1.5 sm:p-1.5"
      >
        {items.map((item, idx) => {
          const active = activeTab === item.id;
          const Icon = item.icon;
          const showCount = typeof item.count === "number" && item.count > 0;

          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`${idPrefix}-${item.id}`}
              type="button"
              role="tab"
              tabIndex={active || (!hasActiveInList && idx === 0) ? 0 : -1}
              aria-selected={active}
              aria-controls={`${idPrefix}-panel-${item.id}`}
              onClick={() => onSelect(item.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`vitrip-press vitrip-tab-slide relative flex min-h-[58px] min-w-[44px] flex-auto flex-col items-center justify-center gap-1 rounded-xl px-1.5 pt-2 pb-2.5 text-[11px] font-bold leading-none tracking-[-0.01em] sm:flex-1 sm:px-3 sm:text-xs ${
                active
                  ? "bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)] ring-1 ring-[var(--vitrip-accent)]/25"
                  : "text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-low)] hover:text-[var(--vitrip-text)]"
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Icon
                  className={`h-[18px] w-[18px] sm:h-5 sm:w-5 ${
                    active ? "stroke-[2.25]" : "stroke-[1.9]"
                  }`}
                  aria-hidden="true"
                />
                {showCount ? (
                  <span
                    data-testid={`${idPrefix}-count-${item.id}`}
                    className={`font-mono-spec absolute -top-1.5 -right-3.5 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none ${
                      active
                        ? "bg-[var(--vitrip-accent)] text-white"
                        : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] text-[var(--vitrip-text)]"
                    }`}
                  >
                    {item.count}
                  </span>
                ) : null}
                {item.hasNotification ? (
                  <span
                    data-testid={`${idPrefix}-dot-${item.id}`}
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-1.5 h-2 w-2 rounded-full bg-[var(--vitrip-accent-bright)] ring-2 ring-[var(--vitrip-surface)]"
                  />
                ) : null}
              </span>

              <span className="max-w-full truncate">{item.label}</span>

              {item.hasNotification ? (
                <span className="sr-only">com avisos pendentes</span>
              ) : null}

              {active ? (
                <span
                  aria-hidden="true"
                  className="absolute bottom-1 h-[3px] w-6 rounded-full bg-[var(--vitrip-accent)] dark:bg-[var(--vitrip-accent-bright)]"
                />
              ) : null}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
