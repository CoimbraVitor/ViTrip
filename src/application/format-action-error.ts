import { ZodError } from "zod";

export function formatActionError(err: unknown): string {
  if (err instanceof ZodError) {
    return err.issues[0]?.message ?? "Dados inválidos.";
  }
  if (err instanceof Error) {
    return err.message;
  }
  return "Ocorreu um erro inesperado.";
}
