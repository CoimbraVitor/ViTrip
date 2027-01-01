"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import type { TripStatus } from "@/domain/trip";
import { updateTripStatusAction } from "@/app/trips/actions";

const STATUS_OPTIONS: ReadonlyArray<{ value: TripStatus; label: string }> = [
  { value: "planning", label: "Planejando" },
  { value: "confirmed", label: "Confirmada" },
  { value: "completed", label: "Concluída" },
];

const STATUS_LABELS: Record<TripStatus, string> = {
  planning: "Planejando",
  confirmed: "Confirmada",
  completed: "Concluída",
};

function getStatusPillClasses(status: TripStatus): string {
  if (status === "confirmed") {
    return "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]";
  }
  if (status === "completed") {
    return "border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] text-[var(--vitrip-success)]";
  }
  return "border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:border-[var(--vitrip-accent-ink)]";
}

interface TripQuickStatusControlProps {
  tripId: string;
  tripTitle: string;
  status: TripStatus;
  testId?: string;
}

export function TripQuickStatusControl({
  tripId,
  tripTitle,
  status,
  testId,
}: TripQuickStatusControlProps) {
  const router = useRouter();
  const selectId = useId();
  const [currentStatus, setCurrentStatus] = useState<TripStatus>(status);
  const [justSaved, setJustSaved] = useState(false);
  const [announcement, setAnnouncement] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setCurrentStatus(status);
  }, [status]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const nextStatus = e.target.value as TripStatus;
    if (nextStatus === currentStatus) return;

    const previousStatus = currentStatus;
    setCurrentStatus(nextStatus);
    setError(null);
    setJustSaved(false);

    startTransition(async () => {
      const result = await updateTripStatusAction(tripId, nextStatus);
      if (!result.ok) {
        setCurrentStatus(previousStatus);
        setError(result.error ?? "Não foi possível atualizar o status.");
        return;
      }

      setJustSaved(true);
      setAnnouncement(
        `Status da viagem ${tripTitle} atualizado para ${STATUS_LABELS[nextStatus]}.`
      );
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
      savedTimerRef.current = window.setTimeout(() => {
        setJustSaved(false);
      }, 1800);

      router.refresh();
    });
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <div className="relative inline-flex items-center">
        <label htmlFor={selectId} className="sr-only">
          Status da viagem {tripTitle}
        </label>
        <select
          id={selectId}
          value={currentStatus}
          disabled={isPending}
          aria-busy={isPending}
          data-testid={testId ?? `trip-status-select-${tripId}`}
          onChange={handleChange}
          className={`vitrip-press min-h-11 cursor-pointer appearance-none rounded-full border py-2 pr-8 pl-3.5 text-xs font-bold transition-colors disabled:cursor-wait disabled:opacity-70 ${getStatusPillClasses(currentStatus)}`}
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2"
        >
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : justSaved ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </span>
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>

      {error ? (
        <span
          role="alert"
          className="max-w-[200px] text-right text-[11px] font-medium text-[var(--vitrip-danger)]"
        >
          {error}
        </span>
      ) : null}
    </div>
  );
}
