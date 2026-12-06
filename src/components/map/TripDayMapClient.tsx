"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  AlertTriangle,
  Car,
  Hand,
  LocateFixed,
  Lock,
  MapPin,
  Minus,
  Plus,
  X,
} from "lucide-react";
import {
  buildDayRouteCoordinates,
  DINING_CATEGORY_LABELS,
  type DiningCategory,
  type MapHotelPoint,
} from "@/domain/itinerary";
import { buildGoogleMapsUrl, buildUberUrl } from "@/domain/trip";

export interface MapAttractionPin {
  id: string;
  orderIndex: number;
  name: string;
  latitude: number;
  longitude: number;
  bestTimeToVisit: string;
  physicalEffortWarning: string | null;
}

export interface MapDiningPin {
  id: string;
  attractionId: string;
  name: string;
  category: DiningCategory;
  specialty: string;
  priceRange: string;
  walkingMinutes: number;
  latitude: number;
  longitude: number;
}

export interface TripDayMapProps {
  hotel: MapHotelPoint | null;
  attractions: MapAttractionPin[];
  diningPins: MapDiningPin[];
  selectedAttractionId: string | null;
  onSelectAttraction?: (attractionId: string | null) => void;
}

type InspectedTarget =
  | { kind: "hotel" }
  | { kind: "attraction"; id: string }
  | { kind: "dining"; id: string };

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createHotelIcon(label: string, isActive: boolean) {
  const bg = isActive ? "#0066CC" : "#1D1D1F";
  const scale = isActive ? "transform:scale(1.08);" : "";
  return L.divIcon({
    className: "vitrip-map-pin vitrip-map-pin-icon",
    html: `<div style="display:inline-flex;align-items:center;justify-content:center;min-width:44px;height:30px;padding:0 10px;border-radius:9999px;background:${bg};color:#FFFFFF;font-weight:700;font-size:12px;letter-spacing:-0.01em;outline:2px solid #FFFFFF;box-shadow:0 2px 6px rgba(29,29,31,0.2);${scale}">H·${escapeHtml(label)}</div>`,
    iconSize: [44, 30],
    iconAnchor: [22, 15],
  });
}

