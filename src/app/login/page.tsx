import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F5F5F7] px-4 py-10">
      <LoginForm />
      <p className="mt-6 max-w-md text-center text-xs text-[#515154]">
        Feito para consulta rápida na rua, inclusive sem conexão.
      </p>
    </main>
  );
}
