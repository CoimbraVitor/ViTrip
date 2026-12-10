import { NextResponse } from "next/server";
import { weatherQueryParamsSchema } from "@/application/travel-pulse-schemas";
import { isMockAiEnabled } from "@/infrastructure/ai/resolve-ai-config";
import { fetchManualWeatherSpot } from "@/infrastructure/weather/live-weather-client";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = {
    q: searchParams.get("q") ?? undefined,
    lat: searchParams.get("lat") ?? undefined,
    lon: searchParams.get("lon") ?? undefined,
    name: searchParams.get("name") ?? undefined,
    country: searchParams.get("country") ?? undefined,
  };

  const parsed = weatherQueryParamsSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error:
          parsed.error.issues[0]?.message ??
          "Informe uma cidade válida para consultar o clima.",
      },
      { status: 400 }
    );
  }

  const spot = await fetchManualWeatherSpot({
    ...parsed.data,
    isMock: isMockAiEnabled(),
  });

  if (!spot) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Não encontramos previsão para esse local. Tente o nome da cidade (ex.: Roma, Orlando, Buenos Aires).",
      },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, spot });
}
