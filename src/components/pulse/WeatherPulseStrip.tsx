"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ChevronDown,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  Loader2,
  MapPin,
  Search,
  Sun,
  X,
} from "lucide-react";
import {
  QUICK_WEATHER_CITIES,
  type LiveWeatherSpot,
  type WeatherLocationTarget,
} from "@/domain/travel-pulse";
import {
  PlaceAutocomplete,
  type PlacePick,
} from "@/components/ui/PlaceAutocomplete";

const MANUAL_WEATHER_STORAGE_KEY = "vitrip.manual_weather_spot.v1";
const STALE_MANUAL_MS = 30 * 60 * 1000;

function WeatherSpotIcon({ code }: { code: number }) {
  const cls = "h-4 w-4 shrink-0 text-[var(--vitrip-accent-ink)]";
  if (code === 0) return <Sun className={cls} aria-hidden="true" />;
  if (code <= 3) return <CloudSun className={cls} aria-hidden="true" />;
  if (code <= 48) return <CloudFog className={cls} aria-hidden="true" />;
  if (code <= 57) return <CloudDrizzle className={cls} aria-hidden="true" />;
  if (code <= 67 || (code >= 80 && code <= 82)) {
    return <CloudRain className={cls} aria-hidden="true" />;
  }
  if (code <= 77) return <CloudSnow className={cls} aria-hidden="true" />;
  if (code >= 95) return <CloudLightning className={cls} aria-hidden="true" />;
  return <Cloud className={cls} aria-hidden="true" />;
}

interface WeatherPulseStripProps {
  initialSpots: LiveWeatherSpot[];
  mode: "trip" | "world";
  title?: string;
}

