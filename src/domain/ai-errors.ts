export type AiErrorCode =
  | "missing_key"
  | "server_env_missing"
  | "byok_decrypt_error"
  | "invalid_key"
  | "model_not_found"
  | "quota_exceeded"
  | "invalid_request"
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

function extractNumericStatus(err: unknown): number | null {
  if (!err || typeof err !== "object") return null;
  const candidate = err as { status?: unknown; statusCode?: unknown };
  if (typeof candidate.status === "number") return candidate.status;
  if (typeof candidate.statusCode === "number") return candidate.statusCode;
  return null;
}

function extractExplicitCode(err: unknown): string {
  if (!err || typeof err !== "object") return "";
  const candidate = err as { code?: unknown };
  return typeof candidate.code === "string" ? candidate.code : "";
}

export function classifyAiError(err: unknown): AiFriendlyError {
  const name = err instanceof Error ? err.name : "";
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const lower = raw.toLowerCase();
  const numericStatus = extractNumericStatus(err);
  const explicitCode = extractExplicitCode(err);

  if (
    name === "AiServerEnvMissingError" ||
    explicitCode === "server_env_missing" ||
    lower.includes("gemini_api_key não está configurada")
  ) {
    return {
      code: "server_env_missing",
      status: 503,
      message:
        "Sua conta proprietária (OWNER_EMAIL) foi reconhecida, mas a variável GEMINI_API_KEY não está configurada no servidor.",
      actionHint:
        "Configure GEMINI_API_KEY nas variáveis de ambiente de produção ou salve sua chave pessoal em Ajustes.",
      needsSettings: true,
    };
  }

  if (
    name === "AiByokDecryptError" ||
    explicitCode === "byok_decrypt_error" ||
    lower.includes("app_encryption_key") ||
    lower.includes("unable to authenticate data") ||
    lower.includes("formato de segredo criptografado")
  ) {
    return {
      code: "byok_decrypt_error",
      status: 500,
      message:
        "Não foi possível descriptografar sua chave salva (APP_ENCRYPTION_KEY ausente ou alterada no servidor).",
      actionHint:
        "Salve novamente sua chave do Google AI Studio em Ajustes ou confira APP_ENCRYPTION_KEY no servidor.",
      needsSettings: true,
    };
  }

  if (
    name === "AiKeyRequiredError" ||
    explicitCode === "missing_key" ||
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
    lower.includes("api key expired") ||
    lower.includes("permission_denied") ||
    lower.includes("unauthenticated") ||
    numericStatus === 401 ||
    numericStatus === 403 ||
    lower.includes(" 401") ||
    lower.includes(" 403") ||
    lower.startsWith("401") ||
    lower.startsWith("403")
  ) {
    return {
      code: "invalid_key",
      status: 401,
      message:
        "A chave da API do Gemini foi rejeitada pelo Google (inválida, expirada ou sem permissão).",
      actionHint:
        "Verifique GEMINI_API_KEY no servidor ou gere uma nova chave em Ajustes e teste a conexão.",
      needsSettings: true,
    };
  }

  if (
    numericStatus === 429 ||
    lower.includes("429") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("too many requests")
  ) {
    return {
      code: "quota_exceeded",
      status: 429,
      message:
        "A cota gratuita da API do Gemini foi atingida temporariamente (429).",
      actionHint:
        "Aguarde alguns minutos ou configure outra chave gratuita em Ajustes.",
      needsSettings: true,
    };
  }

  if (
    name === "AiModelNotFoundError" ||
    explicitCode === "model_not_found" ||
    numericStatus === 404 ||
    lower.includes("not_found") ||
    lower.includes("is not found for api version") ||
    lower.includes("not supported for generatecontent") ||
    lower.includes("model not found")
  ) {
    return {
      code: "model_not_found",
      status: 400,
      message:
        "O modelo configurado em GEMINI_MODEL é inválido ou não está disponível na API do Gemini.",
      actionHint:
        "Defina GEMINI_MODEL=gemini-3.5-flash-lite (ou remova a variável para usar o padrão) nas configurações do servidor.",
      needsSettings: false,
    };
  }

  if (
    name === "AbortError" ||
    name === "TimeoutError" ||
    numericStatus === 504 ||
    lower.includes("timeout") ||
    lower.includes("etimedout") ||
    lower.includes("timed out") ||
    lower.includes("deadline_exceeded") ||
    lower.includes("aborted")
  ) {
    return {
      code: "timeout",
      status: 504,
      message:
        "A API do Gemini demorou mais do que o esperado para responder (timeout).",
      actionHint: "Tente novamente em alguns segundos.",
      needsSettings: false,
    };
  }

  if (
    lower.includes("fetch failed") ||
    lower.includes("enotfound") ||
    lower.includes("econnrefused") ||
    lower.includes("econnreset") ||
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
    lower.includes("json estruturado") ||
    lower.includes("malform") ||
    lower.includes("resposta vazia") ||
    lower.includes("unexpected token")
  ) {
    return {
      code: "malformed_response",
      status: 502,
      message:
        "A IA retornou uma resposta incompleta ou fora do formato esperado.",
      actionHint: "Clique em tentar novamente para refazer a consulta.",
      needsSettings: false,
    };
  }

  if (
    numericStatus === 400 ||
    lower.includes("invalid_argument") ||
    lower.includes("bad request")
  ) {
    return {
      code: "invalid_request",
      status: 400,
      message:
        "A requisição enviada à API do Gemini foi recusada por formato ou parâmetro inválido.",
      actionHint: "Confira os dados ou o PDF enviado e tente novamente.",
      needsSettings: false,
    };
  }

  if (
    numericStatus === 503 ||
    lower.includes("unavailable") ||
    lower.includes("overloaded") ||
    lower.includes("high demand")
  ) {
    return {
      code: "service_error",
      status: 503,
      message:
        "Os servidores do Google Gemini estão temporariamente sobrecarregados (503).",
      actionHint: "Aguarde alguns segundos e clique em tentar novamente.",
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
