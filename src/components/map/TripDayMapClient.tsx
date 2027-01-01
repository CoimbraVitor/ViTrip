"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  BedDouble,
  Check,
  ExternalLink,
  Hand,
  Loader2,
  LocateFixed,
  Lock,
  Minus,
  Navigation,
  Plus,
  Route,
  Utensils,
} from "lucide-react";
import {
  buildDayRouteCoordinates,
  buildGoogleMapsDayRouteUrl,
  computeDayRouteSummary,
  haversineDistanceKm,
  resolveRouteOrigin,
  type DiningCategory,
  type MapHotelPoint,
} from "@/domain/itinerary";
import {
  estimateWalkMinutes,
  formatDistanceKm,
  pluralize,
} from "@/domain/format";
import { useTheme } from "@/components/theme/ThemeProvider";
import {
  createAttractionIcon,
  createDiningIcon,
  createHotelIcon,
  createUserLocationIcon,
} from "./map-pins";
import { MapStopSheet } from "./MapStopSheet";

export interface MapAttractionPin {
  id: string;
  orderIndex: number;
  name: string;
  latitude: number;
  longitude: number;
  bestTimeToVisit: string;
  physicalEffortWarning: string | null;
  visited?: boolean;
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
  diningFilterActive?: boolean;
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

const CARTO_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &middot; &copy; <a href="https://carto.com/attributions">CARTO</a>';

const ESRI_ATTRIBUTION =
  '&copy; <a href="https://www.esri.com/">Esri</a> &middot; &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

type TileProviderId =
  | "carto-voyager"
  | "carto-dark-matter"
  | "esri-light"
  | "esri-dark"
  | "osm";

const TILE_COMMON: L.TileLayerOptions = {
  maxZoom: 19,
  keepBuffer: 4,
  updateWhenIdle: false,
  crossOrigin: true,
};

export default function TripDayMapClient({
  hotel,
  attractions,
  diningPins,
  selectedAttractionId,
  diningFilterActive = false,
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
    () =>
      attractions
        .filter((a) => isValidCoord(a.latitude, a.longitude))
        .sort((a, b) => a.orderIndex - b.orderIndex),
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
  const cartoLightTileRef = useRef<L.TileLayer | null>(null);
  const cartoDarkTileRef = useRef<L.TileLayer | null>(null);
  const esriLightTileRef = useRef<L.TileLayer | null>(null);
  const esriDarkBaseTileRef = useRef<L.TileLayer | null>(null);
  const esriDarkRefTileRef = useRef<L.TileLayer | null>(null);
  const osmFallbackTileRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const boundsRef = useRef<L.LatLngBounds | null>(null);

  const [interactive, setInteractive] = useState(false);
  const [tilesLoading, setTilesLoading] = useState(true);
  const [darkFilterFallback, setDarkFilterFallback] = useState(false);
  const [tileProvider, setTileProvider] = useState<TileProviderId>(
    isDark ? "carto-dark-matter" : "carto-voyager"
  );
  const [localTarget, setLocalTarget] = useState<InspectedTarget | null>(null);

  // Clean defaults: route & hotel ON, dining OFF until requested or filtered
  const [showRoute, setShowRoute] = useState(true);
  const [showDiningManual, setShowDiningManual] = useState(false);
  const [showHotel, setShowHotel] = useState(true);
  const showDining = showDiningManual || diningFilterActive;

  // Dynamic route origin: live GPS only (hotel is strictly a map landmark, never part of the route)
  const [gpsStatus, setGpsStatus] = useState<
    "idle" | "locating" | "granted" | "denied" | "unavailable"
  >("idle");
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  useEffect(() => {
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
  }, []);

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
        useHotelAsOrigin: false,
        userLocation,
        gpsStatus,
        hotel: safeHotel,
        referencePoint,
        maxDistanceKm: 50,
      }),
    [userLocation, gpsStatus, safeHotel, referencePoint]
  );

  // Route starts ONLY from live GPS when near destination — hotel is strictly a reference pin
  const liveGpsRouteOrigin = useMemo(() => {
    if (resolvedOrigin.mode === "gps" && resolvedOrigin.origin) {
      return {
        latitude: resolvedOrigin.origin.latitude,
        longitude: resolvedOrigin.origin.longitude,
      };
    }
    return null;
  }, [resolvedOrigin]);

  const routeSummary = useMemo(
    () => computeDayRouteSummary(liveGpsRouteOrigin, safeAttractions),
    [liveGpsRouteOrigin, safeAttractions]
  );

  const legByAttractionId = useMemo(
    () =>
      new globalThis.Map(
        routeSummary.legs.map((leg) => [leg.attractionId, leg])
      ),
    [routeSummary.legs]
  );

  const fullDayMapsUrl = useMemo(
    () =>
      buildGoogleMapsDayRouteUrl({
        userLocation: liveGpsRouteOrigin,
        attractions: safeAttractions,
        city: destinationContext?.city,
        country: destinationContext?.country,
      }),
    [liveGpsRouteOrigin, safeAttractions, destinationContext]
  );

  const activeTarget = useMemo<InspectedTarget | null>(() => {
    if (localTarget) {
      if (localTarget.kind === "hotel" && safeHotel && showHotel) {
        return localTarget;
      }
      if (
        localTarget.kind === "dining" &&
        showDining &&
        safeDiningPins.some((d) => d.id === localTarget.id)
      ) {
        return localTarget;
      }
      if (
        localTarget.kind === "attraction" &&
        safeAttractions.some((a) => a.id === localTarget.id)
      ) {
        return localTarget;
      }
    }
    if (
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
        paddingTopLeft: [48, 44],
        paddingBottomRight: [64, 52],
        maxZoom: 16,
        animate: false,
      });
    }
  }, []);

  const focusPoint = useCallback((lat: number, lng: number) => {
    const map = mapRef.current;
    if (!map) return;
    const targetZoom = Math.max(map.getZoom(), 15);
    map.setView([lat, lng], targetZoom, { animate: false });
  }, []);

  // Initialize Leaflet map + CartoDB Voyager / Dark Matter tiles with automatic Esri & OSM fallbacks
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
    map.attributionControl?.setPrefix(false);

    // Clear any inherited CSS sepia filter so CartoDB Voyager/Dark Matter render natively crisp
    const tilePane = map.getPane("tilePane");
    if (tilePane) {
      tilePane.style.filter = "none";
    }

    cartoLightTileRef.current = L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
      {
        ...TILE_COMMON,
        subdomains: "abcd",
        attribution: CARTO_ATTRIBUTION,
      }
    );

    cartoDarkTileRef.current = L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
      {
        ...TILE_COMMON,
        subdomains: "abcd",
        attribution: CARTO_ATTRIBUTION,
      }
    );

    esriLightTileRef.current = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      {
        ...TILE_COMMON,
        attribution: ESRI_ATTRIBUTION,
      }
    );

    esriDarkBaseTileRef.current = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      {
        ...TILE_COMMON,
        maxNativeZoom: 16,
        attribution: ESRI_ATTRIBUTION,
      }
    );

    esriDarkRefTileRef.current = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
      {
        ...TILE_COMMON,
        maxNativeZoom: 16,
        opacity: 0.92,
      }
    );

    osmFallbackTileRef.current = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        ...TILE_COMMON,
        attribution: OSM_ATTRIBUTION,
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
      cartoLightTileRef.current = null;
      cartoDarkTileRef.current = null;
      esriLightTileRef.current = null;
      esriDarkBaseTileRef.current = null;
      esriDarkRefTileRef.current = null;
      osmFallbackTileRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Keep tilePane filter clean (no sepia on CartoDB; apply dark inversion only on OSM dark fallback)
  useEffect(() => {
    const tilePane = mapRef.current?.getPane("tilePane");
    if (!tilePane) return;
    tilePane.style.filter = darkFilterFallback
      ? "invert(92%) hue-rotate(180deg) brightness(0.92) contrast(0.92)"
      : "none";
  }, [darkFilterFallback]);

  // Swap CartoDB Voyager / Dark Matter cleanly on theme switch with automatic Esri & OSM fallbacks
  useEffect(() => {
    const map = mapRef.current;
    const cartoLight = cartoLightTileRef.current;
    const cartoDark = cartoDarkTileRef.current;
    const esriLight = esriLightTileRef.current;
    const esriDarkBase = esriDarkBaseTileRef.current;
    const esriDarkRef = esriDarkRefTileRef.current;
    const osmFallback = osmFallbackTileRef.current;
    if (
      !map ||
      !cartoLight ||
      !cartoDark ||
      !esriLight ||
      !esriDarkBase ||
      !esriDarkRef ||
      !osmFallback
    ) {
      return;
    }

    let primaryErrors = 0;
    let secondaryErrors = 0;
    let stallTimer: ReturnType<typeof setTimeout> | null = null;

    const allTileLayers = [
      cartoLight,
      cartoDark,
      esriLight,
      esriDarkBase,
      esriDarkRef,
      osmFallback,
    ];
    for (const layer of allTileLayers) {
      if (map.hasLayer(layer)) map.removeLayer(layer);
    }

    const onLoad = () => {
      if (stallTimer) clearTimeout(stallTimer);
      setTilesLoading(false);
    };
    const onLoading = () => setTilesLoading(true);

    const onCartoLightError = () => {
      primaryErrors += 1;
      if (primaryErrors >= 2 && map.hasLayer(cartoLight)) {
        map.removeLayer(cartoLight);
        setTileProvider("esri-light");
        if (!map.hasLayer(esriLight)) esriLight.addTo(map);
        setTilesLoading(false);
      }
    };

    const onEsriLightError = () => {
      secondaryErrors += 1;
      if (secondaryErrors >= 2 && map.hasLayer(esriLight)) {
        map.removeLayer(esriLight);
        setTileProvider("osm");
        if (!map.hasLayer(osmFallback)) osmFallback.addTo(map);
        setTilesLoading(false);
      }
    };

    const onCartoDarkError = () => {
      primaryErrors += 1;
      if (primaryErrors >= 2 && map.hasLayer(cartoDark)) {
        map.removeLayer(cartoDark);
        setTileProvider("esri-dark");
        if (!map.hasLayer(esriDarkBase)) esriDarkBase.addTo(map);
        if (!map.hasLayer(esriDarkRef)) esriDarkRef.addTo(map);
        setTilesLoading(false);
      }
    };

    const onEsriDarkError = () => {
      secondaryErrors += 1;
      if (secondaryErrors >= 2) {
        if (map.hasLayer(esriDarkBase)) map.removeLayer(esriDarkBase);
        if (map.hasLayer(esriDarkRef)) map.removeLayer(esriDarkRef);
        setTileProvider("osm");
        setDarkFilterFallback(true);
        if (!map.hasLayer(osmFallback)) osmFallback.addTo(map);
        setTilesLoading(false);
      }
    };

    setDarkFilterFallback(false);
    setTilesLoading(true);

    if (isDark) {
      setTileProvider("carto-dark-matter");
      cartoDark.on("load", onLoad);
      cartoDark.on("loading", onLoading);
      cartoDark.on("tileerror", onCartoDarkError);
      esriDarkBase.on("load", onLoad);
      esriDarkBase.on("tileerror", onEsriDarkError);
      osmFallback.on("load", onLoad);
      cartoDark.addTo(map);
    } else {
      setTileProvider("carto-voyager");
      cartoLight.on("load", onLoad);
      cartoLight.on("loading", onLoading);
      cartoLight.on("tileerror", onCartoLightError);
      esriLight.on("load", onLoad);
      esriLight.on("tileerror", onEsriLightError);
      osmFallback.on("load", onLoad);
      cartoLight.addTo(map);
    }

    stallTimer = setTimeout(() => setTilesLoading(false), 3200);
    map.invalidateSize({ animate: false });

    return () => {
      if (stallTimer) clearTimeout(stallTimer);
      cartoLight.off("load", onLoad);
      cartoLight.off("loading", onLoading);
      cartoLight.off("tileerror", onCartoLightError);
      cartoDark.off("load", onLoad);
      cartoDark.off("loading", onLoading);
      cartoDark.off("tileerror", onCartoDarkError);
      esriLight.off("load", onLoad);
      esriLight.off("tileerror", onEsriLightError);
      esriDarkBase.off("load", onLoad);
      esriDarkBase.off("tileerror", onEsriDarkError);
      osmFallback.off("load", onLoad);
    };
  }, [isDark]);

  // Toggle mobile scroll safety vs map pan/zoom
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (interactive) {
      map.dragging.enable();
      map.touchZoom.enable();
      map.scrollWheelZoom.enable();
    } else {
      map.dragging.disable();
      map.touchZoom.disable();
      map.scrollWheelZoom.disable();
    }
  }, [interactive]);

  // Render editorial markers + subtle dashed route
  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();
    const boundsPoints: Array<[number, number]> = [];
    const showLabels = safeAttractions.length <= 6;

    // 1. Subtle dashed editorial route line (live GPS if nearby -> unvisited stops only; never hotel)
    if (showRoute && safeAttractions.length > 0) {
      const routeCoords = buildDayRouteCoordinates(
        liveGpsRouteOrigin,
        safeAttractions
      );
      if (routeCoords.length >= 2) {
        L.polyline(routeCoords, {
          color: isDark ? "#FD5832" : "#B12400",
          weight: 3,
          opacity: isDark ? 0.85 : 0.78,
          dashArray: "6 6",
          lineCap: "round",
          lineJoin: "round",
          interactive: false,
        }).addTo(group);
      }
    }

    // 2. GPS live dot when user is near destination
    if (resolvedOrigin.mode === "gps" && resolvedOrigin.origin) {
      boundsPoints.push([
        resolvedOrigin.origin.latitude,
        resolvedOrigin.origin.longitude,
      ]);
      L.marker(
        [resolvedOrigin.origin.latitude, resolvedOrigin.origin.longitude],
        {
          icon: createUserLocationIcon(),
          zIndexOffset: 750,
          interactive: false,
        }
      ).addTo(group);
    }

    // 3. Hotel marker
    if (safeHotel && showHotel) {
      boundsPoints.push([safeHotel.latitude, safeHotel.longitude]);
      const isActive = activeTarget?.kind === "hotel";
      const hotelMarker = L.marker([safeHotel.latitude, safeHotel.longitude], {
        icon: createHotelIcon(safeHotel.name, isActive, isDark),
        zIndexOffset: isActive ? 720 : 520,
      }).addTo(group);

      hotelMarker.on("click", () => {
        setLocalTarget({ kind: "hotel" });
        onSelectAttraction?.(null);
      });
    }

    // 4. Labeled attraction markers
    for (const attr of safeAttractions) {
      boundsPoints.push([attr.latitude, attr.longitude]);
      const isActive =
        activeTarget?.kind === "attraction" && activeTarget.id === attr.id;
      const marker = L.marker([attr.latitude, attr.longitude], {
        icon: createAttractionIcon({
          orderIndex: attr.orderIndex,
          name: attr.name,
          isActive,
          isVisited: Boolean(attr.visited),
          isDark,
          showLabel: showLabels,
        }),
        zIndexOffset: isActive ? 760 : 420 + attr.orderIndex,
      }).addTo(group);

      marker.on("click", () => {
        setLocalTarget({ kind: "attraction", id: attr.id });
        onSelectAttraction?.(attr.id);
      });
    }

    // 5. Optional dining pins (only when toggled ON or filtered)
    if (showDining) {
      for (const food of safeDiningPins) {
        boundsPoints.push([food.latitude, food.longitude]);
        const isActive =
          activeTarget?.kind === "dining" && activeTarget.id === food.id;
        const foodMarker = L.marker([food.latitude, food.longitude], {
          icon: createDiningIcon(food.category, isActive, isDark),
          zIndexOffset: isActive ? 700 : 200,
        }).addTo(group);

        foodMarker.on("click", () => {
          setLocalTarget({ kind: "dining", id: food.id });
        });
      }
    }

    boundsRef.current =
      boundsPoints.length > 0 ? L.latLngBounds(boundsPoints) : null;
  }, [
    safeHotel,
    safeAttractions,
    safeDiningPins,
    activeTarget,
    onSelectAttraction,
    showRoute,
    showDining,
    showHotel,
    isDark,
    resolvedOrigin,
    liveGpsRouteOrigin,
  ]);

  // Refit bounds when day or visible pins change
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
    if (safeHotel && showHotel) {
      points.push([safeHotel.latitude, safeHotel.longitude]);
    }
    for (const attr of safeAttractions) {
      points.push([attr.latitude, attr.longitude]);
    }
    if (showDining) {
      for (const food of safeDiningPins) {
        points.push([food.latitude, food.longitude]);
      }
    }

    if (points.length === 1) {
      boundsRef.current = L.latLngBounds(points);
      map.setView(points[0], 15, { animate: false });
    } else if (points.length > 1) {
      const nextBounds = L.latLngBounds(points);
      boundsRef.current = nextBounds;
      map.fitBounds(nextBounds, {
        paddingTopLeft: [48, 44],
        paddingBottomRight: [64, 52],
        maxZoom: 16,
        animate: false,
      });
    }
  }, [
    safeHotel,
    safeAttractions,
    safeDiningPins,
    showHotel,
    showDining,
    resolvedOrigin.mode,
    resolvedOrigin.origin,
  ]);

  function handleSelectStopFromRail(attr: MapAttractionPin) {
    setLocalTarget({ kind: "attraction", id: attr.id });
    onSelectAttraction?.(attr.id);
    focusPoint(attr.latitude, attr.longitude);
  }

  function handleSelectHotelFromRail() {
    if (!safeHotel) return;
    setShowHotel(true);
    setLocalTarget({ kind: "hotel" });
    onSelectAttraction?.(null);
    focusPoint(safeHotel.latitude, safeHotel.longitude);
  }

  function handleCloseSheet() {
    setLocalTarget(null);
    onSelectAttraction?.(null);
  }

  const walkMin = estimateWalkMinutes(routeSummary.totalKm);
  const visitedCount = safeAttractions.length - routeSummary.pendingCount;

  return (
    <section
      aria-label="Mapa e trajeto do dia"
      data-dark-filter={darkFilterFallback ? "true" : "false"}
      data-tile-provider={tileProvider}
      className="vitrip-leaflet-shell vitrip-card overflow-hidden rounded-none border-x-0 lg:rounded-2xl lg:border-x"
    >
      {/* Clean Top Route Bar (outside map canvas — zero overlap with pins) */}
      <div className="border-b border-[var(--vitrip-divider)] bg-[var(--vitrip-surface)] px-4 py-3.5 sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-[var(--vitrip-text)] tabular-nums">
              {routeSummary.pendingCount === 0 && safeAttractions.length > 0 ? (
                <span className="text-[var(--vitrip-success)]">
                  Todas as {pluralize(safeAttractions.length, "parada concluída", "paradas concluídas")}
                </span>
              ) : (
                <>
                  <span>
                    {visitedCount > 0
                      ? `${pluralize(routeSummary.pendingCount, "parada restante", "paradas restantes")} de ${safeAttractions.length}`
                      : pluralize(safeAttractions.length, "parada", "paradas")}
                  </span>
                  {routeSummary.totalKm > 0 ? (
                    <>
                      <span aria-hidden="true" className="text-[var(--vitrip-muted)]">
                        ·
                      </span>
                      <span>~{formatDistanceKm(routeSummary.totalKm)} entre paradas</span>
                      <span aria-hidden="true" className="text-[var(--vitrip-muted)]">
                        ·
                      </span>
                      <span className="font-medium text-[var(--vitrip-muted)]">
                        {routeSummary.totalKm <= 8
                          ? `~${walkMin} min a pé`
                          : "melhor com transporte"}
                      </span>
                    </>
                  ) : null}
                </>
              )}
            </div>

            <p
              data-testid="map-origin-status"
              data-origin-mode={resolvedOrigin.mode}
              className="mt-0.5 text-xs text-[var(--vitrip-muted)]"
            >
              {resolvedOrigin.mode === "gps" ? (
                <span className="inline-flex items-center gap-1">
                  <Navigation
                    className="h-3 w-3 shrink-0 text-[#007AFF]"
                    aria-hidden="true"
                  />
                  Rota parte da sua localização atual
                </span>
              ) : (
                <span>
                  Rota no Google Maps parte da sua localização atual
                  {safeHotel ? ` · ${safeHotel.name} apenas como referência` : ""}
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {fullDayMapsUrl ? (
              <a
                href={fullDayMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="map-open-day-route-btn"
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--vitrip-accent)] px-4 text-xs font-bold text-white shadow-sm hover:bg-[var(--vitrip-accent-hover)]"
              >
                <Route className="h-3.5 w-3.5" aria-hidden="true" />
                Rota no Maps
                <ExternalLink className="h-3 w-3 opacity-85" aria-hidden="true" />
              </a>
            ) : null}

            <button
              type="button"
              onClick={() => setInteractive((v) => !v)}
              aria-pressed={interactive}
              className={`vitrip-press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold ${
                interactive
                  ? "bg-[var(--vitrip-secondary)] text-white"
                  : "border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-low)] text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
              }`}
            >
              {interactive ? (
                <>
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Travar mapa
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
        </div>

        {/* Compact Map Layer Toggles (shared cleanly across mobile and desktop) */}
        <div
          role="group"
          aria-label="Camadas do mapa"
          className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--vitrip-divider)] pt-2.5"
        >
          <button
            type="button"
            data-testid="map-layer-route"
            aria-pressed={showRoute}
            onClick={() => setShowRoute((v) => !v)}
            className={`vitrip-press inline-flex min-h-9 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold ${
              showRoute
                ? "border-[var(--vitrip-accent)] bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]"
                : "border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-muted)]"
            }`}
          >
            <Route className="h-3 w-3" aria-hidden="true" />
            Trajeto
          </button>

          <button
            type="button"
            data-testid="map-layer-dining"
            aria-pressed={showDining}
            onClick={() => setShowDiningManual((v) => !v)}
            className={`vitrip-press inline-flex min-h-9 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold tabular-nums ${
              showDining
                ? "border-[var(--vitrip-warning)] bg-[var(--vitrip-warning-bg)] text-[var(--vitrip-warning)]"
                : "border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] text-[var(--vitrip-muted)]"
            }`}
          >
            <Utensils className="h-3 w-3" aria-hidden="true" />
            Restaurantes ({safeDiningPins.length})
          </button>

          {safeHotel ? (
            <button
              type="button"
              data-testid="map-layer-hotel"
              aria-pressed={showHotel}
              onClick={() => setShowHotel((v) => !v)}
              className={`vitrip-press inline-flex min-h-9 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold ${
                showHotel
                  ? "border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] text-[var(--vitrip-text)]"
                  : "border-[var(--vitrip-border)] bg-transparent text-[var(--vitrip-muted)]"
              }`}
            >
              <BedDouble className="h-3 w-3" aria-hidden="true" />
              Hotel
            </button>
          ) : onAddHotelClick ? (
            <button
              type="button"
              data-testid="map-add-hotel-shortcut"
              onClick={onAddHotelClick}
              className="vitrip-press inline-flex min-h-9 items-center gap-1 rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-2.5 text-xs font-semibold text-[var(--vitrip-accent-ink)]"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              Hotel
            </button>
          ) : null}
        </div>
      </div>

      {/* Main Editorial Split: Map Canvas + Desktop Interactive Day Stop Sequence Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(270px,0.85fr)]">
        {/* Left: Clean Cartographic Canvas */}
        <div className="relative isolate">
          <div
            ref={containerRef}
            data-testid="vitrip-leaflet-map"
            data-interactive={interactive ? "true" : "false"}
            data-map-theme={isDark ? "dark" : "light"}
            data-tile-provider={tileProvider}
            style={{
              touchAction: interactive ? "none" : "pan-y",
            }}
            className="relative z-0 h-[380px] w-full sm:h-[430px] lg:h-[460px]"
          />

          {tilesLoading ? (
            <div
              data-testid="map-tiles-loading"
              className="vitrip-glass pointer-events-none absolute bottom-5 left-3 z-[950] inline-flex items-center gap-1.5 rounded-full border border-[var(--vitrip-border)] px-3 py-1.5 text-xs font-semibold text-[var(--vitrip-text)] lg:bottom-3"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--vitrip-accent-ink)]" />
              Carregando mapa…
            </div>
          ) : null}

          {/* Minimal floating zoom & recenter stack */}
          <div
            className="vitrip-glass absolute top-3 right-3 z-[1000] flex flex-col overflow-hidden rounded-xl border border-[var(--vitrip-border)] shadow-[0_2px_10px_rgba(28,25,23,0.14)]"
            role="group"
            aria-label="Controles de zoom do mapa"
          >
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn(1, { animate: false })}
              aria-label="Aproximar mapa"
              className="vitrip-press flex min-h-11 min-w-11 items-center justify-center border-b border-[var(--vitrip-divider)] text-[var(--vitrip-text)] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut(1, { animate: false })}
              aria-label="Afastar mapa"
              className="vitrip-press flex min-h-11 min-w-11 items-center justify-center border-b border-[var(--vitrip-divider)] text-[var(--vitrip-text)] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={fitMapToDay}
              aria-label="Centralizar rota do dia"
              className="vitrip-press flex min-h-11 min-w-11 items-center justify-center text-[var(--vitrip-accent-ink)] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
            >
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <MapStopSheet
            activeHotel={activeHotel}
            activeAttraction={activeAttraction}
            activeDining={activeDining}
            activeDistanceKm={activeDistanceKm}
            resolvedOrigin={resolvedOrigin}
            hasSafeHotel={Boolean(safeHotel)}
            destinationContext={destinationContext}
            onClose={handleCloseSheet}
          />
        </div>

        {/* Desktop Interactive Stop Rail (hidden on mobile < lg to avoid duplicating the bottom sheet) */}
        <aside
          aria-label="Sequência de paradas no mapa"
          className="hidden lg:flex lg:max-h-[460px] lg:flex-col lg:border-l lg:border-[var(--vitrip-divider)] lg:bg-[var(--vitrip-surface-tint)]"
        >
          {/* Clickable Ordered Stop List */}
          <ol
            data-testid="map-stop-rail"
            className="flex-1 divide-y divide-[var(--vitrip-divider)] overflow-y-auto px-2 py-1"
          >
            {safeHotel ? (
              <li>
                <button
                  type="button"
                  onClick={handleSelectHotelFromRail}
                  className={`vitrip-press flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left ${
                    activeTarget?.kind === "hotel"
                      ? "bg-[var(--vitrip-surface)] ring-1 ring-[var(--vitrip-accent)]"
                      : "hover:bg-[var(--vitrip-surface)]"
                  }`}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--vitrip-text)] text-[var(--vitrip-surface)]">
                    <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[var(--vitrip-text)]">
                      {safeHotel.name}
                    </p>
                    <p className="text-xs text-[var(--vitrip-muted)]">
                      Referência no mapa · Hotel
                    </p>
                  </div>
                </button>
              </li>
            ) : (
              <li
                data-testid="map-no-hotel-banner"
                className="flex items-center justify-between gap-2 px-2.5 py-2"
              >
                <span className="text-xs text-[var(--vitrip-muted)]">
                  Sem hotel definido
                </span>
                {onAddHotelClick ? (
                  <button
                    type="button"
                    onClick={onAddHotelClick}
                    className="vitrip-press min-h-9 rounded-lg border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-2.5 text-xs font-semibold text-[var(--vitrip-accent-ink)]"
                  >
                    + Hotel
                  </button>
                ) : null}
              </li>
            )}

            {safeAttractions.map((attr) => {
              const isSelected =
                activeTarget?.kind === "attraction" &&
                activeTarget.id === attr.id;
              const isVisited = Boolean(attr.visited);
              const leg = legByAttractionId.get(attr.id);
              const pendingPos = routeSummary.legs.findIndex(
                (l) => l.attractionId === attr.id
              );
              const legLabel = isVisited
                ? "Concluída · fora da rota"
                : leg?.distanceFromPrevKm !== null &&
                    leg?.distanceFromPrevKm !== undefined
                  ? pendingPos === 0 && liveGpsRouteOrigin
                    ? `${formatDistanceKm(leg.distanceFromPrevKm)} de você`
                    : `${formatDistanceKm(leg.distanceFromPrevKm)} da anterior`
                  : pendingPos === 0
                    ? "1ª parada da rota"
                    : null;

              return (
                <li key={attr.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectStopFromRail(attr)}
                    className={`vitrip-press flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left ${
                      isSelected
                        ? "bg-[var(--vitrip-surface)] ring-1 ring-[var(--vitrip-accent)]"
                        : "hover:bg-[var(--vitrip-surface)]"
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white tabular-nums ${
                        isVisited
                          ? "bg-[var(--vitrip-secondary)]"
                          : isSelected
                            ? "bg-[var(--vitrip-text)] text-[var(--vitrip-surface)]"
                            : "bg-[var(--vitrip-accent)]"
                      }`}
                    >
                      {isVisited ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        attr.orderIndex
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-xs font-semibold ${
                          isVisited
                            ? "text-[var(--vitrip-muted)] line-through"
                            : "text-[var(--vitrip-text)]"
                        }`}
                      >
                        {attr.name}
                      </p>
                      <p className="truncate text-xs text-[var(--vitrip-muted)] tabular-nums">
                        {[attr.bestTimeToVisit, legLabel]
                          .filter(Boolean)
                          .join(" · ") || "Toque para focar"}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </section>
  );
}
