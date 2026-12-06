"use client";

import dynamic from "next/dynamic";
import type { TripDayMapProps } from "./TripDayMapClient";

const TripDayMapClient = dynamic(() => import("./TripDayMapClient"), {
  ssr: false,
  loading: () => (
    <div
      className="flex h-[380px] w-full items-center justify-center rounded-2xl border border-black/[0.08] bg-[#FFFFFF] text-sm font-medium text-[#515154] sm:h-[420px]"
      role="status"
    >
      Carregando mapa interativo...
    </div>
  ),
});

export function TripDayMap(props: TripDayMapProps) {
  return <TripDayMapClient {...props} />;
}
