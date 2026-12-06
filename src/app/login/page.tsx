import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <main
      id="main-content"
      className="flex min-h-screen flex-col items-center justify-center bg-[var(--vitrip-bg)] px-4 py-10"
    >
      <LoginForm />
      <p className="mt-6 max-w-md text-center text-xs text-[var(--vitrip-muted)]">
        Feito para consulta rápida na rua, inclusive sem conexão.
      </p>
    </main>
  );
}
