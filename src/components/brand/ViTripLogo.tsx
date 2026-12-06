export function ViTripMark({
  className = "h-8 w-8",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill="#0066CC" />
      {/* Geometric V monogram whose ascending stroke suggests a flight/route fold */}
      <path
        d="M9.5 11.25L16.35 25.5C16.82 26.48 18.2 26.5 18.7 25.54L26.6 10.6"
        stroke="#FFFFFF"
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Subtle cross-route fold bar forming an understated VT geometry */}
      <path
        d="M21.4 10.6H26.8"
        stroke="#93C5FD"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Destination waypoint dot in negative space */}
      <circle cx="17.8" cy="13.2" r="2.1" fill="#FFFFFF" />
    </svg>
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
      <ViTripMark className={size === "lg" ? "h-10 w-10" : "h-8 w-8"} />
      <span className="flex flex-col leading-none">
        <span
          className={`font-semibold tracking-tight text-[var(--vitrip-text)] ${
            size === "lg" ? "text-2xl" : "text-base"
          }`}
        >
          Vi<span className="text-[var(--vitrip-accent-ink)]">Trip</span>
        </span>
        {subtitle ? (
          <span className="mt-0.5 text-[11px] font-medium text-[var(--vitrip-muted)]">
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