export function WeatherPulseStrip({
  initialSpots,
  mode,
  title,
}: WeatherPulseStripProps) {
  const [manualSpot, setManualSpot] = useState<LiveWeatherSpot | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [queryText, setQueryText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const heading =
    title ??
    (mode === "trip"
      ? initialSpots.length > 1
        ? "Clima nos seus destinos"
        : "Clima no destino da viagem"
      : "Clima pelo mundo");

  // Restore saved manual city from localStorage (and silently refresh if stale > 30 min)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(MANUAL_WEATHER_STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as LiveWeatherSpot;
      if (
        !saved ||
        typeof saved.name !== "string" ||
        typeof saved.latitude !== "number" ||
        typeof saved.longitude !== "number"
      ) {
        return;
      }
      setManualSpot(saved);

      const ageMs = Date.now() - Date.parse(saved.fetchedAt ?? "");
      if (Number.isNaN(ageMs) || ageMs > STALE_MANUAL_MS) {
        const qs = new URLSearchParams({
          lat: String(saved.latitude),
          lon: String(saved.longitude),
          name: saved.name,
          country: saved.country ?? "",
        });
        fetch(`/api/weather?${qs.toString()}`, { cache: "no-store" })
          .then((res) => (res.ok ? res.json() : null))
          .then((data: { ok?: boolean; spot?: LiveWeatherSpot } | null) => {
            if (data?.ok && data.spot) {
              setManualSpot(data.spot);
              window.localStorage.setItem(
                MANUAL_WEATHER_STORAGE_KEY,
                JSON.stringify(data.spot)
              );
            }
          })
          .catch(() => {
            // Keep cached spot silently if offline
          });
      }
    } catch {
      // Ignore malformed storage
    }
  }, []);

  async function lookupWeather(qs: URLSearchParams) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/weather?${qs.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        spot?: LiveWeatherSpot;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.spot) {
        setError(
          data.error ?? "Não foi possível consultar o clima desse local."
        );
        return;
      }
      setManualSpot(data.spot);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          MANUAL_WEATHER_STORAGE_KEY,
          JSON.stringify(data.spot)
        );
      }
      setQueryText("");
      setPickerOpen(false);
      setExpanded(true);
    } catch {
      setError("Falha de conexão ao consultar previsão do tempo.");
    } finally {
      setLoading(false);
    }
  }

  function handleSelectPlace(place: PlacePick) {
    const qs = new URLSearchParams({
      lat: String(place.latitude),
      lon: String(place.longitude),
      name: place.city || place.primaryText,
      country: place.country || "",
    });
    void lookupWeather(qs);
  }

  function handleSelectQuickCity(city: WeatherLocationTarget) {
    const qs = new URLSearchParams({
      name: city.name,
      country: city.country,
    });
    if (city.latitude !== null && city.longitude !== null) {
      qs.set("lat", String(city.latitude));
      qs.set("lon", String(city.longitude));
    } else {
      qs.set("q", `${city.name}, ${city.country}`);
    }
    void lookupWeather(qs);
  }

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = queryText.trim();
    if (cleaned.length < 2) {
      setError("Digite pelo menos 2 letras para buscar uma cidade.");
      return;
    }
    const qs = new URLSearchParams({ q: cleaned });
    void lookupWeather(qs);
  }

  function handleClearManual() {
    setManualSpot(null);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(MANUAL_WEATHER_STORAGE_KEY);
    }
  }

  // Merge manual spot first, preserving all trip spots and trimming world backfill to keep a clean 4-card grid
  const visibleSpots: LiveWeatherSpot[] = manualSpot
    ? (() => {
        const rest = initialSpots.filter(
          (s) => s.name.toLowerCase() !== manualSpot.name.toLowerCase()
        );
        const tripsOnly = rest.filter((s) => s.kind === "trip");
        const worldOnly = rest.filter((s) => s.kind !== "trip");
        const neededWorld = Math.max(0, 4 - 1 - tripsOnly.length);
        return [manualSpot, ...tripsOnly, ...worldOnly.slice(0, neededWorld)];
      })()
    : initialSpots;

  const gridClass =
    visibleSpots.length === 1
      ? "grid-cols-1 sm:grid-cols-2"
      : visibleSpots.length === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : visibleSpots.length === 3
          ? "grid-cols-1 sm:grid-cols-3"
          : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";

  return (
    <section
      aria-label={heading}
      data-testid="weather-pulse-strip"
      className="vitrip-card relative max-w-full overflow-hidden rounded-[20px] px-4 py-2 sm:px-5"
    >
      {/* Compact 1-row header — stays quiet on mobile, expands on demand */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          data-testid="weather-expand-toggle-btn"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="vitrip-press flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"
        >
          <CloudSun
            className="h-4 w-4 shrink-0 text-[var(--vitrip-secondary)]"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="shrink-0 font-sans text-xs font-bold tracking-tight text-[var(--vitrip-text)]">
                {heading}
              </h2>
              {!expanded && visibleSpots.length > 0 ? (
                <div className="font-mono-spec flex min-w-0 items-center gap-1.5 overflow-hidden text-xs text-[var(--vitrip-muted)]">
                  {visibleSpots.slice(0, 3).map((s, i) => (
                    <span
                      key={s.id}
                      data-testid={
                        s.kind === "manual" ? "weather-spot-manual" : undefined
                      }
                      className={`truncate ${i >= 2 ? "hidden sm:inline" : ""}`}
                    >
                      {i > 0 ? "· " : ""}
                      <strong className="font-medium text-[var(--vitrip-text)]">
                        {s.name}
                      </strong>{" "}
                      {s.currentTemp}°
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[var(--vitrip-muted)] transition-transform duration-200 ${
              expanded ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          data-testid="weather-manual-toggle-btn"
          aria-expanded={pickerOpen}
          onClick={() => {
            setPickerOpen((prev) => {
              const next = !prev;
              if (next) setExpanded(true);
              return next;
            });
            setError(null);
          }}
          className="vitrip-press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] px-3 text-xs font-semibold text-[var(--vitrip-accent-ink)] hover:bg-[var(--vitrip-surface-subtle)]"
        >
          {pickerOpen ? (
            <>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Fechar</span>
            </>
          ) : (
            <>
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Outro local</span>
            </>
          )}
        </button>
      </div>

      {pickerOpen ? (
        <div
          data-testid="weather-manual-picker"
          className="mt-3 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] p-3"
        >
          <form
            onSubmit={handleManualSubmit}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <label htmlFor="weather-manual-city" className="sr-only">
                Buscar cidade para consultar clima
              </label>
              <PlaceAutocomplete
                id="weather-manual-city"
                name="weatherCity"
                mode="city"
                value={queryText}
                onChange={(val) => {
                  setQueryText(val);
                  if (error) setError(null);
                }}
                onSelect={handleSelectPlace}
                placeholder="Ex.: Roma, Orlando, Buenos Aires…"
                disabled={loading}
                testId="weather-city-autocomplete"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              aria-busy={loading}
              data-testid="weather-manual-submit-btn"
              className="vitrip-press inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--vitrip-accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {loading ? "Buscando…" : "Ver clima"}
            </button>
          </form>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-[var(--vitrip-muted)]">
              Rápido:
            </span>
            {QUICK_WEATHER_CITIES.map((city) => (
              <button
                key={city.id}
                type="button"
                disabled={loading}
                onClick={() => handleSelectQuickCity(city)}
                className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] px-3 text-xs font-semibold text-[var(--vitrip-text)] hover:border-[var(--vitrip-accent-ink)] hover:text-[var(--vitrip-accent-ink)] disabled:opacity-50"
              >
                {city.name}
              </button>
            ))}
          </div>

          {error ? (
            <p
              role="alert"
              className="mt-2 text-xs font-medium text-[var(--vitrip-danger)]"
            >
              {error}
            </p>
          ) : null}
        </div>
      ) : null}

      {expanded ? (
        visibleSpots.length > 0 ? (
          <ul className={`mt-3 grid gap-2.5 pb-1 ${gridClass}`}>
            {visibleSpots.map((spot) => {
              const isManual = spot.kind === "manual";
              const cardInner = (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold text-[var(--vitrip-text)]">
                          {spot.name}
                        </p>
                        {isManual ? (
                          <span className="shrink-0 rounded-full bg-[var(--vitrip-accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                            Manual
                          </span>
                        ) : spot.kind === "trip" ? (
                          <span className="shrink-0 rounded-full bg-[var(--vitrip-accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--vitrip-accent-ink)]">
                            Viagem
                          </span>
                        ) : null}
                      </div>
                      {spot.country ? (
                        <p className="truncate text-xs text-[var(--vitrip-muted)]">
                          {spot.country}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <WeatherSpotIcon code={spot.weatherCode} />
                      {isManual ? (
                        <button
                          type="button"
                          onClick={handleClearManual}
                          aria-label={`Remover clima de ${spot.name}`}
                          data-testid="weather-manual-clear-btn"
                          className="vitrip-press -mr-2 -mt-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)] hover:text-[var(--vitrip-text)]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-2 flex items-baseline justify-between gap-2 tabular-nums">
                    <span className="text-lg font-semibold tracking-tight text-[var(--vitrip-text)]">
                      {spot.currentTemp}°C
                    </span>
                    <span className="truncate text-xs font-medium text-[var(--vitrip-muted)]">
                      {spot.label}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-2 text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
                    <span>
                      {spot.tempMin}° / {spot.tempMax}°
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <Droplets
                        className="h-3 w-3 text-[var(--vitrip-accent-ink)]"
                        aria-hidden="true"
                      />
                      {spot.rainProb}%
                    </span>
                  </div>
                </>
              );

              return (
                <li
                  key={spot.id}
                  data-testid={
                    isManual ? "weather-spot-manual" : `weather-spot-${spot.id}`
                  }
                  className={`rounded-xl border px-3 py-2.5 transition-[border-color] duration-150 ${
                    isManual
                      ? "border-[var(--vitrip-accent-ink)] bg-[var(--vitrip-surface)]"
                      : "border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)]"
                  }`}
                >
                  {spot.kind === "trip" && spot.tripId ? (
                    <Link
                      href={`/trips/${spot.tripId}`}
                      prefetch={true}
                      className="block focus-visible:rounded-lg"
                    >
                      {cardInner}
                    </Link>
                  ) : (
                    cardInner
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2.5 pb-1 text-xs text-[var(--vitrip-muted)]">
            Previsão temporariamente indisponível — clique em{" "}
            <strong>Outro local</strong> para consultar uma cidade.
          </p>
        )
      ) : null}
    </section>
  );
}
