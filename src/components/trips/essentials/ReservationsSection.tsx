"use client";

import { useState } from "react";
import { Check, ExternalLink, Pencil, Plus, Ticket, X } from "lucide-react";
import type { TripReservation } from "@/domain/essentials";

export interface ReservationsSectionProps {
  reservations: readonly TripReservation[];
  onToggleStatus: (item: TripReservation) => void;
  onEditReservation: (
    item: TripReservation,
    next: { title: string; subtitle: string | null; url: string | null }
  ) => Promise<boolean>;
  onDeleteReservation: (item: TripReservation) => void;
  onAddReservation: (input: {
    title: string;
    subtitle: string | null;
    url: string | null;
  }) => Promise<boolean>;
}

export function ReservationsSection({
  reservations,
  onToggleStatus,
  onEditReservation,
  onDeleteReservation,
  onAddReservation,
}: ReservationsSectionProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSubtitle, setNewSubtitle] = useState("");
  const [newUrl, setNewUrl] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const reservedCount = reservations.filter(
    (r) => r.status === "reserved"
  ).length;

  function startEdit(item: TripReservation) {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditSubtitle(item.subtitle ?? "");
    setEditUrl(item.url ?? "");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditTitle("");
    setEditSubtitle("");
    setEditUrl("");
  }

  async function submitEdit(
    e: React.FormEvent<HTMLFormElement>,
    item: TripReservation
  ) {
    e.preventDefault();
    const title = editTitle.trim();
    if (!title) return;
    setSavingEdit(true);
    try {
      const ok = await onEditReservation(item, {
        title,
        subtitle: editSubtitle.trim() || null,
        url: editUrl.trim() || null,
      });
      if (ok) cancelEdit();
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleAddSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const ok = await onAddReservation({
      title,
      subtitle: newSubtitle.trim() || null,
      url: newUrl.trim() || null,
    });
    if (ok) {
      setNewTitle("");
      setNewSubtitle("");
      setNewUrl("");
      setShowAddForm(false);
    }
  }

  return (
    <section
      aria-labelledby="essentials-reservations-heading"
      data-testid="essentials-reservations-section"
      className="vitrip-card rounded-2xl p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--vitrip-secondary-soft)] text-[var(--vitrip-secondary)]">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2
              id="essentials-reservations-heading"
              className="text-lg font-bold tracking-tight text-[var(--vitrip-text)]"
            >
              Reservar antes
            </h2>
            <p className="text-xs text-[var(--vitrip-muted)]">
              Ingressos concorridos e restaurantes que valem reserva prévia
            </p>
          </div>
        </div>

        {reservations.length > 0 ? (
          <span className="font-mono-spec rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-3 py-1 text-xs font-semibold text-[var(--vitrip-text)] tabular-nums">
            {reservedCount} / {reservations.length} reservado
            {reservations.length === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>

      {reservations.length > 0 ? (
        <ul className="mt-4 divide-y divide-[var(--vitrip-divider)] border-t border-[var(--vitrip-divider)]">
          {reservations.map((item) => {
            const isReserved = item.status === "reserved";
            if (editingId === item.id) {
              return (
                <li key={item.id} className="py-2.5">
                  <form
                    onSubmit={(e) => submitEdit(e, item)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") cancelEdit();
                    }}
                    data-testid={`reservation-edit-form-${item.id}`}
                    className="space-y-2.5 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] p-3"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        maxLength={160}
                        aria-label="Nome da reserva"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Ingresso ou restaurante"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                      />
                      <input
                        type="text"
                        maxLength={200}
                        aria-label="Observação da reserva"
                        value={editSubtitle}
                        onChange={(e) => setEditSubtitle(e.target.value)}
                        placeholder="Observação (opcional)"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                      />
                      <input
                        type="url"
                        maxLength={500}
                        aria-label="Link oficial da reserva"
                        value={editUrl}
                        onChange={(e) => setEditUrl(e.target.value)}
                        placeholder="https://... (opcional)"
                        className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm sm:col-span-2"
                      />
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3.5 text-xs font-semibold text-[var(--vitrip-text)]"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={savingEdit}
                        data-testid={`reservation-edit-save-${item.id}`}
                        className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
                      >
                        {savingEdit ? "Salvando..." : "Salvar"}
                      </button>
                    </div>
                  </form>
                </li>
              );
            }

            return (
              <li
                key={item.id}
                data-testid={`reservation-item-${item.id}`}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className={`text-sm font-semibold ${
                        isReserved
                          ? "text-[var(--vitrip-muted)] line-through"
                          : "text-[var(--vitrip-text)]"
                      }`}
                    >
                      {item.title}
                    </p>
                    {item.url ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Abrir link de ${item.title} em nova aba`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--vitrip-secondary)] hover:underline"
                      >
                        <span>Ver local</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                  {item.subtitle ? (
                    <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                      {item.subtitle}
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onToggleStatus(item)}
                    data-testid={`reservation-toggle-${item.id}`}
                    aria-pressed={isReserved}
                    className={`vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold ${
                      isReserved
                        ? "border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] text-[var(--vitrip-success)]"
                        : "border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] text-[var(--vitrip-warning)]"
                    }`}
                  >
                    {isReserved ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : null}
                    {isReserved ? "Reservado" : "Pendente"}
                  </button>

                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    aria-label={`Editar reserva ${item.title}`}
                    data-testid={`reservation-edit-${item.id}`}
                    className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-low)] hover:text-[var(--vitrip-text)]"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteReservation(item)}
                    aria-label={`Remover reserva ${item.title}`}
                    data-testid={`reservation-delete-${item.id}`}
                    className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-danger-bg)] hover:text-[var(--vitrip-danger)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] px-4 py-3.5 text-xs text-[var(--vitrip-muted)]">
          Nenhuma reserva listada ainda. Quando o roteiro estiver montado ou
          você adicionar ingressos e mesas abaixo, eles aparecem aqui.
        </p>
      )}

      {/* Add Reservation Inline Form */}
      <div className="mt-4 border-t border-[var(--vitrip-divider)] pt-4">
        {showAddForm ? (
          <form
            onSubmit={handleAddSubmit}
            data-testid="reservation-add-form"
            className="space-y-3 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] p-3.5"
          >
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="new-res-title"
                  className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                >
                  Ingresso ou restaurante
                </label>
                <input
                  id="new-res-title"
                  type="text"
                  required
                  maxLength={160}
                  autoComplete="off"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ex.: Museu do Louvre ou jantar especial"
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="new-res-subtitle"
                  className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                >
                  Observação (opcional)
                </label>
                <input
                  id="new-res-subtitle"
                  type="text"
                  maxLength={200}
                  autoComplete="off"
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  placeholder="Ex.: Dia 2, horário das 10h"
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="new-res-url"
                  className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
                >
                  Link oficial (opcional)
                </label>
                <input
                  id="new-res-url"
                  type="url"
                  maxLength={500}
                  autoComplete="off"
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="https://..."
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
                />
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setNewTitle("");
                  setNewSubtitle("");
                  setNewUrl("");
                }}
                className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                data-testid="reservation-submit-btn"
                className="vitrip-press min-h-11 rounded-xl bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
              >
                Adicionar
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            data-testid="reservation-add-toggle-btn"
            onClick={() => setShowAddForm(true)}
            className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-low)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Adicionar reserva
          </button>
        )}
      </div>
    </section>
  );
}
