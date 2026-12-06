export type AiErrorCode =
  | "missing_key"
  | "invalid_key"
  | "quota_exceeded"
  | "timeout"
  | "network"
  | "malformed_response"
  | "service_error";

export interface AiFriendlyError {
  code: AiErrorCode;
  status: number;
  message: string;
  actionHint: string;
  needsSettings: boolean;
}

export function classifyAiError(err: unknown): AiFriendlyError {
  const name = err instanceof Error ? err.name : "";
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const lower = raw.toLowerCase();

  if (
    name === "AiKeyRequiredError" ||
    lower.includes("nenhuma chave da gemini") ||
    lower.includes("api key missing")
  ) {
    return {
      code: "missing_key",
      status: 402,
      message: "Nenhuma chave da API do Gemini está configurada para esta conta.",
      actionHint: "Cadastre sua chave gratuita do Google AI Studio em Ajustes.",
      needsSettings: true,
    };
  }

  if (
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("invalid api key") ||
    lower.includes("permission_denied") ||
    lower.includes("401") ||
    lower.includes("403")
  ) {
    return {
      code: "invalid_key",
      status: 401,
      message: "A chave da API do Gemini parece inválida ou sem permissão.",
      actionHint: "Verifique ou gere uma nova chave em Ajustes e teste a conexão.",
      needsSettings: true,
    };
  }

  if (
    lower.includes("429") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("too many requests")
  ) {
    return {
      code: "quota_exceeded",
      status: 429,
      message: "A cota gratuita da API do Gemini foi atingida temporariamente.",
      actionHint:
        "Aguarde alguns minutos ou configure outra chave gratuita em Ajustes.",
      needsSettings: true,
    };
  }

  if (
    name === "AbortError" ||
    lower.includes("timeout") ||
    lower.includes("etimedout") ||
    lower.includes("timed out")
  ) {
    return {
      code: "timeout",
      status: 504,
      message: "A IA demorou mais do que o esperado para responder.",
      actionHint: "Tente novamente em alguns segundos.",
      needsSettings: false,
    };
  }

  if (
    lower.includes("fetch failed") ||
    lower.includes("enotfound") ||
    lower.includes("econnrefused") ||
    lower.includes("network")
  ) {
    return {
      code: "network",
      status: 503,
      message: "Não foi possível conectar aos servidores da IA agora.",
      actionHint: "Verifique sua conexão e tente novamente.",
      needsSettings: false,
    };
  }

  if (
    name === "ZodError" ||
    name === "SyntaxError" ||
    lower.includes("json") ||
    lower.includes("malform") ||
    lower.includes("inesperad")
  ) {
    return {
      code: "malformed_response",
      status: 502,
      message: "A IA retornou uma resposta incompleta ou fora do formato esperado.",
      actionHint: "Clique em tentar novamente para refazer a consulta.",
      needsSettings: false,
    };
  }

  return {
    code: "service_error",
    status: 502,
    message: "O serviço de IA está temporariamente indisponível.",
    actionHint: "Tente novamente em instantes.",
    needsSettings: false,
  };
}
