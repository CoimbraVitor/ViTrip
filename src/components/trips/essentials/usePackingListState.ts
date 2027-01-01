"use client";

import { useState } from "react";
import {
  mergeCopiedPackingItems,
  type PackingCategory,
  type PackingItem,
  type PackingSourceTripSummary,
} from "@/domain/essentials";
import { pluralize } from "@/domain/format";
import {
  copyPackingFromTripAction,
  createPackingItemAction,
  deletePackingItemAction,
  listOtherPackingTripsAction,
  seedPackingItemsAction,
  togglePackingItemAction,
  updatePackingItemAction,
} from "@/app/trips/essentials-actions";
import {
  DEMO_PACKING_SOURCE_TRIPS,
  type LocalEssentialsSnapshot,
} from "./essentials-local";

function formatCopyResultMessage(added: number, skipped: number): string {
  if (added === 0) {
    return "Nenhum item novo para copiar. Tudo desta viagem já está na sua mala.";
  }
  const base = `${pluralize(added, "item copiado", "itens copiados")} para sua mala.`;
  return skipped > 0
    ? `${base} ${pluralize(skipped, "repetido ignorado", "repetidos ignorados")}.`
    : base;
}

interface UsePackingListStateParams {
  mode: "auth" | "demo";
  tripId: string;
  initialItems: PackingItem[];
  initiallySeeded: boolean;
  defaultItems: PackingItem[];
  saveLocal: (partial: Partial<LocalEssentialsSnapshot>) => void;
  setErrorMessage: (msg: string | null) => void;
  setBusyAction: (busy: boolean) => void;
}

