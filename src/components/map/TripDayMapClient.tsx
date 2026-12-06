"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  AlertTriangle,
  BedDouble,
  Car,
  Hand,
  Landmark,
  LocateFixed,
  Lock,
  MapPin,
  Minus,
  Plus,
  Utensils,
  X,
} from "lucide-react";
import {
  buildDayRouteCoordinates,
  DINING_CATEGORY_LABELS,
  type DiningCategory,
  type MapHotelPoint,
} from "@/domain/itinerary";
import { buildGoogleMapsUrl, buildUberUrl } from "@/domain/trip";
import { useTheme } from "@/components/theme/ThemeProvider";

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

const BED_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M12 4v6"/><path d="M2 18h20"/></svg>`;

const UTENSILS_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createHotelIcon(label: string, isActive: boolean, isDark: boolean) {
  const bg = isActive ? "#0066CC" : isDark ? "#F5F5F7" : "#1D1D1F";
  const fg = isActive ? "#FFFFFF" : isDark ? "#1D1D1F" : "#FFFFFF";
  const halo = isDark ? "#16161B" : "#FFFFFF";
  const scale = isActive ? "transform:scale(1.08);" : "";
  return L.divIcon({
    className: "vitrip-map-pin vitrip-map-pin-icon vitrip-pin-hotel",
    html: `<div style="display:inline-flex;align-items:center;justify-content:center;gap:4px;min-width:48px;height:30px;padding:0 9px;border-radius:9999px;background:${bg};color:${fg};font-weight:700;font-size:11px;letter-spacing:-0.01em;outline:2px solid ${halo};box-shadow:0 2px 6px rgba(0,0,0,0.22);${scale}">${BED_SVG}<span>${escapeHtml(label)}</span></div>`,
    iconSize: [48, 30],
    iconAnchor: [24, 15],
  });
}

