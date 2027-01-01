"use client";

import { useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import {
  PACKING_CATEGORY_LABELS,
  type PackingCategory,
  type PackingItem,
} from "@/domain/essentials";

export interface PackingItemRowProps {
  item: PackingItem;
  showCategoryBadge: boolean;
  onToggle: (item: PackingItem) => void;
  onEdit: (
    item: PackingItem,
    next: { label: string; category: PackingCategory }
  ) => Promise<boolean>;
  onDelete: (item: PackingItem) => void;
}

export function PackingItemRow({
  item,
  showCategoryBadge,
  onToggle,
  onEdit,
  onDelete,
}: PackingItemRowProps) {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(item.label);
  const [category, setCategory] = useState<PackingCategory>(item.category);
  const [saving, setSaving] = useState(false);

  function startEdit() {
    setLabel(item.label);
    setCategory(item.category);
    setEditing(true);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = label.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      const ok = await onEdit(item, { label: trimmed, category });
      if (ok) setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <li className="py-2.5">
        <form
          onSubmit={handleSubmit}
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditing(false);
          }}
          data-testid={`packing-edit-form-${item.id}`}
          className="space-y-2.5 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] p-3"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_170px]">
            <input
              type="text"
              required
              maxLength={160}
              aria-label="Nome do item"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
            />
            <select
              aria-label="Categoria do item"
              value={category}
              onChange={(e) => setCategory(e.target.value as PackingCategory)}
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
            >
              <option value="documents">Documentos</option>
              <option value="clothes">Roupas</option>
              <option value="electronics">Eletrônicos</option>
              <option value="other">Outros</option>
            </select>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-text)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              data-testid={`packing-edit-save-${item.id}`}
              className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
            >
              {saving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li
      data-testid={`packing-item-${item.id}`}
      className="flex items-center justify-between gap-1.5 py-1.5"
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={item.packed}
        onClick={() => onToggle(item)}
        className="vitrip-press flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-1.5 text-left hover:bg-[var(--vitrip-surface-low)]"
      >
        <span
          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
            item.packed
              ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent)] text-white"
              : "border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)]"
          }`}
        >
          {item.packed ? (
            <Check className="h-3.5 w-3.5 stroke-[2.75]" aria-hidden="true" />
          ) : null}
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={`block text-sm leading-snug ${
              item.packed
                ? "text-[var(--vitrip-muted)] line-through"
                : "font-medium text-[var(--vitrip-text)]"
            }`}
          >
            {item.label}
          </span>
          {showCategoryBadge ? (
            <span className="block text-[11px] text-[var(--vitrip-muted)]">
              {PACKING_CATEGORY_LABELS[item.category]}
            </span>
          ) : null}
        </span>
      </button>

      <div className="flex shrink-0 items-center">
        <button
          type="button"
          onClick={startEdit}
          aria-label={`Editar ${item.label}`}
          data-testid={`packing-edit-${item.id}`}
          className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-low)] hover:text-[var(--vitrip-text)]"
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(item)}
          aria-label={`Remover ${item.label} da lista de mala`}
          data-testid={`packing-delete-${item.id}`}
          className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-danger-bg)] hover:text-[var(--vitrip-danger)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}