export function usePackingListState({
  mode,
  tripId,
  initialItems,
  initiallySeeded,
  defaultItems,
  saveLocal,
  setErrorMessage,
  setBusyAction,
}: UsePackingListStateParams) {
  const [packingItems, setPackingItems] = useState<PackingItem[]>(initialItems);
  const [packingSeeded, setPackingSeeded] = useState<boolean>(initiallySeeded);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  function hydratePackingFromLocal(items: PackingItem[]) {
    setPackingItems(items);
    setPackingSeeded(true);
  }

  async function persistPackingSeed(nextItems: PackingItem[]): Promise<boolean> {
    setPackingItems(nextItems);
    setPackingSeeded(true);
    if (mode === "demo") return true;

    setBusyAction(true);
    try {
      const res = await seedPackingItemsAction({
        tripId,
        items: nextItems.map((it) => ({
          label: it.label,
          category: it.category,
          packed: it.packed,
        })),
      });
      if (!res.ok) {
        setErrorMessage(res.error ?? "Não foi possível salvar a lista de mala.");
        return false;
      }
      setPackingItems(res.items);
      if (!res.persisted) {
        saveLocal({ packingItems: res.items, packingSeeded: true });
      }
      return true;
    } finally {
      setBusyAction(false);
    }
  }

  async function togglePacking(item: PackingItem) {
    setErrorMessage(null);
    const nextPacked = !item.packed;
    const nextItems = packingItems.map((it) =>
      it.id === item.id ? { ...it, packed: nextPacked } : it
    );
    if (mode === "demo") {
      setPackingItems(nextItems);
      return;
    }
    if (!packingSeeded || item.id.startsWith("draft-")) {
      await persistPackingSeed(nextItems);
      return;
    }
    setPackingItems(nextItems);
    const res = await togglePackingItemAction({
      tripId,
      itemId: item.id,
      packed: nextPacked,
    });
    if (!res.ok) {
      setPackingItems(packingItems);
      setErrorMessage(res.error ?? "Não foi possível atualizar o item.");
    } else if (!res.persisted) {
      saveLocal({ packingItems: nextItems, packingSeeded: true });
    }
  }

  async function editPacking(
    item: PackingItem,
    next: { label: string; category: PackingCategory }
  ): Promise<boolean> {
    setErrorMessage(null);
    const nextItems = packingItems.map((it) =>
      it.id === item.id
        ? { ...it, label: next.label, category: next.category }
        : it
    );
    if (mode === "demo") {
      setPackingItems(nextItems);
      return true;
    }
    if (!packingSeeded || item.id.startsWith("draft-")) {
      return persistPackingSeed(nextItems);
    }
    setPackingItems(nextItems);
    const res = await updatePackingItemAction({
      tripId,
      itemId: item.id,
      label: next.label,
      category: next.category,
    });
    if (!res.ok) {
      setPackingItems(packingItems);
      setErrorMessage(res.error ?? "Não foi possível editar o item.");
      return false;
    }
    if (res.item) {
      setPackingItems((prev) =>
        prev.map((it) => (it.id === item.id ? res.item! : it))
      );
    } else if (!res.persisted) {
      saveLocal({ packingItems: nextItems, packingSeeded: true });
    }
    return true;
  }

  async function deletePacking(item: PackingItem) {
    setErrorMessage(null);
    const nextItems = packingItems.filter((it) => it.id !== item.id);
    if (mode === "demo") {
      setPackingItems(nextItems);
      return;
    }
    if (!packingSeeded || item.id.startsWith("draft-")) {
      if (nextItems.length === 0) {
        setPackingItems([]);
        setPackingSeeded(true);
        saveLocal({ packingItems: [], packingSeeded: true });
        return;
      }
      await persistPackingSeed(nextItems);
      return;
    }
    setPackingItems(nextItems);
    const res = await deletePackingItemAction({ tripId, itemId: item.id });
    if (!res.ok) {
      setPackingItems(packingItems);
      setErrorMessage(res.error ?? "Não foi possível remover o item.");
    } else if (!res.persisted) {
      saveLocal({ packingItems: nextItems, packingSeeded: true });
    }
  }

  async function addPacking(input: {
    label: string;
    category: PackingCategory;
  }) {
    setErrorMessage(null);
    const draft: PackingItem = {
      id: `local-pack-${Date.now()}`,
      tripId,
      label: input.label,
      category: input.category,
      packed: false,
      createdAt: new Date().toISOString(),
    };
    if (mode === "demo") {
      setPackingItems((prev) => [...prev, draft]);
      return;
    }
    if (!packingSeeded) {
      await persistPackingSeed([...packingItems, draft]);
      return;
    }
    setPackingItems((prev) => [...prev, draft]);
    const res = await createPackingItemAction({
      tripId,
      label: input.label,
      category: input.category,
    });
    if (!res.ok || !res.item) {
      setPackingItems((prev) => prev.filter((it) => it.id !== draft.id));
      setErrorMessage(res.error ?? "Não foi possível adicionar o item.");
      return;
    }
    const created = res.item;
    setPackingItems((prev) => {
      const updated = prev.map((it) => (it.id === draft.id ? created : it));
      if (!res.persisted) {
        saveLocal({ packingItems: updated, packingSeeded: true });
      }
      return updated;
    });
  }

  async function loadOtherTrips(): Promise<{
    trips: PackingSourceTripSummary[];
    error: string | null;
  }> {
    if (mode === "demo") {
      return {
        trips: DEMO_PACKING_SOURCE_TRIPS.map((t) => ({
          tripId: t.tripId,
          title: t.title,
          destination: t.destination,
          startDate: t.startDate,
          itemCount: t.itemCount,
        })),
        error: null,
      };
    }
    const res = await listOtherPackingTripsAction({ tripId });
    return { trips: res.trips, error: res.error };
  }

  async function copyFromTrip(sourceTripId: string): Promise<boolean> {
    setErrorMessage(null);
    setCopyFeedback(null);

    if (mode === "demo") {
      const template = DEMO_PACKING_SOURCE_TRIPS.find(
        (t) => t.tripId === sourceTripId
      );
      if (!template) return false;
      const { itemsToAdd, skippedCount } = mergeCopiedPackingItems(
        packingItems,
        template.items
      );
      const now = new Date().toISOString();
      if (itemsToAdd.length > 0) {
        setPackingItems((prev) => [
          ...prev,
          ...itemsToAdd.map((it, idx) => ({
            id: `demo-copy-${Date.now()}-${idx}`,
            tripId,
            label: it.label,
            category: it.category,
            packed: false,
            createdAt: now,
          })),
        ]);
      }
      setCopyFeedback(formatCopyResultMessage(itemsToAdd.length, skippedCount));
      return true;
    }

    if (!packingSeeded && packingItems.length > 0) {
      const seededOk = await persistPackingSeed(packingItems);
      if (!seededOk) return false;
    }

    const res = await copyPackingFromTripAction({
      targetTripId: tripId,
      sourceTripId,
    });
    if (!res.ok) {
      setErrorMessage(res.error ?? "Não foi possível copiar os itens.");
      return false;
    }
    if (res.items.length > 0) {
      setPackingItems((prev) => {
        const updated = [...prev, ...res.items];
        if (!res.persisted) {
          saveLocal({ packingItems: updated, packingSeeded: true });
        }
        return updated;
      });
    }
    setCopyFeedback(formatCopyResultMessage(res.addedCount, res.skippedCount));
    return true;
  }

  function restoreSuggested() {
    setErrorMessage(null);
    if (mode === "demo") {
      setPackingItems(defaultItems);
      return;
    }
    void persistPackingSeed(defaultItems);
  }

  return {
    packingItems,
    copyFeedback,
    dismissCopyFeedback: () => setCopyFeedback(null),
    hydratePackingFromLocal,
    togglePacking,
    editPacking,
    deletePacking,
    addPacking,
    loadOtherTrips,
    copyFromTrip,
    restoreSuggested,
  };
}
