export function ViTripMark({
  className = "h-9 w-9",
}: {
  className?: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[11px] bg-[#B12400] shadow-sm dark:bg-[#FD5832] ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-[62%] w-[62%]"
      >
        {/* Símbolo Rota-V (Proposta A — Sol & Terracota) */}
        <path
          d="M5.5 7.5L13.6 25.5C14.5 27.5 17.5 27.5 18.4 25.5L26.5 7.5"
          className="stroke-white dark:stroke-[#280300]"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11 7.5L16 18.5L21 7.5"
          className="stroke-[#FFB4A3] dark:stroke-[#742412]"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx="25.5"
          cy="7.5"
          r="2.6"
          className="fill-[#FFDAD2] dark:fill-white"
        />
      </svg>
    </span>
  );
}

export function ViTripWordmark({
  size = "md",
  subtitle,
}: {
  size?: "md" | "lg";
  subtitle?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <ViTripMark className={size === "lg" ? "h-11 w-11 rounded-[14px]" : "h-9 w-9"} />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display font-bold tracking-tight text-[var(--vitrip-text)] ${
            size === "lg" ? "text-[26px]" : "text-[18px]"
          }`}
        >
          Vi<span className="text-[var(--vitrip-accent-ink)]">Trip</span>
        </span>
        {subtitle ? (
          <span className="mt-0.5 text-[11px] font-semibold text-[var(--vitrip-muted)]">
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
