"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Luggage, Route, SlidersHorizontal, Users } from "lucide-react";

const DESKTOP_NAV_ITEMS = [
  { href: "/trips", label: "Viagens", Icon: Luggage },
  { href: "/next-trip", label: "Próxima", Icon: Route },
  { href: "/travelers", label: "Viajantes", Icon: Users },
  { href: "/settings", label: "Ajustes", Icon: SlidersHorizontal },
] as const;

export function DesktopNavLinks() {
  const pathname = usePathname();

  return (
    <>
      {DESKTOP_NAV_ITEMS.map(({ href, label, Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            prefetch={true}
            aria-current={active ? "page" : undefined}
            data-active={active ? "true" : "false"}
            className={`vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm transition-colors ${
              active
                ? "bg-[var(--vitrip-accent-soft)] font-semibold text-[var(--vitrip-accent-ink)] ring-1 ring-inset ring-[var(--vitrip-accent-ink)]/25"
                : "font-medium text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)] hover:text-[var(--vitrip-text)]"
            }`}
          >
            <Icon
              className={`h-4 w-4 ${
                active
                  ? "text-[var(--vitrip-accent-ink)]"
                  : "text-[var(--vitrip-muted)]"
              }`}
              aria-hidden="true"
            />
            <span>{label}</span>
          </Link>
        );
      })}
    </>
  );
}
