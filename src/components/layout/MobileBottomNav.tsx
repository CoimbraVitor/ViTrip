"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Luggage, Route, SlidersHorizontal, Users } from "lucide-react";

const AUTH_NAV_ITEMS = [
  { href: "/trips", label: "Viagens", Icon: Luggage, match: "/trips" },
  { href: "/next-trip", label: "Próxima", Icon: Route, match: "/next-trip" },
  { href: "/travelers", label: "Viajantes", Icon: Users, match: "/travelers" },
  { href: "/settings", label: "Ajustes", Icon: SlidersHorizontal, match: "/settings" },
] as const;

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegação inferior"
      data-testid="mobile-bottom-nav"
      className="vitrip-glass-strong fixed inset-x-0 bottom-0 z-40 border-t border-[var(--vitrip-border)] pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-4 px-1 py-1">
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
              className={`vitrip-press relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold transition-colors ${
                active
                  ? "bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]"
                  : "text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
              }`}
            >
              {active ? (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 h-0.5 w-6 rounded-full bg-[var(--vitrip-accent-ink)]"
                />
              ) : null}
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
