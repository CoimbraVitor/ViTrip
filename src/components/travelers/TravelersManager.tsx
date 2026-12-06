"use client";

import { useActionState, useState, useTransition } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { MOBILITY_LABELS, type TravelerProfile } from "@/domain/traveler";
import {
  createTravelerAction,
  deleteTravelerAction,
  updateTravelerAction,
  type TravelerActionResult,
} from "@/app/travelers/actions";

const initialState: TravelerActionResult = { ok: false, error: null };

function TravelerFormCard({
  editing,
  onClose,
}: {
  editing: TravelerProfile | null;
  onClose: () => void;
}) {
  const actionFn = editing
    ? updateTravelerAction.bind(null, editing.id)
    : createTravelerAction;
  const [state, formAction, pending] = useActionState(actionFn, initialState);

  return (
    <section className="vitrip-card rounded-2xl p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
          {editing ? `Editar persona: ${editing.name}` : "Novo perfil de viajante"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--vitrip-border)] text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)]"
          aria-label="Fechar formulário"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <form action={formAction} className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="t-name" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Nome *
            </label>
            <input
              id="t-name"
              name="name"
              required
              defaultValue={editing?.name ?? ""}
              placeholder="Ex.: Helena"
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="t-age" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Idade *
            </label>
            <input
              id="t-age"
              name="age"
              type="number"
              min={0}
              max={120}
              required
              defaultValue={editing?.age ?? ""}
              placeholder="Ex.: 58"
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="t-interests" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Profissão &amp; Interesses
            </label>
            <input
              id="t-interests"
              name="professionInterests"
              defaultValue={editing?.professionInterests ?? ""}
              placeholder="Ex.: Psicóloga; história, literatura, cafés"
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="t-mobility" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Mobilidade / Esforço Físico
            </label>
            <select
              id="t-mobility"
              name="mobilityLevel"
              defaultValue={editing?.mobilityLevel ?? "moderate"}
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
            >
              <option value="low_effort">Baixo esforço (evitar escadarias)</option>
              <option value="moderate">Moderada</option>
              <option value="high">Alta mobilidade</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="t-mobility-notes" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Observações de mobilidade
            </label>
            <input
              id="t-mobility-notes"
              name="mobilityNotes"
              defaultValue={editing?.mobilityNotes ?? ""}
              placeholder="Ex.: Evitar subidas íngremes, preferir elevadores ou Uber"
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="t-diet" className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]">
              Preferências alimentares
            </label>
            <input
              id="t-diet"
              name="dietaryPreferences"
              defaultValue={editing?.dietaryPreferences ?? ""}
              placeholder="Ex.: Peixes, frutos do mar, sem glúten, pratos leves à noite"
              className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm"
            />
          </div>
        </div>

        {state.error ? (
          <p role="alert" className="text-sm font-medium text-[var(--vitrip-danger)]">
            {state.error}
          </p>
        ) : null}
        {state.ok ? (
          <p role="status" className="text-sm font-semibold text-[var(--vitrip-accent-ink)]">
            Viajante salvo com sucesso.
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] px-4 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
          >
            Fechar
          </button>
          <button
            type="submit"
            disabled={pending}
            className="vitrip-press min-h-11 rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
          >
            {pending ? "Salvando..." : editing ? "Salvar alterações" : "Criar persona"}
          </button>
        </div>
      </form>
    </section>
  );
}

export function TravelersManager({
  travelers,
}: {
  travelers: TravelerProfile[];
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<TravelerProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function handleDelete(id: string) {
    setError(null);
    setDeletingId(id);
    startTransition(async () => {
      const res = await deleteTravelerAction(id);
      if (!res.ok) setError(res.error);
      setDeletingId(null);
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--vitrip-text)]">
          Viajantes
        </h1>
        {!showCreate && !editing ? (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="vitrip-press inline-flex min-h-11 items-center gap-2 rounded-full bg-[#0066CC] px-4 text-sm font-semibold text-white hover:bg-[#004FA3]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova Persona
          </button>
        ) : null}
      </div>

      {showCreate ? (
        <TravelerFormCard editing={null} onClose={() => setShowCreate(false)} />
      ) : null}

      {editing ? (
        <TravelerFormCard
          key={editing.id}
          editing={editing}
          onClose={() => setEditing(null)}
        />
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--vitrip-danger)]"
        >
          {error}
        </div>
      ) : null}

      {travelers.length === 0 ? (
        <div className="vitrip-card rounded-2xl border-dashed p-8 text-center">
          <p className="text-sm font-semibold text-[var(--vitrip-text)]">
            Nenhuma persona cadastrada ainda.
          </p>
          <p className="mt-1 text-sm text-[var(--vitrip-muted)]">
            Adicione perfis para receber alertas de mobilidade e sugestões sob medida.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {travelers.map((t) => (
            <article
              key={t.id}
              className="vitrip-card flex flex-col justify-between rounded-2xl p-5"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold tracking-tight text-[var(--vitrip-text)] tabular-nums">
                    {t.name}, {t.age} anos
                  </h2>
                  <span className="text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                    {MOBILITY_LABELS[t.mobilityLevel]}
                  </span>
                </div>

                <dl className="mt-3 space-y-2 text-sm">
                  {t.professionInterests ? (
                    <div>
                      <dt className="text-xs font-medium text-[var(--vitrip-muted)]">
                        Interesses
                      </dt>
                      <dd className="text-[var(--vitrip-text)]">{t.professionInterests}</dd>
                    </div>
                  ) : null}
                  {t.mobilityNotes ? (
                    <div>
                      <dt className="text-xs font-medium text-[var(--vitrip-muted)]">
                        Mobilidade
                      </dt>
                      <dd className="text-[var(--vitrip-text)]">{t.mobilityNotes}</dd>
                    </div>
                  ) : null}
                  {t.dietaryPreferences ? (
                    <div>
                      <dt className="text-xs font-medium text-[var(--vitrip-muted)]">
                        Alimentação
                      </dt>
                      <dd className="text-[var(--vitrip-text)]">{t.dietaryPreferences}</dd>
                    </div>
                  ) : null}
                </dl>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-[var(--vitrip-divider)] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreate(false);
                    setEditing(t);
                  }}
                  className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] px-3.5 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Editar
                </button>
                <button
                  type="button"
                  disabled={deletingId === t.id}
                  onClick={() => handleDelete(t.id)}
                  className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--vitrip-danger-border)] px-3.5 text-xs font-semibold text-[var(--vitrip-danger)] hover:bg-[var(--vitrip-danger-bg)] disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remover
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