function createAttractionIcon(
  orderIndex: number,
  isActive: boolean,
  isDark: boolean
) {
  const bg = isActive
    ? isDark
      ? "#F5F5F7"
      : "#1D1D1F"
    : "#0066CC";
  const fg = isActive && isDark ? "#1D1D1F" : "#FFFFFF";
  const halo = isDark ? "#16161B" : "#FFFFFF";
  const scale = isActive ? "transform:scale(1.14);" : "";
  return L.divIcon({
    className: "vitrip-map-pin vitrip-map-pin-icon vitrip-pin-attraction",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:${bg};color:${fg};font-weight:700;font-size:13px;font-variant-numeric:tabular-nums;outline:2px solid ${halo};box-shadow:0 2px 6px rgba(0,0,0,0.22);${scale}">${orderIndex}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

function createDiningIcon(
  category: DiningCategory,
  isActive: boolean,
  isDark: boolean
) {
  const bg = isActive
    ? isDark
      ? "#F5F5F7"
      : "#1D1D1F"
    : category === "must_try"
      ? "#B94A00"
      : category === "cost_benefit"
        ? "#0F766E"
        : "#515154";
  const fg = isActive && isDark ? "#1D1D1F" : "#FFFFFF";
  const halo = isDark ? "#16161B" : "#FFFFFF";
  const scale = isActive ? "transform:scale(1.14);" : "";
  return L.divIcon({
    className: "vitrip-map-pin vitrip-map-pin-icon vitrip-pin-dining",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${bg};color:${fg};outline:2px solid ${halo};box-shadow:0 2px 5px rgba(0,0,0,0.22);${scale}">${UTENSILS_SVG}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export default function TripDayMapClient({
  hotel,
  attractions,
  diningPins,
  selectedAttractionId,
  onSelectAttraction,
}: TripDayMapProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileGroupRef = useRef<L.LayerGroup | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const boundsRef = useRef<L.LatLngBounds | null>(null);

  const [interactive, setInteractive] = useState(false);
  const [localTarget, setLocalTarget] = useState<InspectedTarget | null>(null);

  // Independent layer visibility toggles
  const [showAttractions, setShowAttractions] = useState(true);
  const [showDining, setShowDining] = useState(true);
  const [showHotel, setShowHotel] = useState(true);

  const activeTarget = useMemo<InspectedTarget | null>(() => {
    if (localTarget) {
      if (localTarget.kind === "hotel" && hotel && showHotel) return localTarget;
      if (
        localTarget.kind === "dining" &&
        showDining &&
        diningPins.some((d) => d.id === localTarget.id)
      ) {
        return localTarget;
      }
      if (
        localTarget.kind === "attraction" &&
        showAttractions &&
        attractions.some((a) => a.id === localTarget.id)
      ) {
        return localTarget;
      }
    }
    if (
      showAttractions &&
      selectedAttractionId &&
      attractions.some((a) => a.id === selectedAttractionId)
    ) {
      return { kind: "attraction", id: selectedAttractionId };
    }
    return null;
  }, [
    localTarget,
    hotel,
    attractions,
    diningPins,
    selectedAttractionId,
    showAttractions,
    showDining,
    showHotel,
  ]);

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
        paddingTopLeft: [36, 72],
        paddingBottomRight: [64, 48],
        maxZoom: 16,
        animate: false,
      });
    }
  }, []);

  // Initialize Leaflet map once on client mount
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

    tileGroupRef.current = L.layerGroup().addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.stop();
      map.remove();
      mapRef.current = null;
      tileGroupRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Synchronize basemap tiles automatically with Light / Dark mode (keyless Esri tiles)
  useEffect(() => {
    const tileGroup = tileGroupRef.current;
    if (!tileGroup) return;

    tileGroup.clearLayers();

    if (isDark) {
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
        {
          attribution:
            '&copy; <a href="https://www.esri.com/">Esri</a> &middot; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
          maxNativeZoom: 16,
          maxZoom: 19,
        }
      ).addTo(tileGroup);

      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
        {
          maxNativeZoom: 16,
          maxZoom: 19,
          opacity: 0.9,
        }
      ).addTo(tileGroup);
    } else {
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
        {
          attribution:
            '&copy; <a href="https://www.esri.com/">Esri</a> &middot; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
          maxZoom: 19,
        }
      ).addTo(tileGroup);
    }
  }, [isDark]);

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

  // Render route polyline & visible layer pins
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: Array<[number, number]> = [];

    const visibleHotel = showHotel ? hotel : null;
    const visibleAttractions = showAttractions ? attractions : [];
    const visibleDining = showDining ? diningPins : [];

    const routeCoords = buildDayRouteCoordinates(
      visibleHotel,
      visibleAttractions
    );
    if (routeCoords.length >= 2) {
      L.polyline(routeCoords, {
        color: isDark ? "#0B0B0F" : "#FFFFFF",
        weight: 7,
        opacity: 0.92,
        lineCap: "round",
        lineJoin: "round",
      }).addTo(group);

      L.polyline(routeCoords, {
        color: isDark ? "#60A5FA" : "#0066CC",
        weight: 4,
        opacity: 0.95,
        lineCap: "round",
        lineJoin: "round",
      }).addTo(group);
    }

    if (visibleHotel) {
      boundsPoints.push([visibleHotel.latitude, visibleHotel.longitude]);
      const isHotelActive = activeTarget?.kind === "hotel";
      const hotelMarker = L.marker(
        [visibleHotel.latitude, visibleHotel.longitude],
        {
          icon: createHotelIcon(visibleHotel.optionLabel, isHotelActive, isDark),
          zIndexOffset: isHotelActive ? 550 : 320,
        }
      ).addTo(group);

      hotelMarker.on("click", () => {
        setLocalTarget({ kind: "hotel" });
      });
    }

    for (const attr of visibleAttractions) {
      boundsPoints.push([attr.latitude, attr.longitude]);
      const isActive =
        activeTarget?.kind === "attraction" && activeTarget.id === attr.id;
      const marker = L.marker([attr.latitude, attr.longitude], {
        icon: createAttractionIcon(attr.orderIndex, isActive, isDark),
        zIndexOffset: isActive ? 600 : 220,
      }).addTo(group);

      marker.on("click", () => {
        setLocalTarget({ kind: "attraction", id: attr.id });
        onSelectAttraction?.(attr.id);
      });
    }

    for (const food of visibleDining) {
      boundsPoints.push([food.latitude, food.longitude]);
      const isActive =
        activeTarget?.kind === "dining" && activeTarget.id === food.id;
      const foodMarker = L.marker([food.latitude, food.longitude], {
        icon: createDiningIcon(food.category, isActive, isDark),
        zIndexOffset: isActive ? 580 : 120,
      }).addTo(group);

      foodMarker.on("click", () => {
        setLocalTarget({ kind: "dining", id: food.id });
      });
    }

    boundsRef.current =
      boundsPoints.length > 0 ? L.latLngBounds(boundsPoints) : null;
  }, [
    hotel,
    attractions,
    diningPins,
    activeTarget,
    onSelectAttraction,
    showAttractions,
    showDining,
    showHotel,
    isDark,
  ]);

  // Refit bounds when day or data changes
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
        paddingTopLeft: [36, 72],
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
    <div className="vitrip-leaflet-shell vitrip-card overflow-hidden rounded-2xl">
      {/* Compact top bar: discrete icon legend + mobile scroll lock */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--vitrip-divider)] bg-[var(--vitrip-surface)] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#0066CC] text-[10px] font-bold text-white">
              1
            </span>
            Atrações
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#B94A00] text-white">
              <Utensils className="h-3 w-3" aria-hidden="true" />
            </span>
            Restaurantes
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F]">
              <BedDouble className="h-3 w-3" aria-hidden="true" />
            </span>
            Hotel
          </span>
        </div>

        <button
          type="button"
          onClick={() => setInteractive((v) => !v)}
          aria-pressed={interactive}
          className={`vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold ${
            interactive
              ? "bg-[#0066CC] text-white hover:bg-[#004FA3]"
              : "border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface-tint)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
          }`}
        >
          {interactive ? (
            <>
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Travar rolagem
            </>
          ) : (
            <>
              <Hand
                className="h-3.5 w-3.5 text-[var(--vitrip-accent-ink)]"
                aria-hidden="true"
              />
              Mover mapa
            </>
          )}
        </button>
      </div>

      {/* Map canvas with floating layer chips, zoom controls, and frosted bottom-sheet */}
      <div className="relative isolate">
        <div
          ref={containerRef}
          data-testid="vitrip-leaflet-map"
          data-interactive={interactive ? "true" : "false"}
          data-map-theme={isDark ? "dark" : "light"}
          style={{
            touchAction: interactive ? "none" : "pan-y",
          }}
          className="relative z-0 h-[400px] w-full sm:h-[440px]"
        />

        {/* Floating translucent layer visibility chips (independent ON/OFF) */}
        <div
          className="pointer-events-none absolute top-3 right-16 left-3 z-[1000] flex flex-wrap gap-1.5"
          role="group"
          aria-label="Camadas visíveis no mapa"
        >
          <button
            type="button"
            data-testid="map-layer-attractions"
            aria-pressed={showAttractions}
            onClick={() => setShowAttractions((v) => !v)}
            className={`vitrip-press pointer-events-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold tabular-nums shadow-[0_2px_8px_rgba(0,0,0,0.12)] ${
              showAttractions
                ? "border-[#0066CC] bg-[#0066CC] text-white"
                : "vitrip-glass border-[var(--vitrip-border)] text-[var(--vitrip-muted)]"
            }`}
          >
            <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
            Atrações ({attractions.length})
          </button>

          <button
            type="button"
            data-testid="map-layer-dining"
            aria-pressed={showDining}
            onClick={() => setShowDining((v) => !v)}
            className={`vitrip-press pointer-events-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold tabular-nums shadow-[0_2px_8px_rgba(0,0,0,0.12)] ${
              showDining
                ? "border-[#B94A00] bg-[#B94A00] text-white"
                : "vitrip-glass border-[var(--vitrip-border)] text-[var(--vitrip-muted)]"
            }`}
          >
            <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
            Restaurantes ({diningPins.length})
          </button>

          {hotel ? (
            <button
              type="button"
              data-testid="map-layer-hotel"
              aria-pressed={showHotel}
              onClick={() => setShowHotel((v) => !v)}
              className={`vitrip-press pointer-events-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold shadow-[0_2px_8px_rgba(0,0,0,0.12)] ${
                showHotel
                  ? "border-[#1D1D1F] bg-[#1D1D1F] text-white dark:border-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#1D1D1F]"
                  : "vitrip-glass border-[var(--vitrip-border)] text-[var(--vitrip-muted)]"
              }`}
            >
              <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
              Hotel
            </button>
          ) : null}
        </div>

        {/* Minimal floating translucent zoom & recenter controls */}
        <div
          className="vitrip-glass absolute top-3 right-3 z-[1000] flex flex-col overflow-hidden rounded-xl border border-[var(--vitrip-border)] shadow-[0_2px_10px_rgba(0,0,0,0.16)]"
          role="group"
          aria-label="Controles do mapa"
        >
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Aproximar mapa"
            className="vitrip-press flex min-h-11 min-w-11 items-center justify-center border-b border-[var(--vitrip-divider)] text-[var(--vitrip-text)] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Afastar mapa"
            className="vitrip-press flex min-h-11 min-w-11 items-center justify-center border-b border-[var(--vitrip-divider)] text-[var(--vitrip-text)] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={fitMapToDay}
            aria-label="Centralizar rota no mapa"
            className="vitrip-press flex min-h-11 min-w-11 items-center justify-center text-[var(--vitrip-accent-ink)] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
          >
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Floating frosted-glass bottom-sheet inspector */}
        {activeAttraction || activeDining || activeHotel ? (
          <div
            data-testid="map-floating-sheet"
            className="vitrip-glass-strong vitrip-sheet-enter absolute inset-x-3 bottom-3 z-[1100] rounded-2xl border border-[var(--vitrip-border)] p-3.5 shadow-[0_8px_24px_rgba(0,0,0,0.2)] sm:left-3 sm:right-auto sm:w-[360px]"
          >
            {activeHotel ? (
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                      <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
                      Hotel · Opção {activeHotel.optionLabel}
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold text-[var(--vitrip-text)]">
                      {activeHotel.name}
                    </h3>
                    {activeHotel.address ? (
                      <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                        {activeHotel.address}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={handleCloseSheet}
                    aria-label="Fechar detalhes do pino"
                    className="vitrip-press flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full bg-[var(--vitrip-surface-subtle)] text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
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
                    className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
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
                    <p className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--vitrip-accent-ink)] tabular-nums">
                      <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                      Parada #{activeAttraction.orderIndex}
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold text-[var(--vitrip-text)]">
                      {activeAttraction.name}
                    </h3>
                    {activeAttraction.bestTimeToVisit ? (
                      <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
                        Melhor horário: {activeAttraction.bestTimeToVisit}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={handleCloseSheet}
                    aria-label="Fechar detalhes do pino"
                    className="vitrip-press flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full bg-[var(--vitrip-surface-subtle)] text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {activeAttraction.physicalEffortWarning ? (
                  <p className="mt-2 flex items-start gap-1.5 rounded-xl border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-2.5 py-2 text-xs text-[var(--vitrip-text)]">
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vitrip-warning)]"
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
                    className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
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
                    <p className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--vitrip-warning)]">
                      <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
                      {DINING_CATEGORY_LABELS[activeDining.category]}
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold text-[var(--vitrip-text)]">
                      {activeDining.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--vitrip-muted)] tabular-nums">
                      {activeDining.priceRange} · {activeDining.walkingMinutes}{" "}
                      min a pé
                    </p>
                    {activeDining.specialty ? (
                      <p className="mt-1 text-xs text-[var(--vitrip-text)]">
                        {activeDining.specialty}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={handleCloseSheet}
                    aria-label="Fechar detalhes do pino"
                    className="vitrip-press flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full bg-[var(--vitrip-surface-subtle)] text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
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
                    className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-3 text-xs font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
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

      <p className="border-t border-[var(--vitrip-divider)] bg-[var(--vitrip-surface)] px-4 py-2 text-xs text-[var(--vitrip-muted)]">
        {interactive
          ? "Arraste ou dê zoom livremente. Toque em Travar rolagem para voltar à página."
          : "Toque nos pinos para detalhes ou use os filtros no topo para limpar o mapa."}
      </p>
    </div>
  );
}
