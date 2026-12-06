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
    <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#0F172A]">
          {editing ? `Editar persona: ${editing.name}` : "Novo perfil de viajante"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#475569]"
          aria-label="Fechar formulário"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <form action={formAction} className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="t-name" className="mb-1 block text-xs font-bold text-[#0F172A]">
              Nome *
            </label>
            <input
              id="t-name"
              name="name"
              required
              defaultValue={editing?.name ?? ""}
              placeholder="Ex.: Helena"
              className="min-h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="t-age" className="mb-1 block text-xs font-bold text-[#0F172A]">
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
              className="min-h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="t-interests" className="mb-1 block text-xs font-bold text-[#0F172A]">
              Profissão &amp; Interesses
            </label>
            <input
              id="t-interests"
              name="professionInterests"
              defaultValue={editing?.professionInterests ?? ""}
              placeholder="Ex.: Psicóloga; história, literatura, cafés"
              className="min-h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="t-mobility" className="mb-1 block text-xs font-bold text-[#0F172A]">
              Mobilidade / Esforço Físico
            </label>
            <select
              id="t-mobility"
              name="mobilityLevel"
              defaultValue={editing?.mobilityLevel ?? "moderate"}
              className="min-h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-sm"
            >
              <option value="low_effort">Baixo esforço (evitar escadarias)</option>
              <option value="moderate">Moderada</option>
              <option value="high">Alta mobilidade</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="t-mobility-notes" className="mb-1 block text-xs font-bold text-[#0F172A]">
              Observações de mobilidade
            </label>
            <input
              id="t-mobility-notes"
              name="mobilityNotes"
              defaultValue={editing?.mobilityNotes ?? ""}
              placeholder="Ex.: Evitar subidas íngremes, preferir elevadores ou Uber"
              className="min-h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="t-diet" className="mb-1 block text-xs font-bold text-[#0F172A]">
              Preferências alimentares
            </label>
            <input
              id="t-diet"
              name="dietaryPreferences"
              defaultValue={editing?.dietaryPreferences ?? ""}
              placeholder="Ex.: Peixes, frutos do mar, sem glúten, pratos leves à noite"
              className="min-h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
          </div>
        </div>

        {state.error ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            {state.error}
          </p>
        ) : null}
        {state.ok ? (
          <p role="status" className="text-sm font-semibold text-emerald-800">
            Viajante salvo com sucesso.
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl border border-[#CBD5E1] px-4 text-sm font-semibold text-[#0F172A]"
          >
            Fechar
          </button>
          <button
            type="submit"
            disabled={pending}
            className="min-h-11 rounded-xl bg-[#0F4C5C] px-5 text-sm font-bold text-white hover:bg-[#0A3642] disabled:opacity-60"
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
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
            Perfis de Viajantes (Personas)
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Cadastre viajantes reutilizáveis com interesses, mobilidade e preferências alimentares para vincular em qualquer viagem.
          </p>
        </div>
        {!showCreate && !editing ? (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#C2510E] px-4 text-sm font-bold text-white transition hover:bg-[#A3420A]"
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
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
        >
          {error}
        </div>
      ) : null}

      {travelers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-8 text-center">
          <p className="text-sm font-semibold text-[#0F172A]">
            Nenhuma persona cadastrada ainda.
          </p>
          <p className="mt-1 text-sm text-[#475569]">
            Crie perfis como idade, profissão/interesses e nível de esforço físico para receber alertas sob medida.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {travelers.map((t) => (
            <article
              key={t.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-[#0F172A]">
                    {t.name}, {t.age} anos
                  </h2>
                  <span className="rounded-full bg-[#0F4C5C]/10 px-3 py-1 text-xs font-bold text-[#0F4C5C]">
                    {MOBILITY_LABELS[t.mobilityLevel]}
                  </span>
                </div>

                <dl className="mt-3 space-y-2 text-sm">
                  {t.professionInterests ? (
                    <div>
                      <dt className="text-xs font-bold text-[#475569]">
                        Profissão &amp; Interesses
                      </dt>
                      <dd className="text-[#0F172A]">{t.professionInterests}</dd>
                    </div>
                  ) : null}
                  {t.mobilityNotes ? (
                    <div>
                      <dt className="text-xs font-bold text-[#475569]">
                        Mobilidade
                      </dt>
                      <dd className="text-[#0F172A]">{t.mobilityNotes}</dd>
                    </div>
                  ) : null}
                  {t.dietaryPreferences ? (
                    <div>
                      <dt className="text-xs font-bold text-[#475569]">
                        Alimentação
                      </dt>
                      <dd className="text-[#0F172A]">{t.dietaryPreferences}</dd>
                    </div>
                  ) : null}
                </dl>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreate(false);
                    setEditing(t);
                  }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#CBD5E1] px-3.5 text-xs font-bold text-[#0F172A] hover:bg-[#F8F9FA]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Editar
                </button>
                <button
                  type="button"
                  disabled={deletingId === t.id}
                  onClick={() => handleDelete(t.id)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-red-200 px-3.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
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
