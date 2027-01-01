"use client";

import { useState } from "react";
import type { ReservationStatus, TripReservation } from "@/domain/essentials";
import {
  createReservationAction,
  deleteReservationAction,
  seedReservationsAction,
  updateReservationAction,
  updateReservationStatusAction,
} from "@/app/trips/essentials-actions";
import type { LocalEssentialsSnapshot } from "./essentials-local";

interface UseReservationsStateParams {
  mode: "auth" | "demo";
  tripId: string;
  initialReservations: TripReservation[];
  initiallySeeded: boolean;
  saveLocal: (partial: Partial<LocalEssentialsSnapshot>) => void;
  setErrorMessage: (msg: string | null) => void;
  setBusyAction: (busy: boolean) => void;
}

export function useReservationsState({
  mode,
  tripId,
  initialReservations,
  initiallySeeded,
  saveLocal,
  setErrorMessage,
  setBusyAction,
}: UseReservationsStateParams) {
  const [reservations, setReservations] =
    useState<TripReservation[]>(initialReservations);
  const [reservationsSeeded, setReservationsSeeded] =
    useState<boolean>(initiallySeeded);

  function hydrateReservationsFromLocal(list: TripReservation[]) {
    setReservations(list);
    setReservationsSeeded(true);
  }

  async function persistReservationsSeed(
    nextList: TripReservation[]
  ): Promise<boolean> {
    setReservations(nextList);
    setReservationsSeeded(true);
    if (mode === "demo") return true;

    setBusyAction(true);
    try {
      const res = await seedReservationsAction({
        tripId,
        items: nextList.map((r) => ({
          title: r.title,
          subtitle: r.subtitle,
          url: r.url,
          status: r.status,
        })),
      });
      if (!res.ok) {
        setErrorMessage(res.error ?? "Não foi possível salvar as reservas.");
        return false;
      }
      setReservations(res.reservations);
      if (!res.persisted) {
        saveLocal({
          reservations: res.reservations,
          reservationsSeeded: true,
        });
      }
      return true;
    } finally {
      setBusyAction(false);
    }
  }

  async function toggleReservationStatus(item: TripReservation) {
    setErrorMessage(null);
    const nextStatus: ReservationStatus =
      item.status === "reserved" ? "pending" : "reserved";
    const nextList = reservations.map((r) =>
      r.id === item.id ? { ...r, status: nextStatus } : r
    );
    if (mode === "demo") {
      setReservations(nextList);
      return;
    }
    if (!reservationsSeeded || item.id.startsWith("draft-")) {
      await persistReservationsSeed(nextList);
      return;
    }
    setReservations(nextList);
    const res = await updateReservationStatusAction({
      tripId,
      reservationId: item.id,
      status: nextStatus,
    });
    if (!res.ok) {
      setReservations(reservations);
      setErrorMessage(res.error ?? "Não foi possível atualizar a reserva.");
    } else if (!res.persisted) {
      saveLocal({ reservations: nextList, reservationsSeeded: true });
    }
  }

  async function editReservation(
    item: TripReservation,
    next: { title: string; subtitle: string | null; url: string | null }
  ): Promise<boolean> {
    setErrorMessage(null);
    if (next.url && !/^https?:\/\//i.test(next.url)) {
      setErrorMessage(
        "Informe um link válido começando com https:// ou http://."
      );
      return false;
    }
    const nextList = reservations.map((r) =>
      r.id === item.id
        ? { ...r, title: next.title, subtitle: next.subtitle, url: next.url }
        : r
    );
    if (mode === "demo") {
      setReservations(nextList);
      return true;
    }
    if (!reservationsSeeded || item.id.startsWith("draft-")) {
      return persistReservationsSeed(nextList);
    }
    setReservations(nextList);
    const res = await updateReservationAction({
      tripId,
      reservationId: item.id,
      title: next.title,
      subtitle: next.subtitle,
      url: next.url,
    });
    if (!res.ok) {
      setReservations(reservations);
      setErrorMessage(res.error ?? "Não foi possível editar a reserva.");
      return false;
    }
    if (res.reservation) {
      setReservations((prev) =>
        prev.map((r) => (r.id === item.id ? res.reservation! : r))
      );
    } else if (!res.persisted) {
      saveLocal({ reservations: nextList, reservationsSeeded: true });
    }
    return true;
  }

  async function deleteReservation(item: TripReservation) {
    setErrorMessage(null);
    const nextList = reservations.filter((r) => r.id !== item.id);
    if (mode === "demo") {
      setReservations(nextList);
      return;
    }
    if (!reservationsSeeded || item.id.startsWith("draft-")) {
      if (nextList.length === 0) {
        setReservations([]);
        setReservationsSeeded(true);
        saveLocal({ reservations: [], reservationsSeeded: true });
        return;
      }
      await persistReservationsSeed(nextList);
      return;
    }
    setReservations(nextList);
    const res = await deleteReservationAction({
      tripId,
      reservationId: item.id,
    });
    if (!res.ok) {
      setReservations(reservations);
      setErrorMessage(res.error ?? "Não foi possível remover a reserva.");
    } else if (!res.persisted) {
      saveLocal({ reservations: nextList, reservationsSeeded: true });
    }
  }

  async function addReservation(input: {
    title: string;
    subtitle: string | null;
    url: string | null;
  }): Promise<boolean> {
    setErrorMessage(null);
    if (input.url && !/^https?:\/\//i.test(input.url)) {
      setErrorMessage(
        "Informe um link válido começando com https:// ou http://."
      );
      return false;
    }
    const draft: TripReservation = {
      id: `local-res-${Date.now()}`,
      tripId,
      title: input.title,
      subtitle: input.subtitle,
      url: input.url,
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    if (mode === "demo") {
      setReservations((prev) => [...prev, draft]);
      return true;
    }
    if (!reservationsSeeded) {
      return persistReservationsSeed([...reservations, draft]);
    }
    setReservations((prev) => [...prev, draft]);
    const res = await createReservationAction({ tripId, ...input });
    if (!res.ok || !res.reservation) {
      setReservations((prev) => prev.filter((r) => r.id !== draft.id));
      setErrorMessage(res.error ?? "Não foi possível adicionar a reserva.");
      return false;
    }
    const created = res.reservation;
    setReservations((prev) => {
      const updated = prev.map((r) => (r.id === draft.id ? created : r));
      if (!res.persisted) {
        saveLocal({ reservations: updated, reservationsSeeded: true });
      }
      return updated;
    });
    return true;
  }

  return {
    reservations,
    hydrateReservationsFromLocal,
    toggleReservationStatus,
    editReservation,
    deleteReservation,
    addReservation,
  };
}
