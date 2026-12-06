"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Plus, Upload, X } from "lucide-react";
import { DOCUMENT_TYPE_LABELS, type DocumentType } from "@/domain/ai";
import { createTripWithIdAction } from "@/app/trips/actions";

export function NewTripForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [docType, setDocType] = useState<DocumentType>("itinerary_pdf");
  const [files, setFiles] = useState<File[]>([]);
  const [fileWarning, setFileWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [progressLabel, setProgressLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const submitLockRef = useRef(false);
  const [, startTransition] = useTransition();

  const dateInvalid = Boolean(startDate && endDate && endDate < startDate);

  function addCandidateFiles(list: FileList | File[]) {
    setFileWarning(null);
    const arr = Array.from(list);
    const valid: File[] = [];
    const rejected: string[] = [];
    for (const f of arr) {
      const isPdf =
        f.name.toLowerCase().endsWith(".pdf") || f.type === "application/pdf";
      const withinLimit = f.size <= 10 * 1024 * 1024;
      if (!isPdf) {
        rejected.push(`${f.name} (envie apenas PDF)`);
      } else if (!withinLimit) {
        rejected.push(`${f.name} (máx. 10 MB)`);
      } else {
        valid.push(f);
      }
    }
    if (valid.length > 0) {
      setFiles((prev) => [...prev, ...valid]);
    }
    if (rejected.length > 0) {
      setFileWarning(`Arquivo(s) ignorado(s): ${rejected.join(", ")}.`);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files) {
      addCandidateFiles(e.target.files);
    }
    e.target.value = "";
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitLockRef.current) return;
    if (dateInvalid) {
      setError("A data de término precisa ser igual ou posterior à data de início.");
      return;
    }
    submitLockRef.current = true;
    setError(null);
    setSubmitting(true);
    setProgressLabel("Criando viagem…");

    const formData = new FormData(e.currentTarget);

    try {
      const created = await createTripWithIdAction(formData);
      if (!created.ok || !created.tripId) {
        setError(created.error ?? "Não foi possível criar a viagem.");
        setSubmitting(false);
        setProgressLabel(null);
        submitLockRef.current = false;
        return;
      }

      let failedUploads = 0;
      if (files.length > 0) {
        for (let i = 0; i < files.length; i++) {
          setProgressLabel(`Enviando PDF ${i + 1} de ${files.length}…`);
          const body = new FormData();
          body.append("file", files[i]);
          body.append("docType", docType);
          try {
            const res = await fetch(`/api/trips/${created.tripId}/documents`, {
              method: "POST",
              body,
            });
            if (!res.ok) failedUploads += 1;
          } catch {
            failedUploads += 1;
          }
        }
      }

      const targetTab = files.length > 0 ? "?tab=ai" : "";
      const warningParam =
        failedUploads > 0
          ? `${targetTab ? "&" : "?"}uploadWarning=${failedUploads}`
          : "";

      setProgressLabel("Abrindo viagem…");
      startTransition(() => {
        router.push(`/trips/${created.tripId}${targetTab}${warningParam}`);
        router.refresh();
      });
    } catch {
      setError("Falha de rede ao criar viagem. Verifique sua conexão e tente novamente.");
      setSubmitting(false);
      setProgressLabel(null);
      submitLockRef.current = false;
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="vitrip-press inline-flex min-h-11 items-center gap-2 rounded-full bg-[#0066CC] px-4 text-sm font-semibold text-white hover:bg-[#004FA3]"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Nova Viagem
      </button>
    );
  }

  return (
    <section
      aria-labelledby="new-trip-heading"
      className="vitrip-card w-full rounded-2xl p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="new-trip-heading"
          className="text-lg font-semibold tracking-tight text-[var(--vitrip-text)]"
        >
          Nova viagem
        </h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="vitrip-press inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[var(--vitrip-border)] text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)]"
          aria-label="Fechar formulário"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="title"
              className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              Título da viagem *
            </label>
            <input
              id="title"
              name="title"
              required
              placeholder="Ex.: Férias Europa 2026"
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="destination"
              className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              Destino *
            </label>
            <input
              id="destination"
              name="destination"
              required
              placeholder="Ex.: Lisboa & Sintra"
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="country"
              className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              País
            </label>
            <input
              id="country"
              name="country"
              placeholder="Ex.: Portugal"
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="status"
              className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              Status
            </label>
            <select
              id="status"
              name="status"
              defaultValue="planning"
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
            >
              <option value="planning">Planejando</option>
              <option value="confirmed">Confirmada</option>
              <option value="completed">Concluída</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="startDate"
              className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              Data de início *
            </label>
            <input
              id="startDate"
              name="startDate"
              type="date"
              required
              value={startDate}
              onChange={(e) => {
                const nextStart = e.target.value;
                setStartDate(nextStart);
                if (endDate && nextStart && endDate < nextStart) {
                  setEndDate(nextStart);
                }
              }}
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm tabular-nums"
            />
          </div>

          <div>
            <label
              htmlFor="endDate"
              className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
            >
              Data de término *
            </label>
            <input
              id="endDate"
              name="endDate"
              type="date"
              required
              min={startDate || undefined}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-invalid={dateInvalid}
              className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm tabular-nums"
            />
            {dateInvalid ? (
              <p role="alert" className="mt-1 text-xs font-medium text-[var(--vitrip-danger)]">
                A data de término deve ser igual ou posterior à data de início.
              </p>
            ) : null}
          </div>
        </div>

        {/* Optional PDF Dropzone directly inside New Trip flow */}
        <div className="rounded-xl border border-dashed border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface-tint)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[var(--vitrip-text)]">
                Anexar PDFs agora (opcional)
              </p>
              <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                Passagens, vouchers de hotel, seguro ou roteiro da agência.
              </p>
            </div>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value as DocumentType)}
              aria-label="Tipo dos PDFs anexados"
              className="vitrip-input min-h-11 rounded-xl px-3 text-xs"
            >
              {(Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {DOCUMENT_TYPE_LABELS[key]}
                  </option>
                )
              )}
            </select>
          </div>

          <label className="vitrip-press mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-4 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Escolher arquivo(s) PDF</span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              multiple
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          {fileWarning ? (
            <p
              role="alert"
              className="mt-2.5 text-xs font-medium text-[var(--vitrip-warning)]"
            >
              {fileWarning}
            </p>
          ) : null}

          {files.length > 0 ? (
            <ul className="mt-3 space-y-1.5">
              {files.map((file, idx) => (
                <li
                  key={`${file.name}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] py-1 pr-1 pl-3 text-xs"
                >
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-[var(--vitrip-text)]">
                    <FileText
                      className="h-3.5 w-3.5 shrink-0 text-[var(--vitrip-accent-ink)]"
                      aria-hidden="true"
                    />
                    <span className="truncate">{file.name}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    aria-label={`Remover ${file.name}`}
                    className="vitrip-press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-danger-bg)] hover:text-[var(--vitrip-danger)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="notes"
            className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
          >
            Observações (opcional)
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={2}
            placeholder="Lembretes rápidos desta viagem"
            className="vitrip-input w-full rounded-xl p-3 text-sm"
          />
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--vitrip-danger)]"
          >
            {error}
          </div>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => setOpen(false)}
            className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] px-4 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting || dateInvalid}
            aria-busy={submitting}
            className="vitrip-press min-h-11 rounded-xl bg-[#0066CC] px-5 text-sm font-semibold text-white hover:bg-[#004FA3] disabled:opacity-60"
          >
            {progressLabel ??
              (files.length > 0
                ? `Criar e enviar ${files.length} PDF(s)`
                : "Criar viagem")}
          </button>
        </div>
      </form>
    </section>
  );
}
