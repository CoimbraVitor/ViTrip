import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { runDailyPulseUseCase } from "@/application/travel-pulse-use-cases";
import { PublicExchangeRateClient } from "@/infrastructure/market/exchange-rate-client";
import { verifyCronBearerToken } from "@/infrastructure/security/cron-auth";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/infrastructure/supabase/admin";
import { getSupabaseConfig, isSupabaseConfigured } from "@/infrastructure/supabase/config";
import { SupabaseAdminTravelPulseRepository } from "@/infrastructure/supabase/travel-pulse-repository";
import { OpenMeteoWeatherSnapshotProvider } from "@/infrastructure/weather/open-meteo-client";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handleDailyPulse(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim() ?? "";

  if (!cronSecret) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "CRON_SECRET não configurado no servidor. Defina CRON_SECRET nas variáveis de ambiente da Vercel.",
      },
      { status: 503 }
    );
  }

  const authorized = verifyCronBearerToken(
    request.headers.get("authorization"),
    cronSecret
  );

  if (!authorized) {
    return NextResponse.json(
      { ok: false, error: "Não autorizado." },
      { status: 401 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Supabase não configurado (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY ausentes).",
      },
      { status: 503 }
    );
  }

  // Fallback: if SUPABASE_SERVICE_ROLE_KEY is not configured yet, still execute a real
  // read-only Supabase API ping so the free-tier project stays awake while alerting the owner.
  if (!isSupabaseAdminConfigured()) {
    const { url, anonKey } = getSupabaseConfig();
    const anonClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await anonClient
      .from("exchange_rates")
      .select("code", { head: true, count: "exact" });

    return NextResponse.json(
      {
        ok: true,
        mode: "anon_ping_only",
        ranAt: new Date().toISOString(),
        keepAliveVerified: true,
        warning:
          "SUPABASE_SERVICE_ROLE_KEY não configurada: ping de keep-alive enviado, mas cotações e clima só são gravados com SUPABASE_SERVICE_ROLE_KEY.",
        pingNote: error ? error.message : "ok",
      },
      { status: 200 }
    );
  }

  try {
    const adminClient = createSupabaseAdminClient();
    const repo = new SupabaseAdminTravelPulseRepository(adminClient);
    const exchangeProvider = new PublicExchangeRateClient();
    const weatherProvider = new OpenMeteoWeatherSnapshotProvider();

    const summary = await runDailyPulseUseCase({
      repo,
      exchangeProvider,
      weatherProvider,
    });

    return NextResponse.json(
      {
        mode: "full",
        ...summary,
      },
      { status: summary.ok ? 200 : 500 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Erro inesperado no cron diário.",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return handleDailyPulse(request);
}

export async function POST(request: NextRequest) {
  return handleDailyPulse(request);
}
