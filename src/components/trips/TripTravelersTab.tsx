"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Plus, UserMinus, UserPlus } from "lucide-react";
import { MOBILITY_LABELS, type TravelerProfile } from "@/domain/traveler";
import {
  linkTravelerToTripAction,
  unlinkTravelerFromTripAction,
} from "@/app/trips/phase2-actions";

interface TripTravelersTabProps {
  tripId: string;
  linkedTravelers: TravelerProfile[];
  allTravelers: TravelerProfile[];
}

export function TripTravelersTab({
  tripId,
  linkedTravelers,
  allTravelers,
}: TripTravelersTabProps) {
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const linkedIds = new Set(linkedTravelers.map((t) => t.id));
  const available = allTravelers.filter((t) => !linkedIds.has(t.id));

  function handleLink(travelerId: string) {
    setError(null);
    setBusyId(travelerId);
    startTransition(async () => {
      const res = await linkTravelerToTripAction(tripId, travelerId);
      if (!res.ok) setError(res.error);
      setBusyId(null);
    });
  }

  function handleUnlink(travelerId: string) {
    setError(null);
    setBusyId(travelerId);
    startTransition(async () => {
      const res = await unlinkTravelerFromTripAction(tripId, travelerId);
      if (!res.ok) setError(res.error);
      setBusyId(null);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#475569]">
          Vincule personas reutilizáveis para personalizar alertas de esforço físico, interesses e sugestões alimentares desta viagem.
        </p>
        <Link
          href="/travelers"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#0F4C5C] px-4 text-sm font-bold text-white transition hover:bg-[#0A3642]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Gerenciar Personas
        </Link>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
        >
          {error}
        </div>
      ) : null}

      {/* Linked Travelers */}
      <section aria-labelledby="linked-travelers-heading">
        <h2
          id="linked-travelers-heading"
          className="text-base font-bold text-[#0F172A]"
        >
          Viajantes nesta viagem ({linkedTravelers.length})
        </h2>

        {linkedTravelers.length === 0 ? (
          <p className="mt-2 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-5 text-sm text-[#475569]">
            Nenhum viajante vinculado a esta viagem ainda.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
            {linkedTravelers.map((t) => (
              <article
                key={t.id}
                className="flex flex-col justify-between rounded-2xl border border-[#0F4C5C]/30 bg-[#FFFFFF] p-5 shadow-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[#0F172A]">
                      {t.name}, {t.age} anos
                    </h3>
                    <span className="rounded-full bg-[#0F4C5C]/10 px-3 py-1 text-xs font-bold text-[#0F4C5C]">
                      {MOBILITY_LABELS[t.mobilityLevel]}
                    </span>
                  </div>
                  {t.professionInterests ? (
                    <p className="mt-2 text-xs text-[#0F172A]">
                      <strong>Interesses:</strong> {t.professionInterests}
                    </p>
                  ) : null}
                  {t.mobilityNotes ? (
                    <p className="mt-1 text-xs text-[#475569]">
                      <strong>Mobilidade:</strong> {t.mobilityNotes}
                    </p>
                  ) : null}
                  {t.dietaryPreferences ? (
                    <p className="mt-1 text-xs text-[#475569]">
                      <strong>Alimentação:</strong> {t.dietaryPreferences}
                    </p>
                  ) : null}
                </div>

                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    disabled={busyId === t.id}
                    onClick={() => handleUnlink(t.id)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-red-200 px-3.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    <UserMinus className="h-4 w-4" aria-hidden="true" />
                    Desvincular
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Available Travelers to Link */}
      {available.length > 0 ? (
        <section aria-labelledby="available-travelers-heading">
          <h2
            id="available-travelers-heading"
            className="text-base font-bold text-[#0F172A]"
          >
            Adicionar persona existente ({available.length})
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {available.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-4"
              >
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">
                    {t.name}, {t.age} anos
                  </p>
                  <p className="text-xs text-[#475569]">
                    {MOBILITY_LABELS[t.mobilityLevel]}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === t.id}
                  onClick={() => handleLink(t.id)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#C2510E] px-3.5 text-xs font-bold text-white transition hover:bg-[#A3420A] disabled:opacity-50"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Vincular
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
