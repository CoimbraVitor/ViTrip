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
  Loader2,
  LocateFixed,
  Lock,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Utensils,
  X,
} from "lucide-react";
import {
  DINING_CATEGORY_LABELS,
  haversineDistanceKm,
  resolveRouteOrigin,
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
  destinationContext?: { city?: string; country?: string };
  onSelectAttraction?: (attractionId: string | null) => void;
  onAddHotelClick?: () => void;
}

function isValidCoord(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

type InspectedTarget =
  | { kind: "hotel" }
  | { kind: "attraction"; id: string }
  | { kind: "dining"; id: string };

const BED_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M12 4v6"/><path d="M2 18h20"/></svg>`;

const UTENSILS_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createHotelIcon(label: string, isActive: boolean, isDark: boolean) {
  const bg = isActive ? "#B84A27" : isDark ? "#F4EFE8" : "#1C1917";
  const fg = isActive ? "#FFFFFF" : isDark ? "#1C1917" : "#FFFFFF";
  const halo = isDark ? "#1C1A17" : "#FFFDF9";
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
      ? "#F4EFE8"
      : "#1C1917"
    : "#B84A27";
  const fg = isActive && isDark ? "#1C1917" : "#FFFFFF";
  const halo = isDark ? "#1C1A17" : "#FFFDF9";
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
      ? "#F4EFE8"
      : "#1C1917"
    : category === "must_try"
      ? "#A64B00"
      : category === "cost_benefit"
        ? "#2D5A4C"
        : "#5C554E";
  const fg = isActive && isDark ? "#1C1917" : "#FFFFFF";
  const halo = isDark ? "#1C1A17" : "#FFFDF9";
  const scale = isActive ? "transform:scale(1.14);" : "";
  return L.divIcon({
    className: "vitrip-map-pin vitrip-map-pin-icon vitrip-pin-dining",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${bg};color:${fg};outline:2px solid ${halo};box-shadow:0 2px 5px rgba(0,0,0,0.22);${scale}">${UTENSILS_SVG}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function createUserLocationIcon() {
  return L.divIcon({
    className: "vitrip-map-pin-icon vitrip-pin-user-gps",
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:26px;height:26px;">
      <span class="vitrip-gps-ring" style="position:absolute;inset:0;border-radius:9999px;background:rgba(0,122,255,0.34);"></span>
      <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:#007AFF;outline:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.24);"></span>
    </div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

const TILE_COMMON: L.TileLayerOptions = {
  keepBuffer: 4,
  updateWhenIdle: false,
  crossOrigin: true,
};

export default function TripDayMapClient({
  hotel,
  attractions,
  diningPins,
  selectedAttractionId,
  destinationContext,
  onSelectAttraction,
  onAddHotelClick,
}: TripDayMapProps) {
  const safeHotel = useMemo(
    () =>
      hotel && isValidCoord(hotel.latitude, hotel.longitude) ? hotel : null,
    [hotel]
  );
  const safeAttractions = useMemo(
    () => attractions.filter((a) => isValidCoord(a.latitude, a.longitude)),
    [attractions]
  );
  const safeDiningPins = useMemo(
    () => diningPins.filter((d) => isValidCoord(d.latitude, d.longitude)),
    [diningPins]
  );
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const lightTileRef = useRef<L.TileLayer | null>(null);
  const darkBaseTileRef = useRef<L.TileLayer | null>(null);
  const darkRefTileRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const boundsRef = useRef<L.LatLngBounds | null>(null);

  const [interactive, setInteractive] = useState(false);
  const [tilesLoading, setTilesLoading] = useState(true);
  const [darkFilterFallback, setDarkFilterFallback] = useState(false);
  const [localTarget, setLocalTarget] = useState<InspectedTarget | null>(null);

  // Independent layer visibility toggles
  const [showAttractions, setShowAttractions] = useState(true);
  const [showDining, setShowDining] = useState(true);
  const [showHotel, setShowHotel] = useState(true);

  // Dynamic route origin (GPS vs. Hotel)
  const [useHotelAsOrigin, setUseHotelAsOrigin] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<
    "idle" | "locating" | "granted" | "denied" | "unavailable"
  >("idle");
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  // Request browser geolocation when hotel reference isn't forced
  useEffect(() => {
    if (safeHotel && useHotelAsOrigin) return;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGpsStatus("unavailable");
      return;
    }

    let cancelled = false;
    setGpsStatus("locating");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled) return;
        setUserLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setGpsStatus("granted");
      },
      (err) => {
        if (cancelled) return;
        setUserLocation(null);
        setGpsStatus(err.code === 1 ? "denied" : "unavailable");
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60_000 }
    );

    return () => {
      cancelled = true;
    };
  }, [safeHotel, useHotelAsOrigin]);

  const referencePoint = useMemo(() => {
    if (safeAttractions.length > 0) {
      return {
        latitude: safeAttractions[0].latitude,
        longitude: safeAttractions[0].longitude,
      };
    }
    return safeHotel
      ? { latitude: safeHotel.latitude, longitude: safeHotel.longitude }
      : null;
  }, [safeAttractions, safeHotel]);

  const resolvedOrigin = useMemo(
    () =>
      resolveRouteOrigin({
        useHotelAsOrigin: Boolean(safeHotel) && useHotelAsOrigin,
        userLocation,
        gpsStatus,
        hotel: safeHotel,
        referencePoint,
        maxDistanceKm: 50,
      }),
    [useHotelAsOrigin, userLocation, gpsStatus, safeHotel, referencePoint]
  );

  const activeTarget = useMemo<InspectedTarget | null>(() => {
    if (localTarget) {
      if (localTarget.kind === "hotel" && safeHotel && showHotel) return localTarget;
      if (
        localTarget.kind === "dining" &&
        showDining &&
        safeDiningPins.some((d) => d.id === localTarget.id)
      ) {
        return localTarget;
      }
      if (
        localTarget.kind === "attraction" &&
        showAttractions &&
        safeAttractions.some((a) => a.id === localTarget.id)
      ) {
        return localTarget;
      }
    }
    if (
      showAttractions &&
      selectedAttractionId &&
      safeAttractions.some((a) => a.id === selectedAttractionId)
    ) {
      return { kind: "attraction", id: selectedAttractionId };
    }
    return null;
  }, [
    localTarget,
    safeHotel,
    safeAttractions,
    safeDiningPins,
    selectedAttractionId,
    showAttractions,
    showDining,
    showHotel,
  ]);

  const activeAttraction =
    activeTarget?.kind === "attraction"
      ? safeAttractions.find((a) => a.id === activeTarget.id) ?? null
      : null;

  const activeDining =
    activeTarget?.kind === "dining"
      ? safeDiningPins.find((d) => d.id === activeTarget.id) ?? null
      : null;

  const activeHotel = activeTarget?.kind === "hotel" ? safeHotel : null;

  const activeDistanceKm = useMemo(() => {
    if (!resolvedOrigin.origin) return null;
    const targetCoord = activeAttraction
      ? { lat: activeAttraction.latitude, lng: activeAttraction.longitude }
      : activeDining
        ? { lat: activeDining.latitude, lng: activeDining.longitude }
        : null;
    if (!targetCoord) return null;
    return Number(
      haversineDistanceKm(
        resolvedOrigin.origin.latitude,
        resolvedOrigin.origin.longitude,
        targetCoord.lat,
        targetCoord.lng
      ).toFixed(2)
    );
  }, [resolvedOrigin.origin, activeAttraction, activeDining]);

  const fitMapToDay = useCallback(() => {
    const map = mapRef.current;
    const bounds = boundsRef.current;
    if (!map || !bounds) return;
    map.invalidateSize({ animate: false });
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

  // Initialize Leaflet map + persistent tile layers once (never unmount map on theme change!)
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

    lightTileRef.current = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
      {
        ...TILE_COMMON,
        attribution:
          '&copy; <a href="https://www.esri.com/">Esri</a> &middot; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
        maxZoom: 19,
      }
    );

    darkBaseTileRef.current = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      {
        ...TILE_COMMON,
        attribution:
          '&copy; <a href="https://www.esri.com/">Esri</a> &middot; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
        maxNativeZoom: 16,
        maxZoom: 19,
      }
    );

    darkRefTileRef.current = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
      {
        ...TILE_COMMON,
        maxNativeZoom: 16,
        maxZoom: 19,
        opacity: 0.9,
      }
    );

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    resizeObserver?.observe(container);

    const rafId = requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      map.stop();
      map.remove();
      mapRef.current = null;
      lightTileRef.current = null;
      darkBaseTileRef.current = null;
      darkRefTileRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Swap ONLY the TileLayer on theme switch, with loading state + automatic dark fallback
  useEffect(() => {
    const map = mapRef.current;
    const lightLayer = lightTileRef.current;
    const darkBase = darkBaseTileRef.current;
    const darkRef = darkRefTileRef.current;
    if (!map || !lightLayer || !darkBase || !darkRef) return;

    let errorCount = 0;
    let stallTimer: ReturnType<typeof setTimeout> | null = null;

    const onLoad = () => {
      if (stallTimer) clearTimeout(stallTimer);
      setTilesLoading(false);
    };
    const onLoading = () => setTilesLoading(true);

    const activateFallbackFilter = () => {
      if (map.hasLayer(darkBase)) map.removeLayer(darkBase);
      if (map.hasLayer(darkRef)) map.removeLayer(darkRef);
      if (!map.hasLayer(lightLayer)) lightLayer.addTo(map);
      setDarkFilterFallback(true);
      setTilesLoading(false);
      map.invalidateSize({ animate: false });
    };

    const onDarkTileError = () => {
      errorCount += 1;
      if (errorCount >= 2) {
        activateFallbackFilter();
      }
    };

    setTilesLoading(true);

    if (isDark) {
      setDarkFilterFallback(false);
      if (map.hasLayer(lightLayer)) map.removeLayer(lightLayer);
      if (!map.hasLayer(darkBase)) darkBase.addTo(map);
      if (!map.hasLayer(darkRef)) darkRef.addTo(map);

      darkBase.on("load", onLoad);
      darkBase.on("loading", onLoading);
      darkBase.on("tileerror", onDarkTileError);

      // Guard against slow dark tile servers leaving an empty canvas
      stallTimer = setTimeout(() => {
        setTilesLoading(false);
      }, 3500);
    } else {
      setDarkFilterFallback(false);
      if (map.hasLayer(darkBase)) map.removeLayer(darkBase);
      if (map.hasLayer(darkRef)) map.removeLayer(darkRef);
      if (!map.hasLayer(lightLayer)) lightLayer.addTo(map);

      lightLayer.on("load", onLoad);
      lightLayer.on("loading", onLoading);

      stallTimer = setTimeout(() => {
        setTilesLoading(false);
      }, 2500);
    }

    map.invalidateSize({ animate: false });

    return () => {
      if (stallTimer) clearTimeout(stallTimer);
      lightLayer.off("load", onLoad);
      lightLayer.off("loading", onLoading);
      darkBase.off("load", onLoad);
      darkBase.off("loading", onLoading);
      darkBase.off("tileerror", onDarkTileError);
    };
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

  // Render clean pins only (zero polylines connecting markers) + GPS blue dot
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: Array<[number, number]> = [];

    const visibleHotel = showHotel ? safeHotel : null;
    const visibleAttractions = showAttractions ? safeAttractions : [];
    const visibleDining = showDining ? safeDiningPins : [];

    // Pulsing Apple Maps blue dot for user GPS location when near destination
    if (resolvedOrigin.mode === "gps" && resolvedOrigin.origin) {
      boundsPoints.push([
        resolvedOrigin.origin.latitude,
        resolvedOrigin.origin.longitude,
      ]);
      L.marker(
        [resolvedOrigin.origin.latitude, resolvedOrigin.origin.longitude],
        {
          icon: createUserLocationIcon(),
          zIndexOffset: 700,
          interactive: false,
        }
      ).addTo(group);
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
    safeHotel,
    safeAttractions,
    safeDiningPins,
    activeTarget,
    onSelectAttraction,
    showAttractions,
    showDining,
    showHotel,
    isDark,
    resolvedOrigin,
  ]);

  // Refit bounds when day or pins change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const points: Array<[number, number]> = [];
    if (resolvedOrigin.mode === "gps" && resolvedOrigin.origin) {
      points.push([
        resolvedOrigin.origin.latitude,
        resolvedOrigin.origin.longitude,
      ]);
    }
    if (safeHotel) points.push([safeHotel.latitude, safeHotel.longitude]);
    for (const attr of safeAttractions) points.push([attr.latitude, attr.longitude]);
    for (const food of safeDiningPins) points.push([food.latitude, food.longitude]);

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
  }, [
    safeHotel,
    safeAttractions,
    safeDiningPins,
    resolvedOrigin.mode,
    resolvedOrigin.origin,
  ]);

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
    <div
      data-dark-filter={darkFilterFallback ? "true" : "false"}
      className="vitrip-leaflet-shell vitrip-card overflow-hidden rounded-2xl"
    >
      {/* Top control bar: hotel origin toggle (ONLY if hotel exists) OR discreet no-hotel shortcut + mobile scroll lock */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--vitrip-divider)] bg-[var(--vitrip-surface)] px-4 py-2.5">
        <div className="min-w-0 flex-1 space-y-1">
          {safeHotel ? (
            <>
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--vitrip-text)]">
                <input
                  type="checkbox"
                  data-testid="map-origin-hotel-checkbox"
                  checked={useHotelAsOrigin}
                  onChange={(e) => setUseHotelAsOrigin(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--vitrip-accent)]"
                />
                <span>Não estou no local (usar hotel como referência)</span>
              </label>

              <p
                data-testid="map-origin-status"
                data-origin-mode={resolvedOrigin.mode}
                className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--vitrip-muted)]"
              >
                {resolvedOrigin.mode === "gps" ? (
                  <>
                    <Navigation
                      className="h-3 w-3 shrink-0 text-[#007AFF]"
                      aria-hidden="true"
                    />
                    <span>
                      Referência pela sua localização atual
                      {resolvedOrigin.distanceToDestinationKm !== null
                        ? ` (${resolvedOrigin.distanceToDestinationKm} km da 1ª parada)`
                        : ""}
                    </span>
                  </>
                ) : resolvedOrigin.fallbackNotice ? (
                  <span>
                    {resolvedOrigin.fallbackNotice} ({safeHotel.name})
                  </span>
                ) : (
                  <span>Hotel base: {safeHotel.name}</span>
                )}
              </p>
            </>
          ) : (
            <div
              data-testid="map-no-hotel-banner"
              className="flex flex-wrap items-center gap-x-3 gap-y-1.5"
            >
              <p
                data-testid="map-origin-status"
                data-origin-mode={resolvedOrigin.mode}
                className="flex items-center gap-1.5 text-xs font-medium text-[var(--vitrip-muted)]"
              >
                {resolvedOrigin.mode === "gps" ? (
                  <>
                    <Navigation
                      className="h-3.5 w-3.5 shrink-0 text-[#007AFF]"
                      aria-hidden="true"
                    />
                    <span>
                      Centralizado nas paradas e na sua localização
                    </span>
                  </>
                ) : (
                  <span>
                    Nenhum hotel cadastrado — mapa focado nas atrações do dia.
                  </span>
                )}
              </p>
              {onAddHotelClick ? (
                <button
                  type="button"
                  data-testid="map-add-hotel-shortcut"
                  onClick={onAddHotelClick}
                  className="vitrip-press inline-flex min-h-9 items-center gap-1 rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface-tint)] px-3 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
                >
                  + Adicionar hotel
                </button>
              ) : null}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setInteractive((v) => !v)}
          aria-pressed={interactive}
          className={`vitrip-press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold ${
            interactive
              ? "bg-[var(--vitrip-accent)] text-white hover:bg-[var(--vitrip-accent-hover)]"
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

      {/* Map canvas with floating layer chips, subtle loading pill, zoom controls, and bottom-sheet */}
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

        {/* Subtle non-blocking tile loading indicator */}
        {tilesLoading ? (
          <div
            data-testid="map-tiles-loading"
            className="vitrip-glass pointer-events-none absolute bottom-3 left-3 z-[950] inline-flex items-center gap-1.5 rounded-full border border-[var(--vitrip-border)] px-3 py-1.5 text-[11px] font-semibold text-[var(--vitrip-text)]"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--vitrip-accent-ink)]" />
            Carregando mapa…
          </div>
        ) : null}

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
            className={`vitrip-press pointer-events-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold tabular-nums shadow-[0_2px_8px_rgba(0,0,0,0.14)] ${
              showAttractions
                ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent)] text-white"
                : "vitrip-glass border-[var(--vitrip-border)] text-[var(--vitrip-muted)]"
            }`}
          >
            <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
            Atrações ({safeAttractions.length})
          </button>

          <button
            type="button"
            data-testid="map-layer-dining"
            aria-pressed={showDining}
            onClick={() => setShowDining((v) => !v)}
            className={`vitrip-press pointer-events-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold tabular-nums shadow-[0_2px_8px_rgba(0,0,0,0.14)] ${
              showDining
                ? "border-[#B94A00] bg-[#B94A00] text-white"
                : "vitrip-glass border-[var(--vitrip-border)] text-[var(--vitrip-muted)]"
            }`}
          >
            <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
            Restaurantes ({safeDiningPins.length})
          </button>

          {safeHotel ? (
            <button
              type="button"
              data-testid="map-layer-hotel"
              aria-pressed={showHotel}
              onClick={() => setShowHotel((v) => !v)}
              className={`vitrip-press pointer-events-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold shadow-[0_2px_8px_rgba(0,0,0,0.14)] ${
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
                      query: activeHotel.name,
                      city: destinationContext?.city,
                      country: destinationContext?.country,
                      latitude: activeHotel.latitude,
                      longitude: activeHotel.longitude,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-3 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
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
                      {activeDistanceKm !== null &&
                      (resolvedOrigin.mode === "gps" ||
                        (resolvedOrigin.mode === "hotel" && safeHotel))
                        ? ` · ${activeDistanceKm} km ${resolvedOrigin.mode === "gps" ? "de você" : "do hotel"}`
                        : ""}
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
                      query: activeAttraction.name,
                      city: destinationContext?.city,
                      country: destinationContext?.country,
                      latitude: activeAttraction.latitude,
                      longitude: activeAttraction.longitude,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-3 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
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
                    <p className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--vitrip-warning)] tabular-nums">
                      <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
                      {DINING_CATEGORY_LABELS[activeDining.category]}
                      {activeDistanceKm !== null
                        ? ` · ${activeDistanceKm} km`
                        : ""}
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
                      query: activeDining.name,
                      city: destinationContext?.city,
                      country: destinationContext?.country,
                      latitude: activeDining.latitude,
                      longitude: activeDining.longitude,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vitrip-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-3 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)]"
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

      {/* Discrete readable footer legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--vitrip-divider)] bg-[var(--vitrip-surface)] px-4 py-2 text-[11px] text-[var(--vitrip-muted)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--vitrip-accent)]" />
            Atrações
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#B94A00]" />
            Restaurantes
          </span>
          {safeHotel ? (
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#1D1D1F] dark:bg-[#F5F5F7]" />
              Hotel
            </span>
          ) : null}
          {resolvedOrigin.mode === "gps" ? (
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#007AFF]" />
              Você
            </span>
          ) : null}
        </div>
        <span>
          {interactive
            ? "Mapa livre para arrastar"
            : "Toque nos pinos para abrir"}
        </span>
      </div>
    </div>
  );
}
