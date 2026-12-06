"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Hand, Lock } from "lucide-react";
import {
  buildDayRouteCoordinates,
  DINING_CATEGORY_LABELS,
  type DiningCategory,
  type MapHotelPoint,
} from "@/domain/itinerary";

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
  onSelectAttraction?: (attractionId: string) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createHotelIcon(label: string) {
  return L.divIcon({
    className: "vitrip-map-pin",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:10px;background:#0F4C5C;color:#FFFFFF;font-weight:800;font-size:12px;border:2.5px solid #FFFFFF;box-shadow:0 2px 8px rgba(15,23,42,0.35);">H${escapeHtml(label)}</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function createAttractionIcon(orderIndex: number, isActive: boolean) {
  const bg = isActive ? "#C2510E" : "#0F4C5C";
  const scale = isActive ? "transform:scale(1.12);" : "";
  return L.divIcon({
    className: "vitrip-map-pin",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:9999px;background:${bg};color:#FFFFFF;font-weight:800;font-size:13px;border:2.5px solid #FFFFFF;box-shadow:0 2px 8px rgba(15,23,42,0.35);${scale}">${orderIndex}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

const DINING_BADGE_SHORT: Record<DiningCategory, string> = {
  fast_food: "FF",
  cost_benefit: "CB",
  must_try: "★",
};

function createDiningIcon(category: DiningCategory) {
  const bg =
    category === "must_try"
      ? "#C2510E"
      : category === "cost_benefit"
        ? "#0F766E"
        : "#334155";
  return L.divIcon({
    className: "vitrip-map-pin",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:8px;background:${bg};color:#FFFFFF;font-weight:800;font-size:11px;border:2px solid #FFFFFF;box-shadow:0 2px 6px rgba(15,23,42,0.3);">${DINING_BADGE_SHORT[category]}</div>`,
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
  const [interactive, setInteractive] = useState(false);

  // Initialize Leaflet map once on client mount
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [38.7117, -9.1369],
      zoom: 14,
      scrollWheelZoom: false,
      dragging: false,
      touchZoom: false,
      doubleClickZoom: true,
      zoomAnimation: false,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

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

  // Render hotel pin, numbered attractions, route polyline, and filtered dining pins
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: Array<[number, number]> = [];

    const routeCoords = buildDayRouteCoordinates(hotel, attractions);
    if (routeCoords.length >= 2) {
      L.polyline(routeCoords, {
        color: "#0F4C5C",
        weight: 3.5,
        opacity: 0.85,
        dashArray: "7 7",
      }).addTo(group);
    }

    if (hotel) {
      boundsPoints.push([hotel.latitude, hotel.longitude]);
      L.marker([hotel.latitude, hotel.longitude], {
        icon: createHotelIcon(hotel.optionLabel),
        zIndexOffset: 300,
      })
        .bindPopup(
          `<div style="font-family:system-ui,sans-serif;min-width:160px;">
            <strong style="color:#0F4C5C;">Hotel (Opção ${escapeHtml(hotel.optionLabel)})</strong><br/>
            <span style="font-weight:700;color:#0F172A;">${escapeHtml(hotel.name)}</span>
            ${hotel.address ? `<div style="font-size:12px;color:#475569;margin-top:2px;">${escapeHtml(hotel.address)}</div>` : ""}
          </div>`
        )
        .addTo(group);
    }

    for (const attr of attractions) {
      boundsPoints.push([attr.latitude, attr.longitude]);
      const isActive = attr.id === selectedAttractionId;
      const marker = L.marker([attr.latitude, attr.longitude], {
        icon: createAttractionIcon(attr.orderIndex, isActive),
        zIndexOffset: isActive ? 500 : 200,
      })
        .bindPopup(
          `<div style="font-family:system-ui,sans-serif;min-width:170px;">
            <strong style="color:#0F4C5C;">Parada #${attr.orderIndex}</strong><br/>
            <span style="font-weight:700;color:#0F172A;">${escapeHtml(attr.name)}</span>
            ${attr.bestTimeToVisit ? `<div style="font-size:12px;color:#475569;margin-top:2px;">Melhor horário: ${escapeHtml(attr.bestTimeToVisit)}</div>` : ""}
          </div>`
        )
        .addTo(group);

      marker.on("click", () => {
        onSelectAttraction?.(attr.id);
      });
    }

    for (const food of diningPins) {
      boundsPoints.push([food.latitude, food.longitude]);
      L.marker([food.latitude, food.longitude], {
        icon: createDiningIcon(food.category),
        zIndexOffset: 100,
      })
        .bindPopup(
          `<div style="font-family:system-ui,sans-serif;min-width:160px;">
            <strong style="color:#C2510E;">${escapeHtml(DINING_CATEGORY_LABELS[food.category])}</strong><br/>
            <span style="font-weight:700;color:#0F172A;">${escapeHtml(food.name)}</span>
            <div style="font-size:12px;color:#475569;margin-top:2px;">${escapeHtml(food.priceRange)} • ${food.walkingMinutes} min a pé</div>
            ${food.specialty ? `<div style="font-size:12px;color:#0F172A;margin-top:3px;">${escapeHtml(food.specialty)}</div>` : ""}
          </div>`
        )
        .addTo(group);
    }

    if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 15, { animate: false });
    } else if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), {
        padding: [36, 36],
        maxZoom: 16,
        animate: false,
      });
    }
  }, [hotel, attractions, diningPins, selectedAttractionId, onSelectAttraction]);

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs">
      {/* Legend & Mobile Scroll Lock Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8F9FA] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#0F172A]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3.5 w-3.5 rounded bg-[#0F4C5C]" />
            Hotel
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3.5 w-3.5 rounded-full bg-[#0F4C5C]" />
            Rota ({attractions.length})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3.5 w-3.5 rounded bg-[#C2510E]" />
            Onde comer ({diningPins.length})
          </span>
        </div>

        <button
          type="button"
          onClick={() => setInteractive((v) => !v)}
          aria-pressed={interactive}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
            interactive
              ? "bg-[#C2510E] text-white hover:bg-[#A3420A]"
              : "border border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F8F9FA]"
          }`}
        >
          {interactive ? (
            <>
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Travar rolagem
            </>
          ) : (
            <>
              <Hand className="h-3.5 w-3.5 text-[#0F4C5C]" aria-hidden="true" />
              Mover mapa
            </>
          )}
        </button>
      </div>

      {/* Controlled-height map canvas with touch-action pan-y when locked */}
      <div
        ref={containerRef}
        data-testid="vitrip-leaflet-map"
        data-interactive={interactive ? "true" : "false"}
        style={{
          height: "320px",
          width: "100%",
          touchAction: interactive ? "none" : "pan-y",
        }}
        className="relative z-0 w-full bg-[#E2E8F0]"
      />

      <p className="border-t border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-2 text-xs text-[#475569]">
        {interactive
          ? "Mapa destravado: arraste para explorar. Toque em 'Travar rolagem' para deslizar a página livremente."
          : "Rolagem mobile livre ativada. Toque nos pinos para ver detalhes ou em 'Mover mapa' para arrastar."}
      </p>
    </div>
  );
}
