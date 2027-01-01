"use client";

import { useState } from "react";
import { Copy, Loader2, Luggage, Plus, RotateCcw, X } from "lucide-react";
import {
  filterPackingItems,
  type PackingCategory,
  type PackingFilter,
  type PackingItem,
  type PackingSourceTripSummary,
} from "@/domain/essentials";
import { CopyPackingPicker } from "./CopyPackingPicker";
import { PackingItemRow } from "./PackingItemRow";

const PACKING_FILTER_OPTIONS: ReadonlyArray<{
  id: PackingFilter;
  label: string;
}> = [
  { id: "all", label: "Tudo" },
  { id: "remaining", label: "Faltam" },
  { id: "documents", label: "Documentos" },
  { id: "clothes", label: "Roupas" },
  { id: "electronics", label: "Eletrônicos" },
  { id: "other", label: "Outros" },
];

export interface PackingListSectionProps {
  packingItems: readonly PackingItem[];
  hasDefaultSuggestions: boolean;
  busyAction: boolean;
  copyFeedback: string | null;
  onDismissCopyFeedback: () => void;
  onToggleItem: (item: PackingItem) => void;
  onEditItem: (
    item: PackingItem,
    next: { label: string; category: PackingCategory }
  ) => Promise<boolean>;
  onDeleteItem: (item: PackingItem) => void;
  onAddItem: (input: {
    label: string;
    category: PackingCategory;
  }) => Promise<void>;
  onRestoreSuggested: () => void;
  onLoadOtherTrips: () => Promise<{
    trips: PackingSourceTripSummary[];
    error: string | null;
  }>;
  onCopyFromTrip: (sourceTripId: string) => Promise<boolean>;
}

