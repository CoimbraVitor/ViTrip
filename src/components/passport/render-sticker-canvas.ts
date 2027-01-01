"use client";

import {
  iso2ToIsoNumeric,
  type PassportCountryGroup,
  type PassportSummary,
} from "@/domain/passport";
import {
  WORLD_VIEWBOX_WIDTH,
  getCountryOutlineShape,
  getWorldMapShapes,
} from "./world-map-geometry";

export type StickerMode = "country" | "world";
export type StickerInk = "terracota" | "white";

export const STICKER_WIDTH = 1080;
export const STICKER_HEIGHT = 1920;

function drawPinoMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  ink: StickerInk
) {
  // Pino viewBox is 36 x 42
  const scale = size / 42;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Pin silhouette
  ctx.beginPath();
  ctx.moveTo(18, 2);
  ctx.bezierCurveTo(9.716, 2, 3, 8.716, 3, 17);
  ctx.bezierCurveTo(3, 26.8, 14.4, 37.6, 17.2, 40.1);
  ctx.bezierCurveTo(17.65, 40.5, 18.35, 40.5, 18.8, 40.1);
  ctx.bezierCurveTo(21.6, 37.6, 33, 26.8, 33, 17);
  ctx.bezierCurveTo(33, 8.716, 26.284, 2, 18, 2);
  ctx.closePath();
  ctx.fillStyle = ink === "terracota" ? "#FD5832" : "#FFFFFF";
  ctx.fill();

  // Eyes & smile
  const faceColor = ink === "terracota" ? "#FFFFFF" : "#271814";
  ctx.fillStyle = faceColor;
  ctx.beginPath();
  ctx.arc(13.5, 15.5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(22.5, 15.5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(14.2, 20.5);
  ctx.bezierCurveTo(15.2, 22.1, 16.6, 22.8, 18, 22.8);
  ctx.bezierCurveTo(19.4, 22.8, 20.8, 22.1, 21.8, 20.5);
  ctx.strokeStyle = faceColor;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.stroke();

  ctx.restore();
}

function drawRings(
  ctx: CanvasRenderingContext2D,
  rings: Array<Array<[number, number]>>,
  offsetX: number,
  offsetY: number,
  scaleX: number,
  scaleY: number,
  jumpThreshold?: number
) {
  ctx.beginPath();
  for (const ring of rings) {
    if (ring.length < 3) continue;
    for (let i = 0; i < ring.length; i += 1) {
      const x = offsetX + ring[i][0] * scaleX;
      const y = offsetY + ring[i][1] * scaleY;
      if (i === 0) {
        ctx.moveTo(x, y);
      } else if (
        jumpThreshold &&
        Math.abs(ring[i][0] - ring[i - 1][0]) > jumpThreshold
      ) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.closePath();
  }
}

function fitTextLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 3 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1).trimEnd();
  }
  return `${trimmed}...`;
}

function resolveCanvasFontFamilies(): { display: string; sans: string } {
  if (typeof window === "undefined") {
    return {
      display: "Rubik, system-ui, sans-serif",
      sans: "Plus Jakarta Sans, system-ui, sans-serif",
    };
  }
  const style = window.getComputedStyle(document.body);
  const displayVar = style.getPropertyValue("--font-display").trim();
  const sansVar = style.getPropertyValue("--font-sans").trim();
  return {
    display: displayVar
      ? `${displayVar}, Rubik, system-ui, sans-serif`
      : "Rubik, system-ui, sans-serif",
    sans: sansVar
      ? `${sansVar}, Plus Jakarta Sans, system-ui, sans-serif`
      : "Plus Jakarta Sans, system-ui, sans-serif",
  };
}

/**
 * Renders a 1080x1920 100% transparent Strava-style sticker onto an offscreen canvas
 * and returns it as an image Blob. Zero background fill, zero box, zero border, zero photo.
 */
