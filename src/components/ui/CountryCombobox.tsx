"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { searchCountries } from "@/domain/countries";
import { resolveCountryFromNameOrCode } from "@/domain/passport";
import { CountryFlag } from "@/components/ui/CountryFlag";

interface CountryComboboxProps {
  id: string;
  name: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  testId?: string;
}

export function CountryCombobox({
  id,
  name,
  value,
  defaultValue = "",
  onChange,
  placeholder = "Digite ou escolha o país…",
  required = false,
  disabled = false,
  testId,
}: CountryComboboxProps) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const currentValue = isControlled ? value : internalValue;

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();

  const matches = useMemo(
    () => searchCountries(currentValue, 12),
    [currentValue]
  );

  const selectedCountry = useMemo(
    () => resolveCountryFromNameOrCode(currentValue),
    [currentValue]
  );

  function updateValue(next: string) {
    if (!isControlled) setInternalValue(next);
    onChange?.(next);
  }

  function selectOption(countryName: string) {
    updateValue(countryName);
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
    } else if (e.key === "Enter" && open && activeIndex >= 0 && matches[activeIndex]) {
      e.preventDefault();
      selectOption(matches[activeIndex].name);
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
      <div className="relative">
        {selectedCountry ? (
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2">
            <CountryFlag
              code={selectedCountry.code}
              name={selectedCountry.name}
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
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && activeIndex >= 0 && matches[activeIndex]
              ? `${listboxId}-opt-${activeIndex}`
              : undefined
          }
          autoComplete="off"
          required={required}
          disabled={disabled}
          value={currentValue}
          data-testid={testId}
          placeholder={placeholder}
          onFocus={() => {
            setOpen(true);
            setActiveIndex(-1);
          }}
          onChange={(e) => {
            updateValue(e.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          className={`vitrip-input min-h-11 w-full rounded-xl py-2 pr-16 text-sm ${
            selectedCountry ? "pl-11" : "pl-3.5"
          }`}
        />

        <div className="absolute top-1/2 right-1 flex -translate-y-1/2 items-center">
          {currentValue && !disabled ? (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Limpar país"
              onClick={() => {
                updateValue("");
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
            aria-label={open ? "Fechar lista de países" : "Abrir lista de países"}
            onClick={() => {
              setOpen((v) => !v);
              inputRef.current?.focus();
            }}
            className="vitrip-press inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {open ? (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Países sugeridos"
          className="vitrip-card absolute z-30 mt-1.5 max-h-60 w-full overflow-y-auto overscroll-contain rounded-xl border-[var(--vitrip-border-strong)] p-1 shadow-lg"
        >
          {matches.length === 0 ? (
            <li className="px-3 py-2.5 text-xs text-[var(--vitrip-muted)]">
              Nenhum país encontrado na lista. Você pode manter o texto digitado.
            </li>
          ) : (
            matches.map((country, idx) => {
              const isHighlighted = idx === activeIndex;
              const isSelected =
                country.name.toLowerCase() === currentValue.trim().toLowerCase();
              return (
                <li
                  key={country.code}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectOption(country.name);
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`flex min-h-11 cursor-pointer items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                    isHighlighted
                      ? "bg-[var(--vitrip-accent-soft)] text-[var(--vitrip-accent-ink)]"
                      : "text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <CountryFlag
                      code={country.code}
                      name={country.name}
                      className="h-4 w-6 rounded-[4px]"
                    />
                    <span className="truncate font-medium">{country.name}</span>
                  </span>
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
