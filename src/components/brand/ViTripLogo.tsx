export type PinoMood = "idle" | "happy" | "thinking";

interface PinoMascotProps {
  className?: string;
  mood?: PinoMood;
  floating?: boolean;
  variant?: "default" | "on-accent";
  label?: string;
}

export function PinoMascot({
  className = "h-10 w-10",
  mood = "idle",
  floating = false,
  variant = "default",
  label,
}: PinoMascotProps) {
  const isOnAccent = variant === "on-accent";
  const bodyFill = isOnAccent ? "#FFFFFF" : "#FD5832";
  const faceClass = isOnAccent
    ? "fill-[#B12400]"
    : "fill-[#271814] dark:fill-[#1E100C]";
  const mouthClass = isOnAccent
    ? "stroke-[#B12400]"
    : "stroke-[#271814] dark:stroke-[#1E100C]";

  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} ${floating ? "pino-mascot-float" : ""}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {floating || mood === "thinking" ? (
        <style>{`
          @keyframes pino-float {
            0%, 100% { transform: translateY(0px) rotate(0deg); }
            50% { transform: translateY(-3.5px) rotate(1.5deg); }
          }
          @keyframes pino-think-dot {
            0%, 100% { opacity: 0.45; transform: scale(0.92); }
            50% { opacity: 1; transform: scale(1.08); }
          }
          .pino-mascot-float {
            animation: pino-float 3.2s ease-in-out infinite;
            transform-origin: center;
          }
          .pino-think-primary {
            animation: pino-think-dot 1.4s ease-in-out infinite;
            transform-box: fill-box;
            transform-origin: center;
          }
          .pino-think-secondary {
            animation: pino-think-dot 1.4s ease-in-out 0.35s infinite;
            transform-box: fill-box;
            transform-origin: center;
          }
          @media (prefers-reduced-motion: reduce) {
            .pino-mascot-float,
            .pino-think-primary,
            .pino-think-secondary {
              animation: none !important;
            }
          }
        `}</style>
      ) : null}

      {/* Corpo pin-feijão do mascote Pino (Paleta Sol & Terracota) */}
      <path
        d="M56 14C73 14 84 26 83 43C82 59 69 72 52 80C45 83.3 39 81 35 76C23 65 17 53 19 38C21 22 36 14 56 14Z"
        fill={bodyFill}
      />

      {/* Reflexo suave no topo esquerdo */}
      {!isOnAccent ? (
        <path
          d="M32 30C35 23 44 20 52 21"
          stroke="#FF9B83"
          strokeWidth="3.4"
          strokeLinecap="round"
          opacity="0.62"
        />
      ) : null}

      {/* Pontinho de rota ou pensamento */}
      {mood === "thinking" ? (
        <>
          <circle
            cx="83"
            cy="19"
            r="4.6"
            className="pino-think-primary fill-[#005F9D] dark:fill-[#9CCAFF]"
          />
          <circle
            cx="91"
            cy="11.5"
            r="2.6"
            className="pino-think-secondary fill-[#005F9D]/70 dark:fill-[#9CCAFF]/70"
          />
        </>
      ) : (
        <circle
          cx="84"
          cy="18"
          r="5"
          className={
            isOnAccent
              ? "fill-[#FFDAD2]"
              : "fill-[#B12400] dark:fill-[#FFB4A3]"
          }
        />
      )}

      {/* Olhos expressivos */}
      {mood === "thinking" ? (
        <>
          <ellipse cx="46" cy="40.5" rx="3.1" ry="4.2" className={faceClass} />
          <ellipse cx="64" cy="38.5" rx="3.1" ry="4.2" className={faceClass} />
          <circle cx="56" cy="50.5" r="2.9" className={faceClass} />
        </>
      ) : (
        <>
          <ellipse cx="46" cy="43" rx="3.1" ry="4.3" className={faceClass} />
          <ellipse cx="64" cy="41" rx="3.1" ry="4.3" className={faceClass} />

          {mood === "happy" && !isOnAccent ? (
            <>
              <ellipse
                cx="38.5"
                cy="49.5"
                rx="3.8"
                ry="2.2"
                fill="#B12400"
                fillOpacity="0.24"
              />
              <ellipse
                cx="70.5"
                cy="47.5"
                rx="3.8"
                ry="2.2"
                fill="#B12400"
                fillOpacity="0.24"
              />
            </>
          ) : null}

          <path
            d={
              mood === "happy"
                ? "M49.5 48.5C52.5 53.8 58.8 53.3 61 47.5"
                : "M50.5 49.2C53 52.8 58.2 52.3 60.2 48.2"
            }
            className={mouthClass}
            strokeWidth="3.1"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

export function ViTripMark({
  className = "h-9 w-9",
  mood = "idle",
}: {
  className?: string;
  mood?: PinoMood;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      aria-hidden="true"
    >
      <PinoMascot mood={mood} className="h-full w-full" />
    </span>
  );
}

export function ViTripWordmark({
  size = "md",
  subtitle,
  mood = "idle",
}: {
  size?: "md" | "lg";
  subtitle?: string;
  mood?: PinoMood;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <ViTripMark
        mood={mood}
        className={size === "lg" ? "h-11 w-11" : "h-9 w-9"}
      />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display font-bold tracking-tight text-[var(--vitrip-text)] ${
            size === "lg" ? "text-[26px]" : "text-[19px]"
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
