"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  ImagePlus,
  Loader2,
  RotateCcw,
  Share2,
  X,
} from "lucide-react";
import {
  groupPassportEntriesByCountry,
  iso2ToIsoNumeric,
  type PassportSummary,
} from "@/domain/passport";
import { pluralize } from "@/domain/format";
import { CountryFlag } from "@/components/ui/CountryFlag";
import {
  WORLD_VIEWBOX_HEIGHT,
  WORLD_VIEWBOX_WIDTH,
  getCountryOutlineShape,
  getWorldMapShapes,
} from "./world-map-geometry";
import {
  renderTransparentStickerBlob,
  type StickerInk,
  type StickerMode,
} from "./render-sticker-canvas";

interface StravaStickerModalProps {
  open: boolean;
  onClose: () => void;
  summary: PassportSummary;
}

function PinoStickerMark({
  ink,
  size = "md",
}: {
  ink: StickerInk;
  size?: "sm" | "md";
}) {
  const iconDims = size === "sm" ? "h-6 w-5" : "h-7 w-6";
  const textClass =
    size === "sm" ? "text-[18px] tracking-[0.05em]" : "text-[20px] tracking-[0.04em]";

  return (
    <span className="inline-flex items-center gap-2 drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]">
      <svg
        viewBox="0 0 36 42"
        fill="none"
        className={iconDims}
        aria-hidden="true"
      >
        <path
          d="M18 2C9.716 2 3 8.716 3 17C3 26.8 14.4 37.6 17.2 40.1C17.65 40.5 18.35 40.5 18.8 40.1C21.6 37.6 33 26.8 33 17C33 8.716 26.284 2 18 2Z"
          fill={ink === "terracota" ? "#FD5832" : "#FFFFFF"}
        />
        <circle
          cx="13.5"
          cy="15.5"
          r="2.1"
          fill={ink === "terracota" ? "#FFFFFF" : "#271814"}
        />
        <circle
          cx="22.5"
          cy="15.5"
          r="2.1"
          fill={ink === "terracota" ? "#FFFFFF" : "#271814"}
        />
        <path
          d="M14.2 20.5C15.2 22.1 16.6 22.8 18 22.8C19.4 22.8 20.8 22.1 21.8 20.5"
          stroke={ink === "terracota" ? "#FFFFFF" : "#271814"}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`font-display font-black uppercase text-white ${textClass}`}
      >
        VITRIP
      </span>
    </span>
  );
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function StravaStickerModal({
  open,
  onClose,
  summary,
}: StravaStickerModalProps) {
  const countryGroups = useMemo(
    () => groupPassportEntriesByCountry(summary.entries),
    [summary.entries]
  );
  const hasCountries = countryGroups.length > 0;
  const defaultCountryCode = countryGroups[0]?.countryCode ?? null;

  const [mode, setMode] = useState<StickerMode>(
    hasCountries ? "country" : "world"
  );
  const [selectedCountryCode, setSelectedCountryCode] = useState<string | null>(
    defaultCountryCode
  );
  const [ink, setInk] = useState<StickerInk>("terracota");
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<"share" | "save" | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(hasCountries ? "country" : "world");
    setSelectedCountryCode(defaultCountryCode);
    setFeedback(null);
  }, [open, hasCountries, defaultCountryCode]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (previewPhotoUrl) {
        URL.revokeObjectURL(previewPhotoUrl);
      }
    };
  }, [previewPhotoUrl]);

  const visitedSet = useMemo(
    () => new Set(summary.visitedNumericIds),
    [summary.visitedNumericIds]
  );

  const worldShapes = useMemo(
    () => getWorldMapShapes(visitedSet.has("010")),
    [visitedSet]
  );

  const selectedCountry = useMemo(() => {
    if (!hasCountries) return null;
    return (
      countryGroups.find((g) => g.countryCode === selectedCountryCode) ??
      countryGroups[0]
    );
  }, [countryGroups, hasCountries, selectedCountryCode]);

  const selectedOutline = useMemo(() => {
    if (!selectedCountry) return null;
    const numericId = iso2ToIsoNumeric(selectedCountry.countryCode);
    if (!numericId) return null;
    return getCountryOutlineShape(numericId, 180, 196, 12);
  }, [selectedCountry]);

  if (!open) return null;

  const effectiveMode: StickerMode =
    mode === "country" && selectedCountry ? "country" : "world";
  const isMostRecentSelected = Boolean(
    selectedCountry &&
      countryGroups[0] &&
      selectedCountry.countryCode === countryGroups[0].countryCode
  );
  const countryEyebrowLabel = isMostRecentSelected
    ? "Última viagem"
    : selectedCountry?.latestDateLabel || "Passaporte";

  const selectedCitiesPreview = selectedCountry
    ? (() => {
        const base = selectedCountry.cities.slice(0, 3).join(" · ");
        const extra = selectedCountry.cities.length - 3;
        return extra > 0 ? `${base} +${extra}` : base;
      })()
    : "";

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewPhotoUrl) {
      URL.revokeObjectURL(previewPhotoUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setPreviewPhotoUrl(nextUrl);
    setFeedback(null);
    e.target.value = "";
  }

  function resetPhoto() {
    if (previewPhotoUrl) {
      URL.revokeObjectURL(previewPhotoUrl);
    }
    setPreviewPhotoUrl(null);
  }

  function buildFilename(): string {
    if (effectiveMode === "country" && selectedCountry) {
      const slug = selectedCountry.countryCode.toLowerCase();
      return `vitrip-adesivo-${slug}.png`;
    }
    return "vitrip-passaporte-mapa.png";
  }

  async function handleExport(action: "share" | "save") {
    setBusyAction(action);
    setFeedback(null);
    try {
      const blob = await renderTransparentStickerBlob({
        summary,
        mode: effectiveMode,
        ink,
        selectedCountry,
        eyebrowLabel: countryEyebrowLabel,
      });
      const filename = buildFilename();

      if (action === "share") {
        const file = new File([blob], filename, { type: "image/png" });
        const nav = navigator as Navigator & {
          canShare?: (data?: ShareData) => boolean;
        };
        if (
          typeof nav.share === "function" &&
          typeof nav.canShare === "function" &&
          nav.canShare({ files: [file] })
        ) {
          await nav.share({
            files: [file],
            title: "Meu passaporte ViTrip",
          });
          setFeedback("Adesivo enviado para compartilhar nos Stories.");
          return;
        }
        // Clean desktop / unsupported browser fallback: save transparent file directly
        triggerBlobDownload(blob, filename);
        setFeedback(
          "Adesivo sem fundo salvo no dispositivo. Abra os Stories e cole por cima da sua foto."
        );
        return;
      }

      triggerBlobDownload(blob, filename);
      setFeedback("Adesivo sem fundo salvo no dispositivo.");
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        return;
      }
      setFeedback(
        err instanceof Error
          ? err.message
          : "Não foi possível exportar o adesivo agora."
      );
    } finally {
      setBusyAction(null);
    }
  }

  const accentColor = ink === "terracota" ? "#FD5832" : "#FFFFFF";
  const accentSoftFill =
    ink === "terracota"
      ? "rgba(253, 88, 50, 0.20)"
      : "rgba(255, 255, 255, 0.14)";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sticker-modal-title"
      data-testid="strava-sticker-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-0 backdrop-blur-sm sm:p-4"
    >
      <div className="vitrip-modal-up relative flex h-full w-full max-w-[420px] flex-col overflow-hidden bg-[#0F0A09] text-white shadow-2xl sm:h-[min(860px,94vh)] sm:rounded-[28px] sm:border sm:border-white/15">
        {/* Preview-only Photo Backdrop (NEVER included in exported transparent file) */}
        {previewPhotoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewPhotoUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                effectiveMode === "country"
                  ? "radial-gradient(circle at 75% 24%, rgba(253, 128, 82, 0.42) 0%, rgba(120, 48, 30, 0.35) 34%, rgba(18, 22, 34, 0.92) 78%), linear-gradient(165deg, #2B2028 0%, #4A2A24 42%, #18141A 100%)"
                  : "radial-gradient(circle at 30% 20%, rgba(44, 114, 166, 0.45) 0%, rgba(27, 46, 74, 0.55) 40%, rgba(15, 13, 16, 0.94) 85%), linear-gradient(170deg, #162336 0%, #2B2330 48%, #120E0D 100%)",
            }}
          />
        )}

        {/* Subtle legibility vignette for preview shell only */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/50 via-black/10 to-black/85"
        />

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between gap-2 px-4 pt-5 pb-3 sm:pt-4">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de adesivo"
            data-testid="sticker-modal-close"
            className="vitrip-press inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white backdrop-blur-md hover:bg-black/65"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>

          <h2
            id="sticker-modal-title"
            className="text-sm font-bold tracking-tight text-white drop-shadow"
          >
            Postar no Instagram
          </h2>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/45 px-2.5 py-1.5 text-[11px] font-bold text-white backdrop-blur-md">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-[3px] border border-white/50"
              style={{
                backgroundImage:
                  "linear-gradient(45deg, rgba(255,255,255,0.85) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.85) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.85) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.85) 75%)",
                backgroundSize: "6px 6px",
                backgroundPosition: "0 0, 0 3px, 3px -3px, -3px 0",
              }}
            />
            <span>Sem fundo</span>
          </span>
        </div>

        {/* Pure Transparent Sticker Preview Area (ZERO card box, ZERO border, ZERO dark background) */}
        <div className="relative z-10 flex flex-1 flex-col justify-center px-6 py-2">
          {effectiveMode === "country" && selectedCountry ? (
            <div className="flex flex-col items-start">
              <div className="flex w-full items-center justify-between gap-3">
                <div className="min-w-0 space-y-3.5 drop-shadow-[0_2px_14px_rgba(0,0,0,0.65)]">
                  <div>
                    <p className="text-xs font-semibold text-white/90">
                      {countryEyebrowLabel}
                    </p>
                    <p
                      data-testid="sticker-preview-country-name"
                      className="font-display mt-0.5 truncate text-[26px] leading-tight font-extrabold tracking-tight text-white"
                    >
                      {selectedCountry.countryName}
                    </p>
                    {selectedCitiesPreview ? (
                      <p
                        data-testid="sticker-preview-cities"
                        className="mt-0.5 truncate text-xs font-semibold text-white/85"
                      >
                        {selectedCitiesPreview}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white/90">
                      Cidades
                    </p>
                    <p
                      data-testid="sticker-preview-cities-count"
                      className="font-display mt-0.5 text-[32px] leading-none font-extrabold tabular-nums text-white"
                    >
                      {selectedCountry.cities.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white/90">
                      Países visitados
                    </p>
                    <p className="font-display mt-0.5 text-[32px] leading-none font-extrabold tabular-nums text-white">
                      {summary.metrics.countriesCount}
                    </p>
                  </div>
                </div>

                <div className="flex h-[184px] w-[164px] shrink-0 items-center justify-center drop-shadow-[0_4px_16px_rgba(0,0,0,0.55)]">
                  {selectedOutline ? (
                    <svg
                      viewBox="0 0 180 196"
                      className="h-full w-full"
                      role="img"
                      aria-label={`Contorno de ${selectedCountry.countryName}`}
                    >
                      <path
                        d={selectedOutline.pathD}
                        fill={accentSoftFill}
                        stroke={accentColor}
                        strokeWidth="3.6"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    </svg>
                  ) : null}
                </div>
              </div>

              <div className="mt-5">
                <PinoStickerMark ink={ink} size="md" />
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center text-center">
              <div className="mb-4">
                <PinoStickerMark ink={ink} size="sm" />
              </div>

              <div className="mb-5 flex items-center justify-center gap-7 drop-shadow-[0_2px_14px_rgba(0,0,0,0.65)]">
                <div>
                  <p className="text-[11px] font-semibold text-white/85">
                    Países
                  </p>
                  <p className="font-display mt-0.5 text-[27px] leading-none font-extrabold tabular-nums text-white">
                    {summary.metrics.countriesCount}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-white/85">
                    Cidades
                  </p>
                  <p className="font-display mt-0.5 text-[27px] leading-none font-extrabold tabular-nums text-white">
                    {summary.metrics.citiesCount}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-white/85">
                    Do mundo
                  </p>
                  <p className="font-display mt-0.5 text-[27px] leading-none font-extrabold tabular-nums text-white">
                    {summary.metrics.worldPercentLabel}
                  </p>
                </div>
              </div>

              <div className="w-full drop-shadow-[0_4px_16px_rgba(0,0,0,0.5)]">
                <svg
                  viewBox={`0 0 ${WORLD_VIEWBOX_WIDTH} ${WORLD_VIEWBOX_HEIGHT}`}
                  className="h-auto w-full"
                  role="img"
                  aria-label="Adesivo do mapa-múndi com países visitados"
                >
                  <g>
                    {worldShapes.map((shape) => {
                      const isVisited = visitedSet.has(shape.numericId);
                      return (
                        <path
                          key={shape.numericId}
                          d={shape.pathD}
                          fill={
                            isVisited
                              ? accentColor
                              : "rgba(255, 255, 255, 0.30)"
                          }
                          stroke={
                            isVisited
                              ? "#FFFFFF"
                              : "rgba(255, 255, 255, 0.50)"
                          }
                          strokeWidth={isVisited ? 2.2 : 1.1}
                          strokeLinejoin="round"
                        />
                      );
                    })}
                  </g>
                </svg>
              </div>
            </div>
          )}
        </div>

        {/* Preview Clarification & Feedback */}
        <div className="relative z-10 px-5 pb-2 text-center">
          <p className="text-[11px] font-semibold leading-snug text-white/85 drop-shadow">
            {previewPhotoUrl
              ? "Sua foto aparece só na prévia. O adesivo salvo continua sem fundo."
              : "Foto de exemplo. Você baixa o adesivo sem fundo para colar nos Stories."}
          </p>
          {feedback ? (
            <p
              role="status"
              aria-live="polite"
              className="mt-2 rounded-xl border border-white/20 bg-black/55 px-3 py-2 text-xs font-semibold text-white backdrop-blur-md"
            >
              {feedback}
            </p>
          ) : null}
        </div>

        {/* Bottom Controls Dock */}
        <div className="relative z-10 space-y-2.5 px-4 pt-2 pb-6 sm:pb-5">
          {/* Mode Switcher */}
          <div
            role="tablist"
            aria-label="Formato do adesivo"
            className="grid grid-cols-2 rounded-full border border-white/15 bg-black/55 p-1 backdrop-blur-md"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveMode === "country"}
              disabled={!hasCountries}
              onClick={() => setMode("country")}
              data-testid="sticker-mode-country"
              className={`vitrip-press min-h-11 rounded-full px-3 text-xs font-bold transition-colors disabled:opacity-40 ${
                effectiveMode === "country"
                  ? "bg-white text-[#1F120E]"
                  : "text-white/80 hover:text-white"
              }`}
            >
              Viagem / País
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveMode === "world"}
              onClick={() => setMode("world")}
              data-testid="sticker-mode-world"
              className={`vitrip-press min-h-11 rounded-full px-3 text-xs font-bold transition-colors ${
                effectiveMode === "world"
                  ? "bg-white text-[#1F120E]"
                  : "text-white/80 hover:text-white"
              }`}
            >
              Mapa completo
            </button>
          </div>

          {/* Selectable Country Chips (Viagem / País mode) */}
          {effectiveMode === "country" && countryGroups.length > 0 ? (
            <div
              role="group"
              aria-label="Escolha o país do adesivo"
              data-testid="sticker-country-selector"
              className="flex items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {countryGroups.map((group) => {
                const isSelected =
                  selectedCountry?.countryCode === group.countryCode;
                return (
                  <button
                    key={group.countryCode}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedCountryCode(group.countryCode);
                      setFeedback(null);
                    }}
                    data-testid={`sticker-country-option-${group.countryCode}`}
                    className={`vitrip-press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-3 text-xs font-bold transition-colors ${
                      isSelected
                        ? "border-[#FD5832] bg-[#FD5832]/30 text-white"
                        : "border-white/20 bg-black/45 text-white/85 hover:bg-white/15"
                    }`}
                  >
                    <CountryFlag
                      code={group.countryCode}
                      name={group.countryName}
                      className="h-3.5 w-5 rounded-[3px]"
                    />
                    <span>{group.countryName}</span>
                    <span className="text-[11px] font-semibold text-white/80">
                      ({pluralize(group.cities.length, "cidade", "cidades")})
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Ink Color & Preview Photo Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setInk("terracota")}
                aria-pressed={ink === "terracota"}
                data-testid="sticker-ink-terracota"
                className={`vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-bold ${
                  ink === "terracota"
                    ? "border-[#FD5832] bg-[#FD5832]/25 text-white"
                    : "border-white/20 bg-white/10 text-white/85"
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-full bg-[#FD5832]" />
                <span>Terracota</span>
              </button>
              <button
                type="button"
                onClick={() => setInk("white")}
                aria-pressed={ink === "white"}
                data-testid="sticker-ink-white"
                className={`vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-bold ${
                  ink === "white"
                    ? "border-white bg-white/25 text-white"
                    : "border-white/20 bg-white/10 text-white/85"
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-full bg-white" />
                <span>Branco</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="sr-only"
                aria-label="Escolher foto local para testar o adesivo"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                data-testid="sticker-change-photo"
                className="vitrip-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-3 text-xs font-bold text-white hover:bg-white/20"
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Trocar foto</span>
              </button>
              {previewPhotoUrl ? (
                <button
                  type="button"
                  onClick={resetPhoto}
                  aria-label="Voltar para foto de exemplo"
                  className="vitrip-press inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/12 text-white hover:bg-white/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          {/* Primary Export CTAs */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleExport("share")}
              data-testid="sticker-share-stories"
              className="vitrip-press inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-[#C9300B] to-[#961E00] px-4 text-sm font-extrabold text-white shadow-lg disabled:opacity-60"
            >
              {busyAction === "share" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Share2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Postar nos Stories</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleExport("save")}
              data-testid="sticker-save-file"
              className="vitrip-press inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-white/20 bg-white/14 px-4 text-sm font-bold text-white backdrop-blur-md hover:bg-white/22 disabled:opacity-60"
            >
              {busyAction === "save" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Salvar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
