"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Luggage, SlidersHorizontal, Stamp } from "lucide-react";

const AUTH_NAV_ITEMS = [
  { href: "/trips", label: "Viagens", Icon: Luggage, match: "/trips" },
  { href: "/passport", label: "Passaporte", Icon: Stamp, match: "/passport" },
  { href: "/next-trip", label: "Próxima", Icon: Compass, match: "/next-trip" },
  { href: "/settings", label: "Ajustes", Icon: SlidersHorizontal, match: "/settings" },
] as const;

export function MobileBottomNav() {
  const pathname = usePathname();
  const activeIndex = AUTH_NAV_ITEMS.findIndex(
    ({ match }) => pathname === match || pathname.startsWith(`${match}/`)
  );

  return (
    <nav
      aria-label="Navegação inferior"
      data-testid="mobile-bottom-nav"
      className="vitrip-glass-strong fixed inset-x-0 bottom-0 z-40 border-t border-[var(--vitrip-border)] pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="relative mx-auto grid max-w-lg grid-cols-4 px-2 py-1.5">
        {/* Sliding Active Pill Indicator (tab-slide 240ms) */}
        {activeIndex >= 0 ? (
          <span
            aria-hidden="true"
            className="vitrip-tab-slide pointer-events-none absolute top-1.5 bottom-1.5 left-2 w-[calc((100%-16px)/4)] rounded-[12px] bg-[var(--vitrip-accent-soft)] ring-1 ring-inset ring-[var(--vitrip-accent-ink)]/25"
            style={{ transform: `translateX(${activeIndex * 100}%)` }}
          />
        ) : null}

        {AUTH_NAV_ITEMS.map(({ href, label, Icon, match }) => {
          const active =
            pathname === match || pathname.startsWith(`${match}/`);
          return (
            <Link
              key={href}
              href={href}
              prefetch={true}
              aria-current={active ? "page" : undefined}
              data-active={active ? "true" : "false"}
              className={`vitrip-press relative z-10 flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-[12px] px-1 text-[11px] transition-colors ${
                active
                  ? "font-bold text-[var(--vitrip-accent-ink)]"
                  : "font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
              }`}
            >
              <Icon
                className={`h-5 w-5 ${active ? "stroke-[2.35]" : "stroke-[1.9]"}`}
                aria-hidden="true"
              />
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
