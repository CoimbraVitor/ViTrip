"use client";

import { useMemo, useState } from "react";
import { isoNumericToIso2, type PassportEntry } from "@/domain/passport";
import {
  WORLD_VIEWBOX_HEIGHT,
  WORLD_VIEWBOX_WIDTH,
  getWorldMapShapes,
} from "./world-map-geometry";

interface PassportWorldMapProps {
  visitedNumericIds: string[];
  entries: PassportEntry[];
}

export function PassportWorldMap({
  visitedNumericIds,
  entries,
}: PassportWorldMapProps) {
  const [selectedCode, setSelectedCode] = useState<string | null>(null);

  const visitedSet = useMemo(
    () => new Set(visitedNumericIds),
    [visitedNumericIds]
  );

  const includeAntarctica = visitedSet.has("010");
  const shapes = useMemo(
    () => getWorldMapShapes(includeAntarctica),
    [includeAntarctica]
  );

  const countrySummaryMap = useMemo(() => {
    const map = new Map<string, { name: string; cities: string[] }>();
    for (const entry of entries) {
      const existing = map.get(entry.countryCode);
      if (existing) {
        existing.cities.push(entry.city);
      } else {
        map.set(entry.countryCode, {
          name: entry.countryName,
          cities: [entry.city],
        });
      }
    }
    return map;
  }, [entries]);

  const activeInfo = selectedCode ? countrySummaryMap.get(selectedCode) : null;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--vitrip-divider)] bg-[var(--vitrip-surface-low)]">
      <svg
        viewBox={`0 0 ${WORLD_VIEWBOX_WIDTH} ${WORLD_VIEWBOX_HEIGHT}`}
        role="img"
        aria-label={
          visitedSet.size > 0
            ? `Mapa-múndi com ${visitedSet.size} países visitados destacados em terracota`
            : "Mapa-múndi do passaporte aguardando seus primeiros destinos"
        }
        className="block h-auto w-full select-none"
      >
        <g>
          {shapes.map((shape) => {
            const isVisited = visitedSet.has(shape.numericId);
            const iso2 = isVisited ? isoNumericToIso2(shape.numericId) : null;
            const isSelected = Boolean(iso2 && selectedCode === iso2);

            return (
              <path
                key={shape.numericId}
                d={shape.pathD}
                fill={
                  isVisited
                    ? isSelected
                      ? "var(--vitrip-accent-bright)"
                      : "var(--vitrip-accent)"
                    : "var(--vitrip-border)"
                }
                fillOpacity={isVisited ? 1 : 0.45}
                stroke="var(--vitrip-surface)"
                strokeWidth={isVisited ? 1.1 : 0.6}
                strokeLinejoin="round"
                onClick={
                  iso2
                    ? () =>
                        setSelectedCode((prev) => (prev === iso2 ? null : iso2))
                    : undefined
                }
                onMouseEnter={iso2 ? () => setSelectedCode(iso2) : undefined}
                onMouseLeave={iso2 ? () => setSelectedCode(null) : undefined}
                className={
                  isVisited
                    ? "cursor-pointer transition-colors duration-150"
                    : undefined
                }
              />
            );
          })}
        </g>
      </svg>

      {activeInfo ? (
        <div
          aria-live="polite"
          className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 flex justify-center sm:left-auto"
        >
          <div className="vitrip-glass-strong inline-flex max-w-full items-center gap-2 rounded-full border border-[var(--vitrip-border)] px-3 py-1 text-xs shadow-sm">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--vitrip-accent)]" />
            <span className="truncate font-bold text-[var(--vitrip-text)]">
              {activeInfo.name}
            </span>
            <span className="truncate text-[var(--vitrip-muted)]">
              {activeInfo.cities.slice(0, 3).join(", ")}
              {activeInfo.cities.length > 3
                ? ` +${activeInfo.cities.length - 3}`
                : ""}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
