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
            <div className="vitrip-shimmer h-9 w-9 rounded-[11px]" />
            <div className="vitrip-shimmer h-4 w-20 rounded-full" />
          </div>
          <div className="vitrip-shimmer h-9 w-24 rounded-full" />
        </div>
      </div>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-5 pb-24">
        {variant === "list" ? (
          <div className="vitrip-shimmer h-14 w-full rounded-full" />
        ) : (
          <div className="vitrip-card rounded-[24px] p-5 sm:p-6">
            <div className="vitrip-shimmer h-7 w-56 rounded-full" />
            <div className="vitrip-shimmer mt-2.5 h-4 w-40 rounded-full" />
          </div>
        )}

        {variant === "detail" ? (
          <div className="flex gap-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="vitrip-shimmer h-10 w-24 rounded-full"
              />
            ))}
          </div>
        ) : null}

        {variant === "form" ? (
          <div className="vitrip-card space-y-4 rounded-[24px] p-6">
            <div className="vitrip-shimmer h-5 w-44 rounded-full" />
            <div className="vitrip-shimmer h-11 w-full rounded-2xl" />
            <div className="vitrip-shimmer h-11 w-40 rounded-full" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="vitrip-card overflow-hidden rounded-[20px]"
              >
                <div className="vitrip-shimmer h-[176px] w-full" />
                <div className="space-y-2.5 p-4">
                  <div className="vitrip-shimmer h-5 w-3/4 rounded-full" />
                  <div className="vitrip-shimmer h-4 w-1/2 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
