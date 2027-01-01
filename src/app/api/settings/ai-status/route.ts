import { NextResponse } from "next/server";
import {
  getUserAiKeyStatus,
  isMockAiEnabled,
  resolveGeminiModel,
} from "@/infrastructure/ai/resolve-ai-config";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";

/**
 * Lightweight 0-token endpoint returning the authenticated user's multi-provider AI status.
 * Never returns plaintext or encrypted API keys.
 */
export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({
        authenticated: false,
        mockAiActive: isMockAiEnabled(),
        keySource: "demo",
        health: "demo",
        keyLast4: null,
        model: resolveGeminiModel(),
        serverEnvKeyMissing: false,
        primaryProvider: null,
        reserveProvider: null,
        fallbackEnabled: false,
        connectedCount: 0,
        providers: [],
      });
    }

    const repo = new SupabaseUserSettingsRepository(supabase);
    const status = await getUserAiKeyStatus(repo, user.id, user.email);
    const providers = status.providers ?? [];

    const keySource = status.mockAiActive
      ? "mock"
      : status.hasByokKey
        ? "byok"
        : status.ownerEnvKeyAvailable
          ? "server_env"
          : "unconfigured";

    const health = status.mockAiActive
      ? "demo"
      : keySource === "unconfigured"
        ? "unconfigured"
        : "active";

    return NextResponse.json({
      authenticated: true,
      mockAiActive: status.mockAiActive,
      keySource,
      health,
      keyLast4: status.keyLast4,
      model: status.configuredModel ?? resolveGeminiModel(),
      serverEnvKeyMissing: Boolean(status.serverEnvKeyMissing),
      primaryProvider: status.primaryProvider ?? null,
      reserveProvider: status.reserveProvider ?? null,
      fallbackEnabled: Boolean(status.fallbackEnabled),
      connectedCount: providers.length,
      providers: providers.map((p) => ({
        provider: p.provider,
        model: p.model,
        keyLast4: p.keyLast4,
        priority: p.priority,
        enabled: p.enabled,
      })),
    });
  } catch {
    return NextResponse.json({
      authenticated: false,
      mockAiActive: isMockAiEnabled(),
      keySource: "unconfigured",
      health: "unconfigured",
      keyLast4: null,
      model: resolveGeminiModel(),
      serverEnvKeyMissing: false,
      primaryProvider: null,
      reserveProvider: null,
      fallbackEnabled: false,
      connectedCount: 0,
      providers: [],
    });
  }
}