export function PackingListSection({
  packingItems,
  hasDefaultSuggestions,
  busyAction,
  copyFeedback,
  onDismissCopyFeedback,
  onToggleItem,
  onEditItem,
  onDeleteItem,
  onAddItem,
  onRestoreSuggested,
  onLoadOtherTrips,
  onCopyFromTrip,
}: PackingListSectionProps) {
  const [packingFilter, setPackingFilter] = useState<PackingFilter>("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newCategory, setNewCategory] = useState<PackingCategory>("clothes");

  const [showCopyPanel, setShowCopyPanel] = useState(false);
  const [loadingSources, setLoadingSources] = useState(false);
  const [sourceTrips, setSourceTrips] = useState<PackingSourceTripSummary[]>([]);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [copyingTripId, setCopyingTripId] = useState<string | null>(null);

  const packedCount = packingItems.filter((it) => it.packed).length;
  const totalCount = packingItems.length;
  const remainingCount = totalCount - packedCount;
  const progressPct =
    totalCount > 0 ? Math.round((packedCount / totalCount) * 100) : 0;

  const filteredItems = filterPackingItems(packingItems, packingFilter);
  const showCategoryBadge =
    packingFilter === "all" || packingFilter === "remaining";

  async function handleAddSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    setNewLabel("");
    setShowAddForm(false);
    await onAddItem({ label: trimmed, category: newCategory });
  }

  async function handleToggleCopyPanel() {
    if (showCopyPanel) {
      setShowCopyPanel(false);
      return;
    }
    setShowCopyPanel(true);
    setSourceError(null);
    setLoadingSources(true);
    try {
      const res = await onLoadOtherTrips();
      setSourceTrips(res.trips);
      if (res.error) setSourceError(res.error);
    } finally {
      setLoadingSources(false);
    }
  }

  async function handleCopyTrip(sourceTripId: string) {
    setCopyingTripId(sourceTripId);
    try {
      const ok = await onCopyFromTrip(sourceTripId);
      if (ok) setShowCopyPanel(false);
    } finally {
      setCopyingTripId(null);
    }
  }

  return (
    <section
      aria-labelledby="essentials-packing-heading"
      data-testid="essentials-packing-section"
      className="vitrip-card rounded-2xl p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]">
            <Luggage className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2
              id="essentials-packing-heading"
              className="text-lg font-bold tracking-tight text-[var(--vitrip-text)]"
            >
              Lista de mala
            </h2>
            <p className="text-xs text-[var(--vitrip-muted)]">
              Ajustada ao destino, duração e clima previsto
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="packing-progress-counter"
            className="font-mono-spec rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3 py-1 text-xs font-bold text-[var(--vitrip-text)] tabular-nums"
          >
            {packedCount} / {totalCount}
          </span>
          <button
            type="button"
            data-testid="packing-copy-toggle-btn"
            aria-expanded={showCopyPanel}
            onClick={handleToggleCopyPanel}
            className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3.5 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
          >
            <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Copiar de outra viagem</span>
          </button>
          {busyAction ? (
            <Loader2
              className="h-4 w-4 animate-spin text-[var(--vitrip-muted)]"
              aria-hidden="true"
            />
          ) : null}
        </div>
      </div>

      {/* Progress Bar */}
      <div
        role="progressbar"
        aria-label="Progresso da lista de mala"
        aria-valuenow={packedCount}
        aria-valuemin={0}
        aria-valuemax={totalCount}
        className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--vitrip-surface-subtle)]"
      >
        <div
          className="h-full rounded-full bg-[var(--vitrip-accent)] transition-[width] duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {copyFeedback ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="packing-copy-feedback"
          className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--vitrip-success)]"
        >
          <span>{copyFeedback}</span>
          <button
            type="button"
            onClick={onDismissCopyFeedback}
            aria-label="Fechar mensagem"
            className="vitrip-press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {showCopyPanel ? (
        <CopyPackingPicker
          loading={loadingSources}
          error={sourceError}
          sourceTrips={sourceTrips}
          copyingTripId={copyingTripId}
          onCopyTrip={handleCopyTrip}
          onClose={() => setShowCopyPanel(false)}
        />
      ) : null}

      {/* Filter Chips */}
      <div
        role="group"
        aria-label="Filtrar itens da mala"
        className="mt-4 flex flex-wrap gap-1.5"
      >
        {PACKING_FILTER_OPTIONS.map((opt) => {
          const count =
            opt.id === "all"
              ? packingItems.length
              : opt.id === "remaining"
                ? remainingCount
                : packingItems.filter((it) => it.category === opt.id).length;
          if (opt.id === "other" && count === 0) return null;
          const active = packingFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              data-testid={`packing-filter-${opt.id}`}
              onClick={() => setPackingFilter(opt.id)}
              className={`vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold ${
                active
                  ? "bg-[var(--vitrip-accent)] text-white"
                  : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-low)]"
              }`}
            >
              {opt.id === "remaining" ? (
                <span className="tabular-nums">Faltam ({count})</span>
              ) : (
                <>
                  <span>{opt.label}</span>
                  <span
                    className={`font-mono-spec text-[11px] tabular-nums ${
                      active ? "text-white/90" : "text-[var(--vitrip-muted)]"
                    }`}
                  >
                    {count}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Checklist */}
      {filteredItems.length > 0 ? (
        <ul className="mt-4 divide-y divide-[var(--vitrip-divider)] border-t border-[var(--vitrip-divider)]">
          {filteredItems.map((item) => (
            <PackingItemRow
              key={item.id}
              item={item}
              showCategoryBadge={showCategoryBadge}
              onToggle={onToggleItem}
              onEdit={onEditItem}
              onDelete={onDeleteItem}
            />
          ))}
        </ul>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-4 py-4 text-center">
          <p className="text-xs font-medium text-[var(--vitrip-muted)]">
            {packingItems.length === 0
              ? "Sua lista de mala está vazia."
              : packingFilter === "remaining"
                ? "Tudo pronto na mala! Nenhum item pendente."
                : "Nenhum item nesta categoria."}
          </p>
          {packingItems.length === 0 && hasDefaultSuggestions ? (
            <button
              type="button"
              onClick={onRestoreSuggested}
              className="vitrip-press mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restaurar sugestões para o destino
            </button>
          ) : null}
        </div>
      )}

      {/* Add Packing Item Inline Form */}
      <div className="mt-4 border-t border-[var(--vitrip-divider)] pt-4">
        {showAddForm ? (
          <form
            onSubmit={handleAddSubmit}
            data-testid="packing-add-form"
            className="space-y-3 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] p-3.5"
          >
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_180px]">
              <div>
                <label
                  htmlFor="new-packing-label"
                  className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                >
                  Item para a mala
                </label>
                <input
                  id="new-packing-label"
                  type="text"
                  required
                  maxLength={160}
                  autoComplete="off"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Ex.: Fone com cancelamento de ruído"
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="new-packing-category"
                  className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                >
                  Categoria
                </label>
                <select
                  id="new-packing-category"
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as PackingCategory)
                  }
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                >
                  <option value="documents">Documentos</option>
                  <option value="clothes">Roupas</option>
                  <option value="electronics">Eletrônicos</option>
                  <option value="other">Outros</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setNewLabel("");
                }}
                className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                data-testid="packing-submit-btn"
                className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
              >
                Adicionar
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            data-testid="packing-add-toggle-btn"
            onClick={() => {
              if (packingFilter !== "all" && packingFilter !== "remaining") {
                setNewCategory(packingFilter);
              }
              setShowAddForm(true);
            }}
            className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-low)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Adicionar item na mala
          </button>
        )}
      </div>
    </section>
  );
}
