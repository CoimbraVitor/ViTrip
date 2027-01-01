"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Plane, X } from "lucide-react";
import {
  findAirportByCode,
  normalizeIataFallback,
  searchAirports,
  type AirportEntry,
} from "@/domain/airports";
import { CountryFlag } from "@/components/ui/CountryFlag";

interface AirportComboboxProps {
  id: string;
  name: string;
  value?: string;
  defaultValue?: string;
  onChange?: (iata: string) => void;
  onSelect?: (airport: AirportEntry) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  testId?: string;
}

export function AirportCombobox({
  id,
  name,
  value,
  defaultValue = "",
  onChange,
  onSelect,
  placeholder = "Cidade ou código IATA (ex.: GRU, Lisboa)",
  required = false,
  disabled = false,
  testId,
}: AirportComboboxProps) {
  const isControlled = value !== undefined;
  const [internalQuery, setInternalQuery] = useState(defaultValue);
  const currentQuery = isControlled ? value : internalQuery;

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();

  const matches = useMemo(
    () => searchAirports(currentQuery, 10),
    [currentQuery]
  );

  const selectedAirport = useMemo(
    () => findAirportByCode(currentQuery),
    [currentQuery]
  );

  const fallbackIata = useMemo(
    () => normalizeIataFallback(currentQuery),
    [currentQuery]
  );

  const submittedCode = selectedAirport ? selectedAirport.iata : fallbackIata;

  function updateQuery(next: string) {
    if (!isControlled) setInternalQuery(next);
    onChange?.(next);
  }

  function selectAirport(airport: AirportEntry) {
    updateQuery(airport.iata);
    onSelect?.(airport);
    setOpen(false);
    setActiveIndex(-1);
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

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(0);
      } else if (matches.length > 0) {
        setActiveIndex((prev) => (prev + 1) % matches.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(Math.max(0, matches.length - 1));
      } else if (matches.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? matches.length - 1 : prev - 1));
      }
    } else if (
      e.key === "Enter" &&
      open &&
      activeIndex >= 0 &&
      matches[activeIndex]
    ) {
      e.preventDefault();
      selectAirport(matches[activeIndex]);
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

  return (
    <div ref={containerRef} className="relative">
      <input type="hidden" name={name} value={submittedCode} />

      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2">
          {selectedAirport ? (
            <CountryFlag
              code={selectedAirport.countryCode}
              name={selectedAirport.country}
              className="h-4 w-6 rounded-[4px]"
            />
          ) : (
            <Plane
              className="h-4 w-4 text-[var(--vitrip-muted)]"
              aria-hidden="true"
            />
          )}
        </span>

        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && activeIndex >= 0 && matches[activeIndex]
              ? `${listboxId}-opt-${activeIndex}`
              : undefined
          }
          autoComplete="off"
          spellCheck={false}
          required={required}
          disabled={disabled}
          value={currentQuery}
          data-testid={testId}
          placeholder={placeholder}
          onFocus={() => {
            setOpen(true);
            setActiveIndex(-1);
          }}
          onChange={(e) => {
            updateQuery(e.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onBlur={() => {
            if (!selectedAirport && currentQuery.trim().length === 3) {
              const upper = normalizeIataFallback(currentQuery);
              if (upper.length === 3 && upper !== currentQuery) {
                updateQuery(upper);
              }
            }
          }}
          onKeyDown={handleKeyDown}
          className={`vitrip-input min-h-11 w-full rounded-xl py-2 pr-16 text-sm ${
            selectedAirport ? "pl-11 font-mono font-semibold uppercase" : "pl-10"
          }`}
        />

        <div className="absolute top-1/2 right-1 flex -translate-y-1/2 items-center">
          {currentQuery && !disabled ? (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Limpar aeroporto"
              onClick={() => {
                updateQuery("");
                setOpen(true);
                inputRef.current?.focus();
              }}
              className="vitrip-press inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            aria-label={
              open ? "Fechar lista de aeroportos" : "Abrir lista de aeroportos"
            }
            onClick={() => {
              setOpen((v) => !v);
              inputRef.current?.focus();
            }}
            className="vitrip-press inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-150 ${
                open ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {selectedAirport ? (
        <p className="mt-1 truncate text-[11px] font-medium text-[var(--vitrip-muted)]">
          {selectedAirport.city} · {selectedAirport.name}
        </p>
      ) : fallbackIata.length === 3 && currentQuery.trim().length === 3 ? (
        <p className="mt-1 truncate text-[11px] font-medium text-[var(--vitrip-muted)]">
          Código personalizado: {fallbackIata}
        </p>
      ) : null}

      {open ? (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Aeroportos sugeridos"
          className="vitrip-card absolute z-30 mt-1.5 max-h-64 w-full overflow-y-auto overscroll-contain rounded-xl border-[var(--vitrip-border-strong)] p-1 shadow-lg"
        >
          {matches.length === 0 ? (
            <li className="px-3 py-2.5 text-xs text-[var(--vitrip-muted)]">
              {fallbackIata.length === 3 ? (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    updateQuery(fallbackIata);
                    setOpen(false);
                  }}
                  className="flex min-h-9 w-full items-center justify-between text-left font-semibold text-[var(--vitrip-accent-ink)]"
                >
                  <span>Usar código {fallbackIata}</span>
                  <span className="font-mono text-xs">{fallbackIata}</span>
                </button>
              ) : (
                "Nenhum aeroporto encontrado. Digite um código IATA de 3 letras (ex.: GRU)."
              )}
            </li>
          ) : (
            matches.map((airport, idx) => {
              const isHighlighted = idx === activeIndex;
              const isSelected = airport.iata === submittedCode;
              return (
                <li
                  key={airport.iata}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectAirport(airport);
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`flex min-h-11 cursor-pointer items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left transition-colors ${
                    isHighlighted
                      ? "bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]"
                      : "text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CountryFlag
                      code={airport.countryCode}
                      name={airport.country}
                      className="h-4 w-6 rounded-[4px]"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        <span className="font-mono font-bold">
                          {airport.iata}
                        </span>{" "}
                        · {airport.city}
                      </p>
                      <p className="truncate text-xs text-[var(--vitrip-muted)]">
                        {airport.name}, {airport.country}
                      </p>
                    </div>
                  </div>
                  {isSelected ? (
                    <Check
                      className="h-4 w-4 shrink-0 text-[var(--vitrip-accent-ink)]"
                      aria-hidden="true"
                    />
                  ) : null}
                </li>
              );
            })
          )}
        </ul>
      ) : null}
    </div>
  );
}