function createAttractionIcon(orderIndex: number, isActive: boolean) {
  const bg = isActive ? "#1D1D1F" : "#0066CC";
  const scale = isActive ? "transform:scale(1.14);" : "";
  const shadow = isActive
    ? "0 3px 10px rgba(0,102,204,0.25)"
    : "0 2px 6px rgba(29,29,31,0.2)";
  return L.divIcon({
    className: "vitrip-map-pin vitrip-map-pin-icon",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:${bg};color:#FFFFFF;font-weight:700;font-size:13px;font-variant-numeric:tabular-nums;outline:2px solid #FFFFFF;box-shadow:${shadow};${scale}">${orderIndex}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

const DINING_PIN_GLYPH: Record<DiningCategory, string> = {
  fast_food: "F",
  cost_benefit: "$",
  must_try: "★",
};

function createDiningIcon(category: DiningCategory, isActive: boolean) {
  const bg = isActive
    ? "#1D1D1F"
    : category === "must_try"
      ? "#B94A00"
      : category === "cost_benefit"
        ? "#0066CC"
        : "#515154";
  const scale = isActive ? "transform:scale(1.16);" : "";
  return L.divIcon({
    className: "vitrip-map-pin vitrip-map-pin-icon",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9999px;background:${bg};color:#FFFFFF;font-weight:700;font-size:11px;outline:2px solid #FFFFFF;box-shadow:0 2px 5px rgba(29,29,31,0.2);${scale}">${DINING_PIN_GLYPH[category]}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

export default function TripDayMapClient({
  hotel,
  attractions,
  diningPins,
  selectedAttractionId,
  onSelectAttraction,
}: TripDayMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const boundsRef = useRef<L.LatLngBounds | null>(null);
  const [interactive, setInteractive] = useState(false);
  const [localTarget, setLocalTarget] = useState<InspectedTarget | null>(null);

  const activeTarget = useMemo<InspectedTarget | null>(() => {
    if (localTarget) {
      if (localTarget.kind === "hotel" && hotel) return localTarget;
      if (
        localTarget.kind === "dining" &&
        diningPins.some((d) => d.id === localTarget.id)
      ) {
        return localTarget;
      }
      if (
        localTarget.kind === "attraction" &&
        attractions.some((a) => a.id === localTarget.id)
      ) {
        return localTarget;
      }
    }
    if (
      selectedAttractionId &&
      attractions.some((a) => a.id === selectedAttractionId)
    ) {
      return { kind: "attraction", id: selectedAttractionId };
    }
    return null;
  }, [localTarget, hotel, attractions, diningPins, selectedAttractionId]);

  const activeAttraction =
    activeTarget?.kind === "attraction"
      ? attractions.find((a) => a.id === activeTarget.id) ?? null
      : null;

  const activeDining =
    activeTarget?.kind === "dining"
      ? diningPins.find((d) => d.id === activeTarget.id) ?? null
      : null;

  const activeHotel = activeTarget?.kind === "hotel" ? hotel : null;

  const fitMapToDay = useCallback(() => {
    const map = mapRef.current;
    const bounds = boundsRef.current;
    if (!map || !bounds) return;
    if (bounds.getNorthEast().equals(bounds.getSouthWest())) {
      map.setView(bounds.getCenter(), 15, { animate: false });
    } else {
      map.fitBounds(bounds, {
        paddingTopLeft: [36, 60],
        paddingBottomRight: [64, 48],
        maxZoom: 16,
        animate: false,
      });
    }
  }, []);

  // Initialize Leaflet map once on client mount with clean CartoDB Voyager tiles
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [38.7117, -9.1369],
      zoom: 14,
      zoomControl: false,
      scrollWheelZoom: false,
      dragging: false,
      touchZoom: false,
      doubleClickZoom: true,
      zoomAnimation: false,
    });

    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: "abcd",
        maxZoom: 20,
      }
    ).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.stop();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Toggle mobile-safe map drag/touch interaction
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (interactive) {
      map.dragging.enable();
      map.touchZoom.enable();
    } else {
      map.dragging.disable();
      map.touchZoom.disable();
    }
  }, [interactive]);

  // Render double-layered Apple Maps route, custom minimal pins, and bind inspector clicks
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: Array<[number, number]> = [];

    const routeCoords = buildDayRouteCoordinates(hotel, attractions);
    if (routeCoords.length >= 2) {
      L.polyline(routeCoords, {
        color: "#FFFFFF",
        weight: 7,
        opacity: 0.92,
        lineCap: "round",
        lineJoin: "round",
      }).addTo(group);

      L.polyline(routeCoords, {
        color: "#0066CC",
        weight: 4,
        opacity: 0.95,
        lineCap: "round",
        lineJoin: "round",
      }).addTo(group);
    }

    if (hotel) {
      boundsPoints.push([hotel.latitude, hotel.longitude]);
      const isHotelActive = activeTarget?.kind === "hotel";
      const hotelMarker = L.marker([hotel.latitude, hotel.longitude], {
        icon: createHotelIcon(hotel.optionLabel, isHotelActive),
        zIndexOffset: isHotelActive ? 550 : 320,
      }).addTo(group);

      hotelMarker.on("click", () => {
        setLocalTarget({ kind: "hotel" });
      });
    }

    for (const attr of attractions) {
      boundsPoints.push([attr.latitude, attr.longitude]);
      const isActive =
        activeTarget?.kind === "attraction" && activeTarget.id === attr.id;
      const marker = L.marker([attr.latitude, attr.longitude], {
        icon: createAttractionIcon(attr.orderIndex, isActive),
        zIndexOffset: isActive ? 600 : 220,
      }).addTo(group);

      marker.on("click", () => {
        setLocalTarget({ kind: "attraction", id: attr.id });
        onSelectAttraction?.(attr.id);
      });
    }

    for (const food of diningPins) {
      boundsPoints.push([food.latitude, food.longitude]);
      const isActive =
        activeTarget?.kind === "dining" && activeTarget.id === food.id;
      const foodMarker = L.marker([food.latitude, food.longitude], {
        icon: createDiningIcon(food.category, isActive),
        zIndexOffset: isActive ? 580 : 120,
      }).addTo(group);

      foodMarker.on("click", () => {
        setLocalTarget({ kind: "dining", id: food.id });
      });
    }

    if (boundsPoints.length > 0) {
      boundsRef.current = L.latLngBounds(boundsPoints);
    } else {
      boundsRef.current = null;
    }
  }, [hotel, attractions, diningPins, activeTarget, onSelectAttraction]);

  // Refit bounds only when day pins / hotel / filtered dining change (not on pin click)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const points: Array<[number, number]> = [];
    if (hotel) points.push([hotel.latitude, hotel.longitude]);
    for (const attr of attractions) points.push([attr.latitude, attr.longitude]);
    for (const food of diningPins) points.push([food.latitude, food.longitude]);

    if (points.length === 1) {
      boundsRef.current = L.latLngBounds(points);
      map.setView(points[0], 15, { animate: false });
    } else if (points.length > 1) {
      const nextBounds = L.latLngBounds(points);
      boundsRef.current = nextBounds;
      map.fitBounds(nextBounds, {
        paddingTopLeft: [36, 60],
        paddingBottomRight: [64, 48],
        maxZoom: 16,
        animate: false,
      });
    }
  }, [hotel, attractions, diningPins]);

  function handleZoomIn() {
    mapRef.current?.zoomIn(1, { animate: false });
  }

  function handleZoomOut() {
    mapRef.current?.zoomOut(1, { animate: false });
  }

  function handleCloseSheet() {
    setLocalTarget(null);
    onSelectAttraction?.(null);
  }

  return (
    <div className="vitrip-leaflet-shell overflow-hidden rounded-2xl border border-black/[0.08] bg-[#FFFFFF]">
      {/* Compact top bar: clean map legend + mobile scroll lock */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] bg-[#FFFFFF] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3.5 text-xs font-medium text-[#1D1D1F] tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#1D1D1F]" />
            Hotel
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0066CC]" />
            Paradas ({attractions.length})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#B94A00]" />
            Onde comer ({diningPins.length})
          </span>
        </div>

        <button
          type="button"
          onClick={() => setInteractive((v) => !v)}
          aria-pressed={interactive}
          className={`vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold ${
            interactive
              ? "bg-[#0066CC] text-white hover:bg-[#004FA3]"
              : "border border-black/[0.1] bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#ECECF0]"
          }`}
        >
          {interactive ? (
            <>
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Travar rolagem
            </>
          ) : (
            <>
              <Hand className="h-3.5 w-3.5 text-[#0066CC]" aria-hidden="true" />
              Mover mapa
            </>
          )}
        </button>
      </div>

      {/* Map canvas with floating Apple Maps controls and frosted bottom-sheet */}
      <div className="relative">
        <div
          ref={containerRef}
          data-testid="vitrip-leaflet-map"
          data-interactive={interactive ? "true" : "false"}
          style={{
            touchAction: interactive ? "none" : "pan-y",
          }}
          className="relative z-0 h-[380px] w-full bg-[#E9EDF0] sm:h-[420px]"
        />

        {/* Minimal floating translucent zoom & recenter controls */}
        <div
          className="vitrip-glass absolute top-3 right-3 z-[400] flex flex-col overflow-hidden rounded-xl border border-black/[0.08] shadow-[0_2px_10px_rgba(29,29,31,0.12)]"
          role="group"
          aria-label="Controles do mapa"
        >
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Aproximar mapa"
            className="vitrip-press flex min-h-11 min-w-11 items-center justify-center border-b border-black/[0.08] text-[#1D1D1F] hover:bg-black/[0.04]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Afastar mapa"
            className="vitrip-press flex min-h-11 min-w-11 items-center justify-center border-b border-black/[0.08] text-[#1D1D1F] hover:bg-black/[0.04]"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={fitMapToDay}
            aria-label="Centralizar rota no mapa"
            className="vitrip-press flex min-h-11 min-w-11 items-center justify-center text-[#0066CC] hover:bg-black/[0.04]"
          >
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Floating frosted-glass bottom-sheet inspector (replaces default Leaflet popups) */}
        {activeAttraction || activeDining || activeHotel ? (
          <div
            data-testid="map-floating-sheet"
            className="vitrip-glass vitrip-sheet-enter absolute inset-x-3 bottom-3 z-[450] rounded-2xl border border-black/[0.08] p-3.5 shadow-[0_8px_24px_rgba(29,29,31,0.14)] sm:left-3 sm:right-auto sm:w-[360px]"
          >
            {activeHotel ? (
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#0066CC]">
                      Hotel · Opção {activeHotel.optionLabel}
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold text-[#1D1D1F]">
                      {activeHotel.name}
                    </h3>
                    {activeHotel.address ? (
                      <p className="mt-0.5 text-xs text-[#515154]">
                        {activeHotel.address}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={handleCloseSheet}
                    aria-label="Fechar detalhes do pino"
                    className="vitrip-press flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-[#515154] hover:bg-black/[0.1] hover:text-[#1D1D1F]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="mt-3 flex gap-2">
                  <a
                    href={buildGoogleMapsUrl({
                      latitude: activeHotel.latitude,
                      longitude: activeHotel.longitude,
                      query: activeHotel.name,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0066CC] px-3 text-xs font-semibold text-white hover:bg-[#004FA3]"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    Google Maps
                  </a>
                  <a
                    href={buildUberUrl({
                      latitude: activeHotel.latitude,
                      longitude: activeHotel.longitude,
                      nickname: activeHotel.name,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-black/[0.1] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#1D1D1F] hover:bg-[#F5F5F7]"
                  >
                    <Car className="h-3.5 w-3.5" aria-hidden="true" />
                    Uber
                  </a>
                </div>
              </div>
            ) : activeAttraction ? (
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#0066CC] tabular-nums">
                      Parada #{activeAttraction.orderIndex}
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold text-[#1D1D1F]">
                      {activeAttraction.name}
                    </h3>
                    {activeAttraction.bestTimeToVisit ? (
                      <p className="mt-0.5 text-xs text-[#515154]">
                        Melhor horário: {activeAttraction.bestTimeToVisit}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={handleCloseSheet}
                    aria-label="Fechar detalhes do pino"
                    className="vitrip-press flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-[#515154] hover:bg-black/[0.1] hover:text-[#1D1D1F]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {activeAttraction.physicalEffortWarning ? (
                  <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-[#FFF7ED] px-2.5 py-2 text-xs text-[#1D1D1F]">
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B94A00]"
                      aria-hidden="true"
                    />
                    <span>{activeAttraction.physicalEffortWarning}</span>
                  </p>
                ) : null}

                <div className="mt-3 flex gap-2">
                  <a
                    href={buildGoogleMapsUrl({
                      latitude: activeAttraction.latitude,
                      longitude: activeAttraction.longitude,
                      query: activeAttraction.name,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0066CC] px-3 text-xs font-semibold text-white hover:bg-[#004FA3]"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    Google Maps
                  </a>
                  <a
                    href={buildUberUrl({
                      latitude: activeAttraction.latitude,
                      longitude: activeAttraction.longitude,
                      nickname: activeAttraction.name,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-black/[0.1] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#1D1D1F] hover:bg-[#F5F5F7]"
                  >
                    <Car className="h-3.5 w-3.5" aria-hidden="true" />
                    Uber
                  </a>
                </div>
              </div>
            ) : activeDining ? (
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#B94A00]">
                      {DINING_CATEGORY_LABELS[activeDining.category]}
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold text-[#1D1D1F]">
                      {activeDining.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#515154] tabular-nums">
                      {activeDining.priceRange} · {activeDining.walkingMinutes}{" "}
                      min a pé
                    </p>
                    {activeDining.specialty ? (
                      <p className="mt-1 text-xs text-[#1D1D1F]">
                        {activeDining.specialty}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={handleCloseSheet}
                    aria-label="Fechar detalhes do pino"
                    className="vitrip-press flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-[#515154] hover:bg-black/[0.1] hover:text-[#1D1D1F]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-3 flex gap-2">
                  <a
                    href={buildGoogleMapsUrl({
                      latitude: activeDining.latitude,
                      longitude: activeDining.longitude,
                      query: activeDining.name,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0066CC] px-3 text-xs font-semibold text-white hover:bg-[#004FA3]"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    Google Maps
                  </a>
                  <a
                    href={buildUberUrl({
                      latitude: activeDining.latitude,
                      longitude: activeDining.longitude,
                      nickname: activeDining.name,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-black/[0.1] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#1D1D1F] hover:bg-[#F5F5F7]"
                  >
                    <Car className="h-3.5 w-3.5" aria-hidden="true" />
                    Uber
                  </a>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <p className="border-t border-black/[0.06] bg-[#FFFFFF] px-4 py-2 text-xs text-[#515154]">
        {interactive
          ? "Mapa destravado para arrastar. Toque em Travar rolagem para voltar a rolar a página."
          : "Toque em qualquer pino para abrir o card do local ou em Mover mapa para arrastar."}
      </p>
    </div>
  );
}
