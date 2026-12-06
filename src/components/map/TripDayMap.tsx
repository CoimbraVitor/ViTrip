"use client";

import dynamic from "next/dynamic";
import type { TripDayMapProps } from "./TripDayMapClient";

const TripDayMapClient = dynamic(() => import("./TripDayMapClient"), {
  ssr: false,
  loading: () => (
    <div
      className="vitrip-card flex h-[400px] w-full items-center justify-center rounded-2xl text-sm font-medium text-[var(--vitrip-muted)] sm:h-[440px]"
      role="status"
    >
      Carregando mapa interativo...
    </div>
  ),
});

export function TripDayMap(props: TripDayMapProps) {
  return <TripDayMapClient {...props} />;
}
