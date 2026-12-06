import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8F9FA] px-4 py-10">
      <LoginForm />
      <p className="mt-6 max-w-md text-center text-xs text-[#475569]">
        Dados protegidos por isolamento multi-tenant (RLS). Projetado para uso sob luz solar e consulta rápida em viagem.
      </p>
    </main>
  );
}
