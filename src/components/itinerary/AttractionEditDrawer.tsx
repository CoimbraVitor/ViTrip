"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Loader2, X } from "lucide-react";
import {
  PlaceAutocomplete,
  type PlacePick,
} from "@/components/ui/PlaceAutocomplete";

export interface EditableAttractionValues {
  id: string;
  name: string;
  description: string;
  bestTimeToVisit: string;
  curiosities: string;
  physicalEffortWarning: string | null;
  transportTip: string;
  latitude: number;
  longitude: number;
  address: string;
}

interface AttractionEditDrawerProps {
  attraction: EditableAttractionValues | null;
  destinationHint?: string;
  saving?: boolean;
  error?: string | null;
  onClose: () => void;
  onSave: (updated: EditableAttractionValues) => Promise<void> | void;
}

export function AttractionEditDrawer({
  attraction,
  destinationHint = "",
  saving = false,
  error = null,
  onClose,
  onSave,
}: AttractionEditDrawerProps) {
  const [name, setName] = useState(attraction?.name ?? "");
  const [bestTimeToVisit, setBestTimeToVisit] = useState(
    attraction?.bestTimeToVisit ?? ""
  );
  const [address, setAddress] = useState(attraction?.address ?? "");
  const [transportTip, setTransportTip] = useState(
    attraction?.transportTip ?? ""
  );
  const [description, setDescription] = useState(attraction?.description ?? "");
  const [curiosities, setCuriosities] = useState(attraction?.curiosities ?? "");
  const [physicalEffortWarning, setPhysicalEffortWarning] = useState(
    attraction?.physicalEffortWarning ?? ""
  );
  const [latitude, setLatitude] = useState(
    attraction ? String(attraction.latitude) : ""
  );
  const [longitude, setLongitude] = useState(
    attraction ? String(attraction.longitude) : ""
  );

  useEffect(() => {
    if (!attraction) return;
    setName(attraction.name);
    setBestTimeToVisit(attraction.bestTimeToVisit);
    setAddress(attraction.address);
    setTransportTip(attraction.transportTip ?? "");
    setDescription(attraction.description);
    setCuriosities(attraction.curiosities);
    setPhysicalEffortWarning(attraction.physicalEffortWarning ?? "");
    setLatitude(String(attraction.latitude));
    setLongitude(String(attraction.longitude));
  }, [attraction]);

  useEffect(() => {
    if (!attraction) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [attraction, saving, onClose]);

  if (!attraction || typeof document === "undefined") return null;

  const hasCoords = Boolean(
    latitude.trim() &&
      longitude.trim() &&
      Number.isFinite(Number(latitude)) &&
      Number.isFinite(Number(longitude))
  );

  function handlePlaceSelect(place: PlacePick) {
    setLatitude(String(place.latitude));
    setLongitude(String(place.longitude));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!attraction || !name.trim() || saving) return;
    const parsedLat = Number(latitude);
    const parsedLng = Number(longitude);
    await onSave({
      id: attraction.id,
      name: name.trim(),
      description: description.trim(),
      bestTimeToVisit: bestTimeToVisit.trim(),
      curiosities: curiosities.trim(),
      physicalEffortWarning: physicalEffortWarning.trim() || null,
      transportTip: transportTip.trim(),
      latitude: Number.isFinite(parsedLat) ? parsedLat : attraction.latitude,
      longitude: Number.isFinite(parsedLng) ? parsedLng : attraction.longitude,
      address: address.trim(),
    });
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-attraction-title"
        data-testid="attraction-edit-drawer"
        className="vitrip-card vitrip-sheet-enter max-h-[90vh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-3xl p-5 shadow-2xl sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--vitrip-divider)] pb-3">
          <div>
            <h2
              id="edit-attraction-title"
              className="text-base font-semibold tracking-tight text-[var(--vitrip-text)] sm:text-lg"
            >
              Editar atração
            </h2>
            <p className="mt-0.5 text-xs text-[var(--vitrip-muted)]">
              Ajuste horário, endereço, deslocamento ou notas desta parada.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Fechar edição de atração"
            className="vitrip-press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--vitrip-border)] text-[var(--vitrip-muted)] hover:bg-[var(--vitrip-surface-subtle)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="edit-attr-name"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Nome da atração *
              </label>
              <input
                id="edit-attr-name"
                name="name"
                required
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="edit-attr-time"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Horário / Período
              </label>
              <input
                id="edit-attr-time"
                name="bestTimeToVisit"
                autoComplete="off"
                value={bestTimeToVisit}
                onChange={(e) => setBestTimeToVisit(e.target.value)}
                placeholder="Ex.: Manhã · 09h30 às 11h30…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="edit-attr-transport"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Como chegar (deslocamento)
              </label>
              <input
                id="edit-attr-transport"
                name="transportTip"
                autoComplete="off"
                value={transportTip}
                onChange={(e) => setTransportTip(e.target.value)}
                placeholder="Ex.: A pé · ~10 min ou Uber ~12 min…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="edit-attr-address"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Endereço (autocomplete atualiza o pino no mapa)
              </label>
              <PlaceAutocomplete
                id="edit-attr-address"
                name="address"
                mode="address"
                value={address}
                countryHint={destinationHint}
                hasCoordinates={hasCoords}
                onChange={setAddress}
                onSelect={handlePlaceSelect}
                placeholder="Busque o local ou endereço…"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="edit-attr-desc"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Descrição prática
              </label>
              <textarea
                id="edit-attr-desc"
                name="description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="O que ver/fazer, tempo médio de visita e dicas práticas…"
                className="vitrip-input w-full rounded-xl p-3 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="edit-attr-curiosities"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Curiosidade do local
              </label>
              <textarea
                id="edit-attr-curiosities"
                name="curiosities"
                rows={2}
                value={curiosities}
                onChange={(e) => setCuriosities(e.target.value)}
                className="vitrip-input w-full rounded-xl p-3 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="edit-attr-effort"
                className="mb-1 block text-xs font-semibold text-[var(--vitrip-text)]"
              >
                Alerta de esforço físico (opcional)
              </label>
              <input
                id="edit-attr-effort"
                name="physicalEffortWarning"
                autoComplete="off"
                value={physicalEffortWarning}
                onChange={(e) => setPhysicalEffortWarning(e.target.value)}
                placeholder="Ex.: Subida íngreme — prefira Uber ou elevador…"
                className="vitrip-input min-h-11 w-full rounded-xl px-3.5 text-sm"
              />
            </div>
          </div>

          <details className="vitrip-disclosure group rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface-tint)] px-3.5 py-2">
            <summary className="flex min-h-9 cursor-pointer items-center justify-between text-xs font-semibold text-[var(--vitrip-muted)] hover:text-[var(--vitrip-text)]">
              <span>Coordenadas do mapa (ajuste manual opcional)</span>
              <ChevronDown
                className="h-4 w-4 transition-transform duration-150 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="mt-2.5 grid grid-cols-2 gap-3 pb-1">
              <div>
                <label
                  htmlFor="edit-attr-lat"
                  className="mb-1 block text-xs text-[var(--vitrip-muted)]"
                >
                  Latitude
                </label>
                <input
                  id="edit-attr-lat"
                  name="latitude"
                  type="number"
                  step="any"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-attr-lng"
                  className="mb-1 block text-xs text-[var(--vitrip-muted)]"
                >
                  Longitude
                </label>
                <input
                  id="edit-attr-lng"
                  name="longitude"
                  type="number"
                  step="any"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  className="vitrip-input min-h-11 w-full rounded-xl px-3 text-sm tabular-nums"
                />
              </div>
            </div>
          </details>

          {error ? (
            <p
              role="alert"
              className="text-sm font-medium text-[var(--vitrip-danger)]"
            >
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="vitrip-press min-h-11 rounded-xl border border-[var(--vitrip-border-strong)] px-4 text-sm font-semibold text-[var(--vitrip-text)] hover:bg-[var(--vitrip-surface-subtle)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              aria-busy={saving}
              data-testid="save-edit-attraction-btn"
              className="vitrip-press inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--vitrip-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--vitrip-accent-hover)] disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              {saving ? "Salvando…" : "Salvar alterações"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
