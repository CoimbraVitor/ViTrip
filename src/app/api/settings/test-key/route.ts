import { NextResponse } from "next/server";
import { classifyAiError } from "@/domain/ai-errors";
import { decryptSecret } from "@/infrastructure/security/crypto";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";

function resolveOwnerEnvKey(email: string | null | undefined): string | null {
  const envKey = process.env.GEMINI_API_KEY?.trim();
  if (!envKey) return null;
  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (!ownerEmail) return envKey;
  return (email?.trim().toLowerCase() ?? "") === ownerEmail ? envKey : null;
}

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Sessão expirada. Entre novamente para testar a chave." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      apiKey?: string;
    };
    const inlineKey =
      typeof body.apiKey === "string" ? body.apiKey.trim() : "";

    let keyToTest = inlineKey;
    let sourceLabel = "Chave digitada";

    if (!keyToTest) {
      const repo = new SupabaseUserSettingsRepository(supabase);
      const { encryptedKey } = await repo.getEncryptedKey(user.id);
      if (encryptedKey) {
        const masterSecret = process.env.APP_ENCRYPTION_KEY?.trim() ?? "";
        keyToTest = decryptSecret(encryptedKey, masterSecret);
        sourceLabel = "Sua chave pessoal salva";
      } else {
        const envKey = resolveOwnerEnvKey(user.email);
        if (envKey) {
          keyToTest = envKey;
          sourceLabel = "Chave do servidor";
        }
      }
    }

    if (process.env.MOCK_AI === "true") {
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
        message: `${sourceLabel} validada em modo simulado (sem consumo de cota).`,
      });
    }

    if (!keyToTest) {
      return NextResponse.json(
        {
          ok: false,
          code: "missing_key",
          message:
            "Nenhuma chave encontrada para testar. Cole sua chave do Google AI Studio ou salve uma primeiro.",
        },
        { status: 400 }
      );
    }

    if (keyToTest.length < 16) {
      return NextResponse.json(
        {
          ok: false,
          code: "invalid_key",
          message:
            "Formato de chave inválido. Copie a chave completa do Google AI Studio (geralmente começa com AIza...).",
        },
        { status: 400 }
      );
    }

    // Lightweight 0-token validation call directly against Gemini models list endpoint
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1",
        {
          method: "GET",
          headers: {
            "x-goog-api-key": keyToTest,
          },
          signal: controller.signal,
        }
      );

      if (res.ok) {
        return NextResponse.json({
          ok: true,
          message: `${sourceLabel} válida e conectada ao Google Gemini!`,
        });
      }

      const payload = (await res.json().catch(() => ({}))) as {
        error?: { message?: string; status?: string };
      };
      const detail = payload.error?.message || payload.error?.status || `HTTP ${res.status}`;
      const friendly = classifyAiError(new Error(`${res.status} ${detail}`));

      return NextResponse.json(
        {
          ok: false,
          code: friendly.code,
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
