import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import worldAtlasRaw from "world-atlas/countries-110m.json";

export interface WorldCountryShape {
  numericId: string;
  name: string;
  pathD: string;
  rings: Array<Array<[number, number]>>;
}

export interface CountryOutlineShape {
  pathD: string;
  rings: Array<Array<[number, number]>>;
}

interface RawGeoFeature {
  id?: string | number;
  properties?: { name?: string };
  geometry:
    | { type: "Polygon"; coordinates: number[][][] }
    | { type: "MultiPolygon"; coordinates: number[][][][] }
    | null;
}

export const WORLD_VIEWBOX_WIDTH = 960;
export const WORLD_VIEWBOX_HEIGHT = 460;

/**
 * Projects [lon, lat] onto the editorial world canvas (960x460).
 * Uses a mild latitude compression (sin-blended) so high-latitude lands
 * stay balanced and continents fill the card cleanly.
 */
function projectWorldPoint(
  lon: number,
  lat: number,
  width: number,
  height: number,
  includeAntarctica: boolean
): [number, number] {
  const minLat = includeAntarctica ? -85 : -58;
  const maxLat = 83;
  const clampedLat = Math.max(minLat, Math.min(maxLat, lat));

  // Mild Robinson-style horizontal convergence near poles
  const latRad = (clampedLat * Math.PI) / 180;
  const lonScale = 0.72 + 0.28 * Math.cos(latRad);
  const x = width * 0.5 + ((lon / 180) * (width * 0.485)) * lonScale;

  // Slightly compressed vertical mapping
  const normY = (maxLat - clampedLat) / (maxLat - minLat);
  const y = 10 + normY * (height - 20);
  return [x, y];
}

function ringsToSvgPath(
  rings: Array<Array<[number, number]>>,
  jumpThreshold?: number
): string {
  const segments: string[] = [];
  for (const ring of rings) {
    if (ring.length < 3) continue;
    let d = "";
    for (let i = 0; i < ring.length; i += 1) {
      const [x, y] = ring[i];
      const rx = Math.round(x * 10) / 10;
      const ry = Math.round(y * 10) / 10;
      if (i === 0) {
        d += `M${rx},${ry}`;
      } else {
        const prev = ring[i - 1];
        if (jumpThreshold && Math.abs(x - prev[0]) > jumpThreshold) {
          d += `M${rx},${ry}`;
        } else {
          d += `L${rx},${ry}`;
        }
      }
    }
    d += "Z";
    segments.push(d);
  }
  return segments.join(" ");
}

function extractRawFeatures(): RawGeoFeature[] {
  const topo = worldAtlasRaw as unknown as Topology<{
    countries: GeometryCollection<{ name?: string }>;
  }>;
  const geo = feature(topo, topo.objects.countries) as unknown as {
    features: RawGeoFeature[];
  };
  return geo.features ?? [];
}

let cachedWorldNoAntarctica: WorldCountryShape[] | null = null;
let cachedWorldWithAntarctica: WorldCountryShape[] | null = null;
let cachedRawFeatures: RawGeoFeature[] | null = null;

function getRawFeatures(): RawGeoFeature[] {
  if (!cachedRawFeatures) {
    cachedRawFeatures = extractRawFeatures();
  }
  return cachedRawFeatures;
}

export function getWorldMapShapes(
  includeAntarctica = false
): WorldCountryShape[] {
  if (!includeAntarctica && cachedWorldNoAntarctica) {
    return cachedWorldNoAntarctica;
  }
  if (includeAntarctica && cachedWorldWithAntarctica) {
    return cachedWorldWithAntarctica;
  }

  const shapes: WorldCountryShape[] = [];
  for (const feat of getRawFeatures()) {
    if (!feat.geometry || feat.id === undefined || feat.id === null) continue;
    const numericId = String(feat.id).padStart(3, "0");
    if (!includeAntarctica && numericId === "010") continue;

    const rawPolygons =
      feat.geometry.type === "Polygon"
        ? [feat.geometry.coordinates]
        : feat.geometry.coordinates;

    const rings: Array<Array<[number, number]>> = [];
    for (const poly of rawPolygons) {
      const outerRing = poly[0];
      if (!outerRing || outerRing.length < 3) continue;
      rings.push(
        outerRing.map(([lon, lat]) =>
          projectWorldPoint(
            lon,
            lat,
            WORLD_VIEWBOX_WIDTH,
            WORLD_VIEWBOX_HEIGHT,
            includeAntarctica
          )
        )
      );
    }

    if (rings.length === 0) continue;
    shapes.push({
      numericId,
      name: feat.properties?.name ?? "",
      rings,
      pathD: ringsToSvgPath(rings, WORLD_VIEWBOX_WIDTH * 0.45),
    });
  }

  if (includeAntarctica) {
    cachedWorldWithAntarctica = shapes;
  } else {
    cachedWorldNoAntarctica = shapes;
  }

  return shapes;
}

