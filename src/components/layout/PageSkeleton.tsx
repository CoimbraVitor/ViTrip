export function PageSkeleton({
  variant = "list",
}: {
  variant?: "list" | "detail" | "form";
}) {
  return (
    <div
      className="min-h-screen bg-[var(--vitrip-bg)]"
      role="status"
      aria-label="Carregando página..."
    >
      <div className="vitrip-glass sticky top-0 z-30 h-16 border-b border-[var(--vitrip-border)]">
        <div className="mx-auto flex h-full max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 animate-pulse rounded-xl bg-[var(--vitrip-surface-subtle)]" />
            <div className="h-4 w-20 animate-pulse rounded-lg bg-[var(--vitrip-surface-subtle)]" />
          </div>
          <div className="h-9 w-24 animate-pulse rounded-full bg-[var(--vitrip-surface-subtle)]" />
        </div>
      </div>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 pb-24">
        <div className="vitrip-card rounded-2xl p-5 sm:p-6">
          <div className="h-7 w-52 animate-pulse rounded-lg bg-[var(--vitrip-surface-subtle)]" />
          <div className="mt-2.5 h-4 w-36 animate-pulse rounded-lg bg-[var(--vitrip-surface-subtle)]" />
        </div>

        {variant === "detail" ? (
          <div className="flex gap-2 border-b border-[var(--vitrip-border)] pb-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-9 w-24 animate-pulse rounded-xl bg-[var(--vitrip-surface-subtle)]"
              />
            ))}
          </div>
        ) : null}

        {variant === "form" ? (
          <div className="vitrip-card space-y-4 rounded-2xl p-6">
            <div className="h-5 w-44 animate-pulse rounded-lg bg-[var(--vitrip-surface-subtle)]" />
            <div className="h-11 w-full animate-pulse rounded-xl bg-[var(--vitrip-surface-subtle)]" />
            <div className="h-11 w-40 animate-pulse rounded-xl bg-[var(--vitrip-surface-subtle)]" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="vitrip-card space-y-3 rounded-2xl p-5"
              >
                <div className="h-4 w-24 animate-pulse rounded-lg bg-[var(--vitrip-surface-subtle)]" />
                <div className="h-6 w-3/4 animate-pulse rounded-lg bg-[var(--vitrip-surface-subtle)]" />
                <div className="h-4 w-1/2 animate-pulse rounded-lg bg-[var(--vitrip-surface-subtle)]" />
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
