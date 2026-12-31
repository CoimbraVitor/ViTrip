import L from "leaflet";
import type { DiningCategory } from "@/domain/itinerary";

const BED_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M12 4v6"/><path d="M2 18h20"/></svg>`;

const UTENSILS_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`;

const CHECK_SVG = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function truncateLabel(name: string, maxLen: number): string {
  const cleaned = name.trim().replace(/\s*\([^)]*\)\s*/g, " ").trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

export function createHotelIcon(
  hotelName: string,
  isActive: boolean,
  isDark: boolean
): L.DivIcon {
  const bg = isActive ? "#B12400" : isDark ? "#F9DCD6" : "#271814";
  const fg = isActive ? "#FFFFFF" : isDark ? "#1E100C" : "#FFFFFF";
  const halo = isDark ? "#271814" : "#FFFFFF";
  const label = isActive ? truncateLabel(hotelName, 18) : "Hotel";
  const scale = isActive ? "scale(1.06)" : "scale(1)";

  return L.divIcon({
    className: "vitrip-map-pin vitrip-map-pin-icon vitrip-pin-hotel",
    html: `<div style="transform:translate(-50%,-50%) ${scale};white-space:nowrap;display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 10px;border-radius:9999px;background:${bg};color:${fg};font-weight:700;font-size:11px;letter-spacing:-0.01em;outline:2px solid ${halo};box-shadow:0 4px 12px rgba(39,24,20,0.28);">${BED_SVG}<span>${escapeHtml(label)}</span></div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function createAttractionIcon(params: {
  orderIndex: number;
  name: string;
  isActive: boolean;
  isVisited: boolean;
  isDark: boolean;
  showLabel: boolean;
}): L.DivIcon {
  const { orderIndex, name, isActive, isVisited, isDark, showLabel } = params;
  const badgeBg = isVisited
    ? "#0F766E"
    : isActive
      ? isDark
        ? "#F9DCD6"
        : "#271814"
      : "#B12400";
  const badgeFg = isActive && isDark && !isVisited ? "#1E100C" : "#FFFFFF";
  const pillBg = isActive
    ? "#B12400"
    : isDark
      ? "rgba(39,24,20,0.96)"
      : "rgba(255,255,255,0.97)";
  const pillFg = isActive ? "#FFFFFF" : isDark ? "#F9DCD6" : "#271814";
  const pillBorder = isActive
    ? "#FFFFFF"
    : isDark
      ? "rgba(255,180,163,0.34)"
      : "#B12400";
  const scale = isActive ? "scale(1.07)" : "scale(1)";
  const badgeContent = isVisited ? CHECK_SVG : String(orderIndex);

  if (!showLabel && !isActive) {
    const halo = isDark ? "#271814" : "#FFFFFF";
    return L.divIcon({
      className: "vitrip-map-pin vitrip-map-pin-icon vitrip-pin-attraction",
      html: `<div style="transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${badgeBg};color:${badgeFg};font-weight:700;font-size:12px;font-variant-numeric:tabular-nums;outline:2px solid ${halo};box-shadow:0 4px 10px rgba(39,24,20,0.24);">${badgeContent}</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
  }

  const label = truncateLabel(name, isActive ? 22 : 15);
  return L.divIcon({
    className: "vitrip-map-pin vitrip-map-pin-icon vitrip-pin-attraction",
    html: `<div style="transform:translate(-50%,-50%) ${scale};white-space:nowrap;display:inline-flex;align-items:center;gap:5px;height:31px;padding:3px 10px 3px 4px;border-radius:9999px;background:${pillBg};color:${pillFg};border:1.5px solid ${pillBorder};box-shadow:0 4px 12px rgba(39,24,20,0.22);font-family:inherit;">
      <span style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:9999px;background:${isActive ? "rgba(255,255,255,0.24)" : badgeBg};color:${isActive ? "#FFFFFF" : badgeFg};font-weight:700;font-size:11px;font-variant-numeric:tabular-nums;flex-shrink:0;">${badgeContent}</span>
      <span style="font-size:11px;font-weight:700;letter-spacing:-0.01em;line-height:1;">${escapeHtml(label)}</span>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function createDiningIcon(
  category: DiningCategory,
  isActive: boolean,
  isDark: boolean
): L.DivIcon {
  const bg = isActive
    ? isDark
      ? "#F9DCD6"
      : "#271814"
    : category === "must_try"
      ? "#B12400"
      : category === "fine_dining"
        ? "#92400E"
        : category === "cost_benefit"
          ? "#005F9D"
          : "#0F766E";
  const fg = isActive && isDark ? "#1E100C" : "#FFFFFF";
  const halo = isDark ? "#271814" : "#FFFFFF";
  const scale = isActive ? "scale(1.14)" : "scale(1)";

  return L.divIcon({
    className: "vitrip-map-pin vitrip-map-pin-icon vitrip-pin-dining",
    html: `<div style="transform:translate(-50%,-50%) ${scale};display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9999px;background:${bg};color:${fg};outline:2px solid ${halo};box-shadow:0 3px 8px rgba(39,24,20,0.25);">${UTENSILS_SVG}</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: "vitrip-map-pin-icon vitrip-pin-user-gps",
    html: `<div style="transform:translate(-50%,-50%);position:relative;display:flex;align-items:center;justify-content:center;width:26px;height:26px;">
      <span class="vitrip-gps-ring" style="position:absolute;inset:0;border-radius:9999px;background:rgba(0,95,157,0.34);"></span>
      <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:#005F9D;outline:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.26);"></span>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}
