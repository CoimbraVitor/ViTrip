import type { ReactNode } from "react";

export type AiProviderId =
  | "gemini"
  | "openai"
  | "claude"
  | "groq"
  | "openrouter";

export interface AiProviderSpec {
  id: AiProviderId;
  name: string;
  /** Pill background with >= 4.5:1 contrast against white ink (WCAG AA) */
  pillBgClass: string;
  /** Accent text color for light/dark inline selector */
  textClass: string;
  /** Circle badge style for BYOK stack */
  badgeBgClass: string;
}

export const AI_PROVIDERS: readonly AiProviderSpec[] = [
  {
    id: "gemini",
    name: "Gemini",
    pillBgClass: "bg-[#1558B0] text-white shadow-[0_6px_20px_rgba(21,88,176,0.28)]",
    textClass: "text-[#1558B0] dark:text-[#9CCAFF]",
    badgeBgClass:
      "bg-white text-[#1A73E8] border border-[var(--vitrip-border)] dark:bg-[#271814]",
  },
  {
    id: "openai",
    name: "OpenAI",
    pillBgClass:
      "bg-[#18181B] text-white shadow-[0_6px_20px_rgba(24,24,27,0.26)] dark:bg-[#27272A]",
    textClass: "text-[#18181B] dark:text-[#F4F4F5]",
    badgeBgClass: "bg-[#101012] text-white",
  },
  {
    id: "claude",
    name: "Claude",
    pillBgClass: "bg-[#A84A2C] text-white shadow-[0_6px_20px_rgba(168,74,44,0.28)]",
    textClass: "text-[#A84A2C] dark:text-[#F3B097]",
    badgeBgClass: "bg-[#D97757] text-white",
  },
  {
    id: "groq",
    name: "Groq",
    pillBgClass: "bg-[#C4321C] text-white shadow-[0_6px_20px_rgba(196,50,28,0.28)]",
    textClass: "text-[#C4321C] dark:text-[#FF9E8A]",
    badgeBgClass: "bg-[#F55036] text-white",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    pillBgClass: "bg-[#4B4EDB] text-white shadow-[0_6px_20px_rgba(75,78,219,0.28)]",
    textClass: "text-[#4B4EDB] dark:text-[#B5B7FF]",
    badgeBgClass: "bg-[#6467F2] text-white",
  },
] as const;

export function ProviderVectorLogo({
  id,
  className = "h-5 w-5",
  monochrome = false,
}: {
  id: AiProviderId;
  className?: string;
  monochrome?: boolean;
}): ReactNode {
  switch (id) {
    case "gemini":
      return (
        <svg
          viewBox="0 0 28 28"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          {monochrome ? (
            <path
              d="M14 1.5C15.1 9.5 18.5 12.9 26.5 14C18.5 15.1 15.1 18.5 14 26.5C12.9 18.5 9.5 15.1 1.5 14C9.5 12.9 12.9 9.5 14 1.5Z"
              fill="currentColor"
            />
          ) : (
            <>
              <defs>
                <linearGradient
                  id="vitrip-gemini-grad"
                  x1="2"
                  y1="2"
                  x2="26"
                  y2="26"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop stopColor="#4285F4" />
                  <stop offset="0.52" stopColor="#9B72CB" />
                  <stop offset="1" stopColor="#D96570" />
                </linearGradient>
              </defs>
              <path
                d="M14 1.5C15.1 9.5 18.5 12.9 26.5 14C18.5 15.1 15.1 18.5 14 26.5C12.9 18.5 9.5 15.1 1.5 14C9.5 12.9 12.9 9.5 14 1.5Z"
                fill="url(#vitrip-gemini-grad)"
              />
            </>
          )}
        </svg>
      );

    case "openai":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={className}
          aria-hidden="true"
        >
          <path d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9 5.98 5.98 0 0 0 4.5 2.01 6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.73-7.07zM13.26 22.43a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.8.8 0 0 0 .39-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.05v5.58a4.5 4.5 0 0 1-4.49 4.5zM3.6 18.3a4.47 4.47 0 0 1-.54-3.01l.14.09 4.78 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06L9.74 19.95a4.5 4.5 0 0 1-6.14-1.65zM2.34 7.9a4.49 4.49 0 0 1 2.37-1.97V11.6a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0l-4.83-2.79A4.5 4.5 0 0 1 2.34 7.9zm16.6 3.86-5.84-3.37 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.49 4.49 0 0 1-.68 8.1v-5.68a.79.79 0 0 0-.4-.68zm2.01-3.02-.14-.09-4.77-2.78a.78.78 0 0 0-.79 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66zM8.31 12.86l-2.02-1.16a.08.08 0 0 1-.04-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.78 2.76a.8.8 0 0 0-.39.68l-.01 6.72zm1.1-2.37 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5v-3z" />
        </svg>
      );

    case "claude":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={className}
          aria-hidden="true"
        >
          <path d="M12 2.2l1.2 6.8 5.2-4.6-3.1 6.2 6.5-1.1-5.6 3.9 5.6 3.9-6.5-1.1 3.1 6.2-5.2-4.6L12 21.8l-1.2-6.8-5.2 4.6 3.1-6.2-6.5 1.1 5.6-3.9-5.6-3.9 6.5 1.1-3.1-6.2 5.2 4.6L12 2.2z" />
        </svg>
      );

    case "groq":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M15.6 8.2A4.8 4.8 0 1 0 16.5 13H12.2V10.6H19V13.4A7.2 7.2 0 1 1 17.2 6.3L15.6 8.2Z"
            fill="currentColor"
          />
        </svg>
      );

    case "openrouter":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M4 12h6l3-5h7" />
          <path d="M17 4l3 3-3 3" />
          <path d="M10 12l3 5h7" />
          <path d="M17 14l3 3-3 3" />
        </svg>
      );
  }
}
