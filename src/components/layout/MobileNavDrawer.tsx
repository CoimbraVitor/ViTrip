"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LogIn,
  LogOut,
  Luggage,
  Map,
  Menu,
  Route,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { ViTripWordmark } from "@/components/brand/ViTripLogo";
import { ThemeSegmentedControl } from "@/components/theme/ThemeToggle";
import { AiStatusWidget } from "@/components/ai/AiStatusWidget";

interface MobileNavDrawerProps {
  mode: "demo" | "auth";
  userEmail?: string | null;
  signOutAction?: () => Promise<void>;
}

const AUTH_LINKS = [
  { href: "/trips", label: "Viagens", Icon: Luggage },
  { href: "/next-trip", label: "Próxima Viagem", Icon: Route },
  { href: "/travelers", label: "Viajantes", Icon: Users },
  { href: "/settings", label: "Ajustes", Icon: SlidersHorizontal },
  { href: "/demo", label: "Demonstração", Icon: Map },
] as const;

export function MobileNavDrawer({
  mode,
  userEmail,
  signOutAction,
}: MobileNavDrawerProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid="mobile-menu-button"
        aria-label="Abrir menu"
        aria-expanded={open}
        className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)] md:hidden"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-50 md:hidden"
              role="dialog"
              aria-modal="true"
              aria-label="Menu principal"
            >
              {/* Dimmed backdrop — closes drawer on tap outside */}
              <button
                type="button"
                aria-label="Fechar menu"
                onClick={() => setOpen(false)}
                className="fixed inset-0 h-full w-full bg-black/45 backdrop-blur-[2px]"
              />

              {/* Fluid slide-over drawer */}
              <aside
                data-testid="mobile-nav-drawer"
                className="vitrip-glass-strong vitrip-drawer-enter fixed inset-y-0 right-0 flex w-[84vw] max-w-xs flex-col overscroll-contain border-l border-[var(--vitrip-border)] shadow-[0_12px_36px_rgba(0,0,0,0.28)]"
              >
                <div className="flex items-center justify-between border-b border-[var(--vitrip-divider)] px-4 py-3.5">
                  <Link
                    href={mode === "auth" ? "/trips" : "/"}
                    prefetch={true}
                    onClick={() => setOpen(false)}
                    data-testid="drawer-logo-link"
                    aria-label="ViTrip — voltar para a página inicial"
                    className="vitrip-press inline-flex min-h-11 items-center rounded-xl pr-2"
                  >
                    <ViTripWordmark
                      subtitle={mode === "demo" ? "Demonstração" : undefined}
                    />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    data-testid="mobile-menu-close"
                    aria-label="Fechar menu"
                    className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-[var(--vitrip-surface-subtle)] text-[var(--vitrip-text)]"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
                  {/* Primary Navigation */}
                  <nav aria-label="Links do menu" className="space-y-1">
                    {mode === "auth" ? (
                      AUTH_LINKS.map(({ href, label, Icon }) => {
                        const active =
                          pathname === href || pathname.startsWith(`${href}/`);
                        return (
                          <Link
                            key={href}
                            href={href}
                            prefetch={true}
                            aria-current={active ? "page" : undefined}
                            data-active={active ? "true" : "false"}
                            onClick={() => setOpen(false)}
                            className={`vitrip-press flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold ${
                              active
                                ? "bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)] ring-1 ring-inset ring-[var(--vitrip-accent-ink)]/25"
                                : "text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{label}</span>
                          </Link>
                        );
                      })
                    ) : (
                      <>
                        <Link
                          href="/demo"
                          prefetch={true}
                          onClick={() => setOpen(false)}
                          className="vitrip-press flex min-h-11 items-center gap-3 rounded-xl bg-[var(--vitrip-accent-soft)] px-3 text-sm font-semibold text-[var(--vitrip-accent-ink)]"
                        >
                          <Map className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Viagem de Exemplo</span>
                        </Link>
                        <Link
                          href="/login"
                          prefetch={true}
                          onClick={() => setOpen(false)}
                          className="vitrip-press flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                        >
                          <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Entrar ou criar conta</span>
                        </Link>
                      </>
                    )}
                  </nav>

                  {/* Theme Switcher */}
                  <div className="space-y-2 border-t border-[var(--vitrip-divider)] pt-4">
                    <p className="text-xs font-semibold text-[var(--vitrip-muted)]">
                      Aparência
                    </p>
                    <ThemeSegmentedControl />
                  </div>

                  {/* AI Status & Usage Indicator */}
                  <div className="border-t border-[var(--vitrip-divider)] pt-4">
                    <AiStatusWidget compact />
                  </div>
                </div>

                {/* Account Footer & Sign Out */}
                {mode === "auth" && signOutAction ? (
                  <div className="border-t border-[var(--vitrip-divider)] p-4">
                    {userEmail ? (
                      <p className="mb-2 truncate text-xs text-[var(--vitrip-muted)]">
                        {userEmail}
                      </p>
                    ) : null}
                    <form action={signOutAction}>
                      <button
                        type="submit"
                        className="vitrip-press flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        Sair da conta
                      </button>
                    </form>
                  </div>
                ) : null}
              </aside>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
