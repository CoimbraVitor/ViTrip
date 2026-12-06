import { NextResponse } from "next/server";
import {
  getUserAiKeyStatus,
  isMockAiEnabled,
  resolveGeminiModel,
} from "@/infrastructure/ai/resolve-ai-config";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { SupabaseUserSettingsRepository } from "@/infrastructure/supabase/user-settings-repository";

/**
 * Lightweight 0-token endpoint returning the authenticated user's AI key/provider status.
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
      });
    }

    const repo = new SupabaseUserSettingsRepository(supabase);
    const status = await getUserAiKeyStatus(repo, user.id, user.email);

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
    });
  }
}
