"use client";

import dynamic from "next/dynamic";
import type { TripDayMapProps } from "./TripDayMapClient";

const TripDayMapClient = dynamic(() => import("./TripDayMapClient"), {
  ssr: false,
  loading: () => (
    <div
      className="flex h-[360px] w-full items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] text-sm font-semibold text-[#475569]"
      role="status"
    >
      Carregando mapa interativo (OpenStreetMap)...
    </div>
  ),
});

export function TripDayMap(props: TripDayMapProps) {
  return <TripDayMapClient {...props} />;
}
