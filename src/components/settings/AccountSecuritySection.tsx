"use client";

import { useActionState, useState, type FormEvent } from "react";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  KeyRound,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  updatePasswordAction,
  type SettingsActionState,
} from "@/app/settings/actions";

const initialPasswordState: SettingsActionState = {
  ok: false,
  error: null,
  message: null,
};

const REQUIRED_DELETE_WORD = "EXCLUIR";

export function AccountSecuritySection() {
  const [pwdState, pwdFormAction, pwdPending] = useActionState(
    updatePasswordAction,
    initialPasswordState
  );
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const passwordTooShort = newPassword.length > 0 && newPassword.length < 6;
  const passwordMismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword;
  const passwordReady =
    newPassword.length >= 6 && newPassword === confirmPassword;

  const isDeleteConfirmed = deleteConfirmation === REQUIRED_DELETE_WORD;

  async function handleDeleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isDeleteConfirmed || isDeleting) return;

    setIsDeleting(true);
    setDeleteError(null);

    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: deleteConfirmation }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        deleted?: boolean;
        error?: string;
      };

      if (response.ok && payload.deleted) {
        window.location.assign("/");
        return;
      }

      setDeleteError(
        payload.error ||
          "Não foi possível excluir sua conta agora. Tente novamente em instantes."
      );
      setIsDeleting(false);
    } catch {
      setDeleteError(
        "Falha de conexão ao excluir sua conta. Verifique a internet e tente novamente."
      );
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <KeyRound
            className="h-4 w-4 shrink-0 text-[var(--vitrip-accent-ink)]"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]">
            Alterar senha da conta
          </h2>
        </div>
        <p className="mt-1 text-xs text-[var(--vitrip-muted)]">
          Escolha uma senha com pelo menos 6 caracteres.
        </p>

        <form action={pwdFormAction} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-new-password"
                className="mb-1.5 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Nova senha
              </label>
              <div className="relative">
                <input
                  id="settings-new-password"
                  name="password"
                  type={showNewPassword ? "text" : "password"}
                  spellCheck={false}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  aria-invalid={passwordTooShort}
                  placeholder="Mínimo 6 caracteres"
                  className="vitrip-input min-h-11 w-full rounded-xl py-2 pr-12 pl-3.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  aria-label={
                    showNewPassword
                      ? "Ocultar nova senha"
                      : "Mostrar nova senha"
                  }
                  aria-pressed={showNewPassword}
                  className="vitrip-press absolute top-1/2 right-1 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {passwordTooShort ? (
                <p
                  role="alert"
                  className="mt-1 text-xs font-medium text-[var(--vitrip-danger)]"
                >
                  Faltam {6 - newPassword.length} caractere(s).
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="settings-confirm-password"
                className="mb-1.5 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Confirmar nova senha
              </label>
              <input
                id="settings-confirm-password"
                name="confirmPassword"
                type={showNewPassword ? "text" : "password"}
                spellCheck={false}
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                aria-invalid={passwordMismatch}
                placeholder="Repita a nova senha"
                className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
              />
              {passwordMismatch ? (
                <p
                  role="alert"
                  className="mt-1 text-xs font-medium text-[var(--vitrip-danger)]"
                >
                  As senhas não coincidem.
                </p>
              ) : null}
            </div>
          </div>

          {pwdState.error ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--vitrip-danger)]"
            >
              {pwdState.error}
            </div>
          ) : null}
          {pwdState.message ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-[var(--vitrip-success-border)] bg-[var(--vitrip-success-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--vitrip-success)]"
            >
              {pwdState.message}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={pwdPending || !passwordReady}
            aria-busy={pwdPending}
            className="vitrip-press inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
          >
            {pwdPending ? "Atualizando..." : "Atualizar senha"}
          </button>
        </form>
      </section>

      <section
        aria-label="Conta e privacidade (LGPD)"
        className="overflow-hidden rounded-2xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)]"
      >
        <button
          type="button"
          aria-expanded={isDeleteOpen}
          aria-controls="lgpd-delete-panel"
          onClick={() => {
            setIsDeleteOpen((open) => !open);
            setDeleteError(null);
          }}
          data-testid="lgpd-delete-toggle"
          className="vitrip-press flex min-h-14 w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-[var(--vitrip-surface-low)]/60 sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <ShieldAlert
              className="h-4 w-4 shrink-0 text-[var(--vitrip-muted)]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--vitrip-text)]">
                Conta e privacidade (LGPD) · Excluir conta
              </h2>
              <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                Remova permanentemente sua conta e todos os dados salvos.
              </p>
            </div>
          </div>

          {isDeleteOpen ? (
            <ChevronUp
              className="h-5 w-5 shrink-0 text-[var(--vitrip-muted)]"
              aria-hidden="true"
            />
          ) : (
            <ChevronDown
              className="h-5 w-5 shrink-0 text-[var(--vitrip-muted)]"
              aria-hidden="true"
            />
          )}
        </button>

        {isDeleteOpen ? (
          <div
            id="lgpd-delete-panel"
            className="border-t border-[var(--vitrip-divider)] px-4 pt-4 pb-5 sm:px-6"
          >
            <form
              onSubmit={handleDeleteAccount}
              className="space-y-3.5 rounded-2xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-danger-bg)] p-4 sm:p-5"
            >
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-[var(--vitrip-danger)]">
                  Excluir minha conta e todos os dados
                </h3>
                <p className="text-xs leading-relaxed text-[var(--vitrip-text)] sm:text-sm">
                  Remove permanentemente suas viagens, roteiros, passaporte,
                  lista de mala, chaves de IA salvas e todos os documentos
                  enviados. Esta ação não pode ser desfeita.
                </p>
              </div>

              <div>
                <label
                  htmlFor="lgpd-delete-confirmation"
                  className="mb-1.5 block text-xs font-bold text-[var(--vitrip-danger)]"
                >
                  Digite {REQUIRED_DELETE_WORD} para confirmar
                </label>
                <input
                  id="lgpd-delete-confirmation"
                  name="confirmation"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  value={deleteConfirmation}
                  onChange={(e) => {
                    setDeleteConfirmation(e.target.value);
                    if (deleteError) setDeleteError(null);
                  }}
                  disabled={isDeleting}
                  placeholder={REQUIRED_DELETE_WORD}
                  data-testid="lgpd-delete-input"
                  className="vitrip-input font-mono-spec min-h-11 w-full rounded-xl px-3.5 text-sm"
                />
              </div>

              {deleteError ? (
                <div
                  role="alert"
                  data-testid="lgpd-delete-error"
                  className="rounded-xl border border-[var(--vitrip-danger-border)] bg-[var(--vitrip-surface)] px-3.5 py-2.5 text-xs font-medium text-[var(--vitrip-danger)] sm:text-sm"
                >
                  {deleteError}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={!isDeleteConfirmed || isDeleting}
                aria-busy={isDeleting}
                data-testid="lgpd-delete-submit"
                className="vitrip-press inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--vitrip-danger-solid)] px-5 text-sm font-bold text-white hover:bg-[var(--vitrip-danger-solid-hover)] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
              >
                <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                {isDeleting
                  ? "Excluindo conta..."
                  : "Excluir conta permanentemente"}
              </button>
            </form>
          </div>
        ) : null}
      </section>
    </div>
  );
}
