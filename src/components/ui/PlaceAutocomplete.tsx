"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Loader2, MapPin, X } from "lucide-react";
import { resolveCountryFromNameOrCode } from "@/domain/passport";
import { CountryFlag } from "@/components/ui/CountryFlag";

export interface PlacePick {
  id: string;
  label: string;
  primaryText: string;
  secondaryText: string;
  city: string;
  country: string;
  countryCode?: string;
  address: string;
  latitude: number;
  longitude: number;
}

interface PlaceAutocompleteProps {
  id: string;
  name: string;
  mode: "city" | "address";
  value?: string;
  defaultValue?: string;
  countryCode?: string;
  countryHint?: string;
  selectedCountryCode?: string;
  selectedCountryName?: string;
  onChange?: (value: string) => void;
  onSelect?: (place: PlacePick) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  hasCoordinates?: boolean;
  testId?: string;
}

export function PlaceAutocomplete({
  id,
  name,
  mode,
  value,
  defaultValue = "",
  countryCode,
  countryHint = "",
  selectedCountryCode,
  selectedCountryName,
  onChange,
  onSelect,
  placeholder,
  required = false,
  disabled = false,
  hasCoordinates = false,
  testId,
}: PlaceAutocompleteProps) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const currentValue = isControlled ? value : internalValue;

  const [results, setResults] = useState<PlacePick[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [searchedKey, setSearchedKey] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const skipNextFetchRef = useRef(false);
  const listboxId = useId();
  const [pickedCountry, setPickedCountry] = useState<{
    code: string;
    name: string;
  } | null>(null);

  const normalizedCountryCode = useMemo(() => {
    const raw = (countryCode ?? selectedCountryCode ?? "").trim().toUpperCase();
    return /^[A-Z]{2}$/.test(raw) ? raw : "";
  }, [countryCode, selectedCountryCode]);

  const resolvedSelectedCountry = useMemo(() => {
    const fromProps = resolveCountryFromNameOrCode(
      selectedCountryName,
      normalizedCountryCode || selectedCountryCode
    );
    if (fromProps) return fromProps;
    if (pickedCountry) return pickedCountry;
    return null;
  }, [
    selectedCountryName,
    normalizedCountryCode,
    selectedCountryCode,
    pickedCountry,
  ]);

  function updateValue(next: string) {
    if (!isControlled) setInternalValue(next);
    onChange?.(next);
  }

  useEffect(() => {
    function handleOutsidePointer(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener("mousedown", handleOutsidePointer);
    return () => document.removeEventListener("mousedown", handleOutsidePointer);
  }, []);

  const trimmedQuery = currentValue.trim();
  const currentRequestKey = `${mode}|${normalizedCountryCode}|${countryHint.trim()}|${trimmedQuery}`;

  useEffect(() => {
    if (disabled) {
      setOpen(false);
      setResults([]);
      setLoading(false);
      setSearchedKey(null);
      return;
    }

    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }

    if (!open || trimmedQuery.length < 2) {
      setResults([]);
      setLoading(false);
      setSearchedKey(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setUnavailable(false);
      try {
        const qs = new URLSearchParams({ q: trimmedQuery, mode });
        if (normalizedCountryCode) {
          qs.set("countryCode", normalizedCountryCode);
        }
        if (countryHint.trim() && (mode === "address" || !normalizedCountryCode)) {
          qs.set("country", countryHint.trim());
        }
        const res = await fetch(`/api/places/search?${qs.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) {
          setResults([]);
          setUnavailable(true);
          setSearchedKey(currentRequestKey);
          return;
        }
        const data = (await res.json()) as {
          results?: PlacePick[];
          unavailable?: boolean;
        };
        const nextResults = data.results ?? [];
        setResults(nextResults);
        setUnavailable(Boolean(data.unavailable));
        setSearchedKey(currentRequestKey);
        setActiveIndex(nextResults.length > 0 ? 0 : -1);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setResults([]);
          setUnavailable(true);
          setSearchedKey(currentRequestKey);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    trimmedQuery,
    currentRequestKey,
    open,
    mode,
    normalizedCountryCode,
    countryHint,
    disabled,
  ]);

  function handleSelect(place: PlacePick) {
    skipNextFetchRef.current = true;
    const chosenText =
      mode === "city"
        ? place.city || place.primaryText
        : place.address || place.label;
    const resolved = resolveCountryFromNameOrCode(
      place.country,
      place.countryCode
    );
    setPickedCountry(resolved);
    updateValue(chosenText);
    onSelect?.({
      ...place,
      country: resolved?.name ?? place.country,
      countryCode: resolved?.code ?? place.countryCode,
    });
    setOpen(false);
    setResults([]);
    setActiveIndex(-1);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      if (results.length > 0) {
        e.preventDefault();
        setOpen(true);
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
    } else if (e.key === "ArrowUp") {
      if (results.length > 0) {
        e.preventDefault();
        setOpen(true);
        setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
      }
    } else if (
      e.key === "Enter" &&
      open &&
      activeIndex >= 0 &&
      results[activeIndex]
    ) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
        setActiveIndex(-1);
      }
    } else if (e.key === "Tab") {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  const isCurrentEmpty =
    !loading &&
    !unavailable &&
    results.length === 0 &&
    searchedKey === currentRequestKey;

  const showDropdown =
    !disabled &&
    open &&
    trimmedQuery.length >= 2 &&
    (loading || results.length > 0 || unavailable || isCurrentEmpty);

  const emptyCountryLabel =
    selectedCountryName?.trim() ||
    resolvedSelectedCountry?.name ||
    countryHint.trim();

  const emptyStateMessage =
    mode === "city"
      ? emptyCountryLabel
        ? `Nenhuma cidade encontrada em ${emptyCountryLabel}. Você pode manter o nome digitado.`
        : "Nenhuma cidade encontrada. Você pode manter o nome digitado."
      : emptyCountryLabel
        ? `Nenhum endereço encontrado em ${emptyCountryLabel}. Você pode manter o texto digitado.`
        : "Nenhum endereço encontrado. Você pode manter o texto digitado.";

  const showPrefixFlag = Boolean(
    mode === "city" && currentValue.trim() && resolvedSelectedCountry
  );

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        {showPrefixFlag && resolvedSelectedCountry ? (
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2">
            <CountryFlag
              code={resolvedSelectedCountry.code}
              name={resolvedSelectedCountry.name}
              className="h-4 w-6 rounded-[4px]"
            />
          </span>
        ) : null}

        <input
          ref={inputRef}
          id={id}
          name={name}
          type="text"
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            showDropdown && activeIndex >= 0 && results[activeIndex]
              ? `${listboxId}-opt-${activeIndex}`
              : undefined
          }
          autoComplete="off"
          required={required}
          disabled={disabled}
          value={currentValue}
          data-testid={testId}
          placeholder={
            placeholder ??
            (mode === "city"
              ? "Ex.: Lisboa, Paris, Tóquio…"
              : "Digite o endereço ou local…")
          }
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            if (!e.target.value.trim()) {
              setPickedCountry(null);
            }
            updateValue(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className={`vitrip-input min-h-11 w-full rounded-xl py-2 pr-14 text-sm ${
            showPrefixFlag ? "pl-11" : "pl-3.5"
          }`}
        />

        <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5">
          {loading ? (
            <Loader2
              className="mr-1.5 h-4 w-4 animate-spin text-[var(--vitrip-muted)]"
              aria-label="Buscando endereços…"
            />
          ) : hasCoordinates ? (
            <span
              title="Localização pronta para o mapa"
              className="mr-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--vitrip-success-bg)] text-[var(--vitrip-success)]"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          ) : null}

          {currentValue && !disabled ? (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Limpar campo"
              onClick={() => {
                setPickedCountry(null);
                updateValue("");
                setResults([]);
                setOpen(false);
                inputRef.current?.focus();
              }}
              className="vitrip-press inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {showDropdown ? (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Sugestões de endereço"
          className="vitrip-card absolute z-30 mt-1.5 max-h-64 w-full overflow-y-auto overscroll-contain rounded-xl border-[var(--vitrip-border-strong)] p-1 shadow-lg"
        >
          {loading && results.length === 0 ? (
            <li className="flex items-center gap-2 px-3 py-2.5 text-xs text-[var(--vitrip-muted)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Buscando sugestões…
            </li>
          ) : results.length > 0 ? (
            results.map((place, idx) => {
              const isHighlighted = idx === activeIndex;
              const placeCountry = resolveCountryFromNameOrCode(
                place.country,
                place.countryCode
              );
              return (
                <li
                  key={place.id}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isHighlighted}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(place);
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-colors ${
                    isHighlighted
                      ? "bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]"
                      : "text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                  }`}
                >
                  {placeCountry ? (
                    <CountryFlag
                      code={placeCountry.code}
                      name={placeCountry.name}
                      className="h-4 w-6 rounded-[4px]"
                    />
                  ) : (
                    <MapPin
                      className="h-4 w-4 shrink-0 opacity-75"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {place.primaryText}
                    </p>
                    {place.secondaryText ? (
                      <p className="truncate text-xs text-[var(--vitrip-muted)]">
                        {place.secondaryText}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })
          ) : unavailable ? (
            <li className="px-3 py-2.5 text-xs text-[var(--vitrip-muted)]">
              Busca automática indisponível agora. Continue digitando normalmente.
            </li>
          ) : isCurrentEmpty ? (
            <li
              data-testid={testId ? `${testId}-empty` : undefined}
              className="px-3 py-2.5 text-xs text-[var(--vitrip-muted)]"
            >
              {emptyStateMessage}
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