function polygonBboxStats(ring: number[][]) {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const [lon, lat] of ring) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  const width = Math.max(0.01, maxLon - minLon);
  const height = Math.max(0.01, maxLat - minLat);
  return {
    minLon,
    maxLon,
    minLat,
    maxLat,
    cx: (minLon + maxLon) / 2,
    cy: (minLat + maxLat) / 2,
    area: width * height,
  };
}

/**
 * Builds a centered, aspect-corrected silhouette outline of a single country
 * for the Strava-style "Última viagem" transparent sticker.
 * Automatically filters distant overseas territories (e.g. French Guiana for France)
 * so the main country contour stays bold and unmistakable.
 */
export function getCountryOutlineShape(
  numericId: string,
  boxWidth: number,
  boxHeight: number,
  padding = 14
): CountryOutlineShape | null {
  const targetId = String(numericId).padStart(3, "0");
  const feat = getRawFeatures().find(
    (f) => f.id !== undefined && String(f.id).padStart(3, "0") === targetId
  );
  if (!feat?.geometry) return null;

  const rawPolygons =
    feat.geometry.type === "Polygon"
      ? [feat.geometry.coordinates]
      : feat.geometry.coordinates;

  const outerRings = rawPolygons
    .map((poly) => poly[0])
    .filter((ring): ring is number[][] => Boolean(ring && ring.length >= 3));

  if (outerRings.length === 0) return null;

  // Identify primary landmass by bounding area to drop far-flung overseas territories
  const ringStats = outerRings.map((ring) => ({
    ring,
    stats: polygonBboxStats(ring),
  }));
  ringStats.sort((a, b) => b.stats.area - a.stats.area);
  const primary = ringStats[0].stats;

  // Keep polygons near the primary landmass (e.g. Sicily/Sardinia for IT, islands for JP/GR)
  const maxDistanceDeg = Math.max(
    18,
    Math.hypot(primary.maxLon - primary.minLon, primary.maxLat - primary.minLat) *
      1.35
  );
  const keptRings = ringStats
    .filter(({ stats }) => {
      const dist = Math.hypot(stats.cx - primary.cx, stats.cy - primary.cy);
      // Avoid antimeridian split distortion for wide countries
      const crossesAntimeridian = stats.maxLon - stats.minLon > 180;
      return !crossesAntimeridian && dist <= maxDistanceDeg;
    })
    .map((item) => item.ring);

  const usableRings = keptRings.length > 0 ? keptRings : [ringStats[0].ring];

  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const ring of usableRings) {
    for (const [lon, lat] of ring) {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  }

  const meanLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const lonCos = Math.max(0.25, Math.cos(meanLatRad));

  const geoWidth = Math.max(0.1, (maxLon - minLon) * lonCos);
  const geoHeight = Math.max(0.1, maxLat - minLat);

  const innerW = Math.max(10, boxWidth - padding * 2);
  const innerH = Math.max(10, boxHeight - padding * 2);
  const scale = Math.min(innerW / geoWidth, innerH / geoHeight);

  const drawnW = geoWidth * scale;
  const drawnH = geoHeight * scale;
  const offsetX = (boxWidth - drawnW) / 2;
  const offsetY = (boxHeight - drawnH) / 2;

  const projectedRings = usableRings.map((ring) =>
    ring.map(([lon, lat]): [number, number] => [
      offsetX + (lon - minLon) * lonCos * scale,
      offsetY + (maxLat - lat) * scale,
    ])
  );

  return {
    rings: projectedRings,
    pathD: ringsToSvgPath(projectedRings),
  };
}