export async function renderTransparentStickerBlob(params: {
  summary: PassportSummary;
  mode: StickerMode;
  ink: StickerInk;
  selectedCountry?: PassportCountryGroup | null;
  eyebrowLabel?: string;
}): Promise<Blob> {
  const { summary, mode, ink, selectedCountry, eyebrowLabel } = params;

  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement("canvas");
  canvas.width = STICKER_WIDTH;
  canvas.height = STICKER_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Não foi possível preparar a imagem do adesivo.");
  }

  // Strictly transparent alpha canvas
  ctx.clearRect(0, 0, STICKER_WIDTH, STICKER_HEIGHT);

  const { display, sans } = resolveCanvasFontFamilies();
  const accentStroke = ink === "terracota" ? "#FD5832" : "#FFFFFF";
  const accentFill =
    ink === "terracota"
      ? "rgba(253, 88, 50, 0.24)"
      : "rgba(255, 255, 255, 0.16)";
  const solidAccent = ink === "terracota" ? "#FD5832" : "#FFFFFF";

  ctx.shadowColor = "rgba(0, 0, 0, 0.52)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 5;

  const targetCountry = selectedCountry
    ? {
        countryCode: selectedCountry.countryCode,
        countryName: selectedCountry.countryName,
        cities: selectedCountry.cities,
        citiesCount: selectedCountry.cities.length,
        dateLabel: selectedCountry.latestDateLabel,
      }
    : summary.latestTrip
      ? {
          countryCode: summary.latestTrip.countryCode,
          countryName: summary.latestTrip.countryName,
          cities: summary.latestTrip.cities,
          citiesCount: summary.latestTrip.citiesCount,
          dateLabel: "",
        }
      : null;

  const effectiveMode: StickerMode =
    mode === "country" && targetCountry ? "country" : "world";

  if (effectiveMode === "country" && targetCountry) {
    const leftX = 96;
    const topY = 340;
    const resolvedEyebrow =
      eyebrowLabel?.trim() || targetCountry.dateLabel || "Passaporte";

    // Metric 1: Selected destination country + cities
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(255, 255, 255, 0.90)";
    ctx.font = `600 32px ${sans}`;
    ctx.fillText(resolvedEyebrow, leftX, topY);

    ctx.fillStyle = "#FFFFFF";
    const countryFontSize = targetCountry.countryName.length > 14 ? 54 : 68;
    ctx.font = `800 ${countryFontSize}px ${display}`;
    ctx.fillText(
      fitTextLine(ctx, targetCountry.countryName, 440),
      leftX,
      topY + 42
    );

    const extraCities = Math.max(0, targetCountry.cities.length - 3);
    const baseCities = targetCountry.cities.slice(0, 3).join(" · ");
    const citiesLabel =
      extraCities > 0 ? `${baseCities} +${extraCities}` : baseCities;
    if (citiesLabel) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      ctx.font = `600 28px ${sans}`;
      ctx.fillText(
        fitTextLine(ctx, citiesLabel, 440),
        leftX,
        topY + 48 + countryFontSize + 6
      );
    }

    // Metric 2: Cities count in selected country
    const m2Y = topY + 215;
    ctx.fillStyle = "rgba(255, 255, 255, 0.90)";
    ctx.font = `600 32px ${sans}`;
    ctx.fillText("Cidades", leftX, m2Y);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 84px ${display}`;
    ctx.fillText(String(targetCountry.citiesCount), leftX, m2Y + 42);

    // Metric 3: Total countries visited
    const m3Y = m2Y + 176;
    ctx.fillStyle = "rgba(255, 255, 255, 0.90)";
    ctx.font = `600 32px ${sans}`;
    ctx.fillText("Países visitados", leftX, m3Y);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 84px ${display}`;
    ctx.fillText(String(summary.metrics.countriesCount), leftX, m3Y + 42);

    // Right: Real country contour from world-atlas
    const numericId = iso2ToIsoNumeric(targetCountry.countryCode);
    const outlineBoxW = 440;
    const outlineBoxH = 480;
    const outlineX = 556;
    const outlineY = topY + 20;

    if (numericId) {
      const outline = getCountryOutlineShape(
        numericId,
        outlineBoxW,
        outlineBoxH,
        24
      );
      if (outline) {
        ctx.save();
        drawRings(ctx, outline.rings, outlineX, outlineY, 1, 1);
        ctx.fillStyle = accentFill;
        ctx.fill();
        ctx.strokeStyle = accentStroke;
        ctx.lineWidth = 9;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.restore();
      }
    }

    // Bottom left of sticker block: Pino + VITRIP mark
    const brandY = m3Y + 206;
    drawPinoMark(ctx, leftX, brandY, 64, ink);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `900 50px ${display}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("VITRIP", leftX + 74, brandY + 32);
  } else {
    // Mode: Mapa completo
    const centerX = STICKER_WIDTH / 2;
    const brandY = 300;

    // Centered brand mark: Pino + VITRIP
    ctx.font = `900 50px ${display}`;
    const wordWidth = ctx.measureText("VITRIP").width;
    const markSize = 62;
    const gap = 18;
    const totalBrandW = markSize * (36 / 42) + gap + wordWidth;
    const brandStartX = centerX - totalBrandW / 2;

    drawPinoMark(ctx, brandStartX, brandY, markSize, ink);
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(
      "VITRIP",
      brandStartX + markSize * (36 / 42) + gap,
      brandY + markSize / 2
    );

    // Centered 3 metrics row
    const statsY = brandY + 110;
    const cols = [
      { label: "Países", value: String(summary.metrics.countriesCount), x: 240 },
      { label: "Cidades", value: String(summary.metrics.citiesCount), x: 540 },
      {
        label: "Do mundo",
        value: summary.metrics.worldPercentLabel,
        x: 840,
      },
    ];

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const col of cols) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      ctx.font = `600 32px ${sans}`;
      ctx.fillText(col.label, col.x, statsY);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `800 72px ${display}`;
      ctx.fillText(col.value, col.x, statsY + 42);
    }

    // Full vector world map
    const visitedSet = new Set(summary.visitedNumericIds);
    const includeAntarctica = visitedSet.has("010");
    const shapes = getWorldMapShapes(includeAntarctica);

    const mapW = 980;
    const mapScale = mapW / WORLD_VIEWBOX_WIDTH;
    const mapX = (STICKER_WIDTH - mapW) / 2;
    const mapY = statsY + 178;

    // Pass 1: unvisited countries
    ctx.save();
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 3;
    for (const shape of shapes) {
      if (visitedSet.has(shape.numericId)) continue;
      drawRings(
        ctx,
        shape.rings,
        mapX,
        mapY,
        mapScale,
        mapScale,
        WORLD_VIEWBOX_WIDTH * 0.45
      );
      ctx.fillStyle = "rgba(255, 255, 255, 0.30)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.48)";
      ctx.lineWidth = 1.6;
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    // Pass 2: visited countries highlighted cleanly on top
    ctx.shadowBlur = 20;
    for (const shape of shapes) {
      if (!visitedSet.has(shape.numericId)) continue;
      drawRings(
        ctx,
        shape.rings,
        mapX,
        mapY,
        mapScale,
        mapScale,
        WORLD_VIEWBOX_WIDTH * 0.45
      );
      ctx.fillStyle = solidAccent;
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
    ctx.restore();
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Não foi possível gerar o adesivo transparente."));
          return;
        }
        resolve(blob);
      },
      "image/png"
    );
  });
}
