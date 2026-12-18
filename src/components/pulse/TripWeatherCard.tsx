import {
  AlertTriangle,
  ChevronDown,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Droplets,
  Sun,
} from "lucide-react";
import {
  formatPulseTimestamp,
  formatShortForecastDay,
  type TripWeatherSnapshot,
} from "@/domain/travel-pulse";

function WeatherConditionIcon({ code }: { code: number }) {
  const cls = "h-4 w-4 shrink-0 text-[var(--vitrip-accent-ink)]";
  if (code === 0) return <Sun className={cls} aria-hidden="true" />;
  if (code <= 3) return <Cloud className={cls} aria-hidden="true" />;
  if (code <= 48) return <CloudFog className={cls} aria-hidden="true" />;
  if (code <= 57) return <CloudDrizzle className={cls} aria-hidden="true" />;
  if (code <= 67 || (code >= 80 && code <= 82)) {
    return <CloudRain className={cls} aria-hidden="true" />;
  }
  if (code <= 77) return <CloudSnow className={cls} aria-hidden="true" />;
  if (code >= 95) return <CloudLightning className={cls} aria-hidden="true" />;
  return <Cloud className={cls} aria-hidden="true" />;
}

interface TripWeatherCardProps {
  weather: TripWeatherSnapshot;
}

export function TripWeatherCard({ weather }: TripWeatherCardProps) {
  if (weather.dailyForecast.length === 0 && !weather.summaryText) {
    return null;
  }

  const updatedLabel = formatPulseTimestamp(weather.fetchedAt);
  const firstDay = weather.dailyForecast[0];

  return (
    <details
      data-testid="trip-weather-card"
      className="vitrip-disclosure vitrip-card group rounded-2xl px-4 py-2.5 sm:px-5"
    >
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          {firstDay ? <WeatherConditionIcon code={firstDay.weatherCode} /> : null}
          <span
            id="trip-weather-heading"
            className="text-xs font-semibold tracking-tight text-[var(--vitrip-text)]"
          >
            Previsão · {weather.destination}
          </span>
          {firstDay ? (
            <span className="text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
              {firstDay.tempMin}°–{firstDay.tempMax}°C · {firstDay.label}
            </span>
          ) : null}
          {weather.hasSevereWeather ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--vitrip-warning)]">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Atenção
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {updatedLabel ? (
            <span className="hidden text-xs font-medium text-[var(--vitrip-muted)] tabular-nums sm:inline">
              Open-Meteo · {updatedLabel}
            </span>
          ) : null}
          <ChevronDown
            className="h-4 w-4 text-[var(--vitrip-muted)] transition-transform duration-200 group-open:rotate-180"
            aria-hidden="true"
          />
        </div>
      </summary>

      <div className="mt-3 border-t border-[var(--vitrip-divider)] pt-3 pb-1.5">
        {weather.dailyForecast.length > 0 ? (
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {weather.dailyForecast.slice(0, 8).map((day) => (
              <li
                key={day.date}
                className="rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] px-3 py-2.5"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold capitalize text-[var(--vitrip-text)] tabular-nums">
                    {formatShortForecastDay(day.date)}
                  </span>
                  <WeatherConditionIcon code={day.weatherCode} />
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[var(--vitrip-text)] tabular-nums">
                  {day.tempMin}° – {day.tempMax}°C
                </p>
                <p className="mt-0.5 truncate text-xs text-[var(--vitrip-muted)]">
                  {day.label}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[var(--vitrip-muted)] tabular-nums">
                  <Droplets className="h-3 w-3 text-[var(--vitrip-accent-ink)]" aria-hidden="true" />
                  {day.rainProb}%{day.rainMm > 0 ? ` · ${day.rainMm} mm` : ""}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--vitrip-muted)]">
            {weather.summaryText}
          </p>
        )}
      </div>
    </details>
  );
}
