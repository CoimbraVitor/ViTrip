import { NextResponse } from "next/server";
import { classifyAiError } from "@/domain/ai-errors";
import {
  cleanEnvValue,
  isMockAiEnabled,
  isOwnerAccountEmail,
  resolveAiKeyDecision,
  resolveGeminiModel,
} from "@/infrastructure/ai/resolve-ai-config";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";

export const maxDuration = 30;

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

    const body = (await request.json().catch(() => ({}))) as {
      apiKey?: string;
    };
    const inlineKey =
      typeof body.apiKey === "string" ? cleanEnvValue(body.apiKey) : "";
    const configuredModel = resolveGeminiModel();

    if (isMockAiEnabled()) {
      if (inlineKey && inlineKey.length < 16) {
        return NextResponse.json(
          {
            ok: false,
            code: "invalid_key",
            message:
              "A chave informada parece curta demais. Copie a chave completa gerada no Google AI Studio.",
          },
          { status: 400 }
        );
      }
      return NextResponse.json({
        ok: true,
        model: configuredModel,
        message: `Chave validada em modo simulado (modelo ${configuredModel}, sem consumo de cota).`,
      });
    }

    let keyToTest = inlineKey;
    let sourceLabel = "Chave digitada";

    if (!keyToTest) {
      const repo = new SupabaseUserSettingsRepository(supabase);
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
        sourceLabel =
          decision.source === "byok"
            ? "Sua chave pessoal salva"
            : decision.byokFallbackUsed
              ? "Chave do servidor (fallback automático da conta proprietária)"
              : "Chave do servidor (OWNER_EMAIL)";
      }
    }

    if (!keyToTest) {
      const isOwner = isOwnerAccountEmail(user.email);
      return NextResponse.json(
        {
          ok: false,
          code: isOwner ? "server_env_missing" : "missing_key",
          message: isOwner
            ? "Sua conta (OWNER_EMAIL) foi reconhecida, mas GEMINI_API_KEY não está configurada no servidor."
            : "Nenhuma chave encontrada para testar. Cole sua chave do Google AI Studio ou salve uma primeiro.",
        },
        { status: isOwner ? 503 : 400 }
      );
    }

    if (keyToTest.length < 16) {
      return NextResponse.json(
        {
          ok: false,
          code: "invalid_key",
          message:
            "Formato de chave inválido. Copie a chave completa do Google AI Studio (geralmente começa com AIza…).",
        },
        { status: 400 }
      );
    }

    // Lightweight 0-generation-token validation via countTokens (catches retired models that still return 200 on GET /models)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
      const countUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(configuredModel)}:countTokens`;
      const res = await fetch(countUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": keyToTest,
        },
        body: JSON.stringify({ contents: [{ parts: [{ text: "ok" }] }] }),
        signal: controller.signal,
      });

      if (res.ok) {
        return NextResponse.json({
          ok: true,
          model: configuredModel,
          message: `${sourceLabel} válida e modelo ${configuredModel} ativo no Google Gemini!`,
        });
      }

      const payload = (await res.json().catch(() => ({}))) as {
        error?: { message?: string; status?: string };
      };
      const detail =
        payload.error?.message || payload.error?.status || `HTTP ${res.status}`;

      // Distinguish invalid/unavailable GEMINI_MODEL (404) from invalid key
      if (res.status === 404) {
        return NextResponse.json(
          {
            ok: false,
            code: "model_not_found",
            model: configuredModel,
            message: `${sourceLabel} autenticou, mas o modelo "${configuredModel}" não está disponível na API do Gemini.`,
            actionHint:
              "Defina GEMINI_MODEL=gemini-3.5-flash-lite (ou remova GEMINI_MODEL) nas variáveis de ambiente do servidor.",
          },
          { status: 400 }
        );
      }

      const friendly = classifyAiError(
        Object.assign(new Error(`${res.status} ${detail}`), {
          status: res.status,
        })
      );

      console.warn(
        `[ViTrip AI Error] route=/api/settings/test-key code=${friendly.code} status=${res.status} model=${configuredModel}`
      );

      return NextResponse.json(
        {
          ok: false,
          code: friendly.code,
          model: configuredModel,
          message: friendly.message,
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
