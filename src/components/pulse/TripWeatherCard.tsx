import {
  AlertTriangle,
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

  return (
    <section
      aria-labelledby="trip-weather-heading"
      data-testid="trip-weather-card"
      className="vitrip-card rounded-2xl p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2
            id="trip-weather-heading"
            className="text-base font-semibold tracking-tight text-[var(--vitrip-text)]"
          >
            Previsão do tempo · {weather.destination}
          </h2>
          {weather.hasSevereWeather ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--vitrip-warning-border)] bg-[var(--vitrip-warning-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--vitrip-warning)]">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Atenção ao clima
            </span>
          ) : null}
        </div>
        {updatedLabel ? (
          <span className="text-[11px] font-medium text-[var(--vitrip-muted)] tabular-nums">
            Open-Meteo · {updatedLabel}
          </span>
        ) : null}
      </div>

      {weather.dailyForecast.length > 0 ? (
        <ul className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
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
              <p className="mt-0.5 truncate text-[11px] text-[var(--vitrip-muted)]">
                {day.label}
              </p>
              <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--vitrip-muted)] tabular-nums">
                <Droplets className="h-3 w-3 text-[var(--vitrip-accent-ink)]" aria-hidden="true" />
                {day.rainProb}%{day.rainMm > 0 ? ` · ${day.rainMm} mm` : ""}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-[var(--vitrip-muted)]">
          {weather.summaryText}
        </p>
      )}
    </section>
  );
}
