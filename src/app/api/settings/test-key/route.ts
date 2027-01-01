import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AI_PROVIDER_CATALOG,
  type AiProviderId,
} from "@/domain/ai";
import { classifyAiError } from "@/domain/ai-errors";
import { OPENAI_COMPATIBLE_BASE_URLS } from "@/infrastructure/ai/openai-compatible-ai-adapter";
import {
  cleanEnvValue,
  getUserAiKeyStatus,
  isMockAiEnabled,
  isOwnerAccountEmail,
  resolveAiKeyDecision,
  resolveGeminiModel,
  resolveStoredProviderKey,
} from "@/infrastructure/ai/resolve-ai-config";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";

export const maxDuration = 30;

const testKeyBodySchema = z.object({
  provider: z
    .enum(["gemini", "openai", "anthropic", "groq", "openrouter"])
    .optional(),
  apiKey: z.string().trim().max(300).optional(),
  model: z.string().trim().max(120).optional(),
});

async function runProviderHealthCheck(params: {
  provider: AiProviderId;
  apiKey: string;
  model: string;
  signal: AbortSignal;
}): Promise<
  | { ok: true }
  | { ok: false; status: number; detail: string; modelNotFound?: boolean }
> {
  const { provider, apiKey, model, signal } = params;

  if (provider === "gemini") {
    const countUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:countTokens`;
    const res = await fetch(countUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({ contents: [{ parts: [{ text: "ok" }] }] }),
      signal,
    });
    if (res.ok) return { ok: true };
    const payload = (await res.json().catch(() => ({}))) as {
      error?: { message?: string; status?: string };
    };
    return {
      ok: false,
      status: res.status,
      detail:
        payload.error?.message || payload.error?.status || `HTTP ${res.status}`,
      modelNotFound: res.status === 404,
    };
  }

  if (provider === "anthropic") {
    const res = await fetch(
      "https://api.anthropic.com/v1/messages/count_tokens",
      {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: "ok" }],
        }),
        signal,
      }
    );
    if (res.ok) return { ok: true };
    const payload = (await res.json().catch(() => ({}))) as {
      error?: { message?: string; type?: string };
    };
    return {
      ok: false,
      status: res.status,
      detail:
        payload.error?.message || payload.error?.type || `HTTP ${res.status}`,
      modelNotFound:
        res.status === 404 || payload.error?.type === "not_found_error",
    };
  }

  if (provider === "openrouter") {
    const res = await fetch("https://openrouter.ai/api/v1/auth/key", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": "https://vitrip.app",
        "X-Title": "ViTrip",
      },
      signal,
    });
    if (res.ok) return { ok: true };
    const payload = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    return {
      ok: false,
      status: res.status,
      detail: payload.error?.message || `HTTP ${res.status}`,
    };
  }

  // OpenAI and Groq: 0-token model lookup endpoint
  const baseUrl = OPENAI_COMPATIBLE_BASE_URLS[provider];
  const res = await fetch(`${baseUrl}/models/${encodeURIComponent(model)}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    signal,
  });

  if (res.ok) return { ok: true };

  const payload = (await res.json().catch(() => ({}))) as {
    error?: { message?: string; code?: string };
  };
  return {
    ok: false,
    status: res.status,
    detail:
      payload.error?.message || payload.error?.code || `HTTP ${res.status}`,
    modelNotFound:
      res.status === 404 || payload.error?.code === "model_not_found",
  };
}

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          ok: false,
          error: "Sessão expirada. Entre novamente para testar a chave.",
        },
        { status: 401 }
      );
    }

    const rawBody = await request.json().catch(() => ({}));
    const parsedBody = testKeyBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          ok: false,
          code: "invalid_request",
          message: "Parâmetros de teste inválidos.",
        },
        { status: 400 }
      );
    }

    const repo = new SupabaseUserSettingsRepository(supabase);
    const status = await getUserAiKeyStatus(repo, user.id, user.email);

    const provider: AiProviderId =
      parsedBody.data.provider ?? status.primaryProvider ?? "gemini";
    const catalog = AI_PROVIDER_CATALOG[provider];
    const inlineKey = cleanEnvValue(parsedBody.data.apiKey);

    let configuredModel =
      cleanEnvValue(parsedBody.data.model) ||
      (provider === "gemini" ? resolveGeminiModel() : catalog.defaultModel);

    if (isMockAiEnabled()) {
      if (inlineKey && inlineKey.length < 12) {
        return NextResponse.json(
          {
            ok: false,
            code: "invalid_key",
            provider,
            model: configuredModel,
            message: `A chave informada parece curta demais. Copie a chave completa em ${catalog.name}.`,
          },
          { status: 400 }
        );
      }
      return NextResponse.json({
        ok: true,
        provider,
        model: configuredModel,
        latencyMs: 42,
        message: `Chave validada em modo simulado (${catalog.shortName}, modelo ${configuredModel}, sem consumo de cota).`,
      });
    }

    let keyToTest = inlineKey;
    let sourceLabel = "Chave informada";

    if (!keyToTest) {
      try {
        const stored = await resolveStoredProviderKey({
          settingsRepo: repo,
          userId: user.id,
          provider,
        });
        if (stored) {
          keyToTest = stored.apiKey;
          if (!parsedBody.data.model) {
            configuredModel = stored.model;
          }
          sourceLabel = `Chave salva de ${catalog.shortName}`;
        }
      } catch (decryptErr) {
        if (provider !== "gemini") {
          throw decryptErr;
        }
      }
    }

    if (!keyToTest && provider === "gemini") {
      let encryptedKey: string | null = null;
      try {
        const record = await repo.getEncryptedKey(user.id);
        encryptedKey = record.encryptedKey;
      } catch {
        encryptedKey = null;
      }

      const decision = resolveAiKeyDecision({
        userEmail: user.email,
        encryptedByokKey: encryptedKey,
      });

      if (decision.mode === "live") {
        keyToTest = decision.apiKey;
        if (!parsedBody.data.model) {
          configuredModel = decision.model;
        }
        sourceLabel =
          decision.source === "byok"
            ? "Sua chave pessoal salva"
            : decision.byokFallbackUsed
              ? "Chave do servidor (reserva da conta proprietária)"
              : "Chave do servidor";
      }
    }

    if (!keyToTest) {
      const isOwner = isOwnerAccountEmail(user.email);
      return NextResponse.json(
        {
          ok: false,
          provider,
          code: isOwner && provider === "gemini" ? "server_env_missing" : "missing_key",
          message:
            isOwner && provider === "gemini"
              ? "Sua conta proprietária foi reconhecida, mas GEMINI_API_KEY não está configurada no servidor."
              : `Nenhuma chave encontrada para ${catalog.name}. Cole uma chave ou salve uma primeiro.`,
        },
        { status: isOwner && provider === "gemini" ? 503 : 400 }
      );
    }

    if (keyToTest.length < 12) {
      return NextResponse.json(
        {
          ok: false,
          provider,
          code: "invalid_key",
          message: `Formato de chave inválido para ${catalog.name}. Copie a chave completa do painel oficial.`,
        },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const startedAt = Date.now();

    try {
      const check = await runProviderHealthCheck({
        provider,
        apiKey: keyToTest,
        model: configuredModel,
        signal: controller.signal,
      });
      const latencyMs = Math.max(1, Date.now() - startedAt);

      if (check.ok) {
        return NextResponse.json({
          ok: true,
          provider,
          model: configuredModel,
          latencyMs,
          message: `${sourceLabel} validada em ${catalog.name} (${configuredModel}, ${latencyMs} ms).`,
        });
      }

      if (check.modelNotFound) {
        return NextResponse.json(
          {
            ok: false,
            code: "model_not_found",
            provider,
            model: configuredModel,
            latencyMs,
            message: `${sourceLabel} autenticou, mas o modelo "${configuredModel}" não está disponível em ${catalog.name}.`,
            actionHint: `Selecione outro modelo na lista de ${catalog.shortName} e teste novamente.`,
          },
          { status: 400 }
        );
      }

      const friendly = classifyAiError(
        Object.assign(new Error(`${check.status} ${check.detail}`), {
          status: check.status,
        })
      );

      console.warn(
        `[ViTrip AI Error] route=/api/settings/test-key provider=${provider} code=${friendly.code} status=${check.status} model=${configuredModel}`
      );

      return NextResponse.json(
        {
          ok: false,
          code: friendly.code,
          provider,
          model: configuredModel,
          latencyMs,
          message:
            friendly.code === "invalid_key"
              ? `A chave foi rejeitada por ${catalog.name} (inválida, expirada ou sem permissão).`
              : friendly.message,
          actionHint: friendly.actionHint,
        },
        { status: friendly.status >= 500 ? 502 : friendly.status }
      );
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    const friendly = classifyAiError(err);
    console.warn(
      `[ViTrip AI Error] route=/api/settings/test-key code=${friendly.code} status=${friendly.status}`
    );
    return NextResponse.json(
      {
        ok: false,
        code: friendly.code,
        message: friendly.message,
        actionHint: friendly.actionHint,
      },
      { status: friendly.status }
    );
  }
}
