"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { PinoMascot } from "@/components/brand/ViTripLogo";
import { searchCountries } from "@/domain/countries";

export interface PinoLoadingScreenProps {
  destination: string;
  country?: string;
  startDate?: string;
  endDate?: string;
  stage: 1 | 2 | 3;
  percent?: number;
  estimatedSecondsLeft?: number;
  statusOverride?: string | null;
  currentDayIndex?: number;
  totalTargetDays?: number;
  onCancel?: () => void;
}

const MONTH_ABBR_PT = [
  "JAN",
  "FEV",
  "MAR",
  "ABR",
  "MAI",
  "JUN",
  "JUL",
  "AGO",
  "SET",
  "OUT",
  "NOV",
  "DEZ",
] as const;

interface PostcardTip {
  lead: string;
  highlight: string;
  tail: string;
}

function fold(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function computeTripDays(startDate?: string, endDate?: string): number | null {
  if (!startDate || !endDate) return null;
  const s = Date.parse(`${startDate}T00:00:00Z`);
  const e = Date.parse(`${endDate}T00:00:00Z`);
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return null;
  return Math.round((e - s) / 86_400_000) + 1;
}

function buildPostcardStamp(country?: string, startDate?: string): string {
  const matched = country ? searchCountries(country, 1)[0] ?? null : null;
  const countryCode = matched?.code ?? "TRIP";
  let monthPart = "";
  if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    const m = Number(startDate.slice(5, 7));
    if (m >= 1 && m <= 12) {
      monthPart = MONTH_ABBR_PT[m - 1];
    }
  }
  return monthPart ? `${countryCode} · ${monthPart}` : countryCode;
}

function getDestinationPostcards(
  destination: string,
  country?: string
): PostcardTip[] {
  const key = fold(`${destination} ${country ?? ""}`);

  if (key.includes("montevideu") || key.includes("montevideo") || key.includes("punta") || key.includes("uruguai")) {
    return [
      {
        lead: "Em Montevidéu, várias parrillas e museus ",
        highlight: "fecham às segundas",
        tail: ". Já estamos distribuindo os passeios conforme o dia da semana.",
      },
      {
        lead: "Em Punta del Este no verão, restaurantes disputados como Lo de Tere e La Huella ",
        highlight: "pedem reserva antecipada",
        tail: ". Separamos os avisos ao lado de cada mesa.",
      },
      {
        lead: "Na troca de Montevidéu para Punta, parar em Casapueblo ",
        highlight: "antes do pôr do sol",
        tail: " economiza um bate-volta extra nos dias seguintes.",
      },
    ];
  }

  if (key.includes("paris") || key.includes("franca")) {
    return [
      {
        lead: "Em Paris, o Louvre ",
        highlight: "fecha às terças e o Museu d'Orsay às segundas",
        tail: ". O roteiro organiza os bairros levando em conta o calendário real.",
      },
      {
        lead: "Agrupar passeios por arrondissement ",
        highlight: "evita cruzar o Sena várias vezes no mesmo dia",
        tail: " e deixa sobrar tempo para sentar em um bistrô sem pressa.",
      },
      {
        lead: "Os bouillons clássicos e bistrôs famosos ",
        highlight: "têm filas menores às 12h ou após 21h",
        tail: ". Destacamos o prato famoso e o aviso de reserva em cada sugestão.",
      },
    ];
  }

  if (key.includes("londres") || key.includes("london") || key.includes("reino unido")) {
    return [
      {
        lead: "Os grandes museus nacionais de Londres têm ",
        highlight: "entrada gratuita com horário reservado online",
        tail: ", enquanto museus temáticos como o Freud Museum abrem em dias específicos.",
      },
      {
        lead: "O Borough Market ",
        highlight: "fecha às segundas-feiras",
        tail: ". Conferimos os dias da semana antes de encaixar mercados e passeios.",
      },
      {
        lead: "Combinar Westminster, South Bank e City por região ",
        highlight: "reduz trocas longas de metrô",
        tail: " e valoriza o trajeto a pé ao longo do Tâmisa.",
      },
    ];
  }

  if (key.includes("lisboa") || key.includes("porto") || key.includes("portugal")) {
    return [
      {
        lead: "Em Lisboa, muitos monumentos de Belém e museus ",
        highlight: "fecham às segundas-feiras",
        tail: ". O Pino distribui os passeios respeitando as datas exatas da viagem.",
      },
      {
        lead: "Organizar Alfama, Baixa e Chiado em sequência ",
        highlight: "poupa subidas desnecessárias",
        tail: " e aproveita mirantes e elevadores históricos no sentido mais leve.",
      },
      {
        lead: "Tascas tradicionais e restaurantes famosos ",
        highlight: "lotam rápido no jantar",
        tail: ". Você verá quais mesas valem reserva prévia na aba Restaurantes.",
      },
    ];
  }

  const destLabel = destination.trim() || "seu destino";
  return [
    {
      lead: `Em ${destLabel}, museus e restaurantes tradicionais costumam `,
      highlight: "fechar em dias fixos da semana",
      tail: ". Estamos cruzando cada data real do calendário antes de montar o roteiro.",
    },
    {
      lead: "Cada dia agrupa atrações em ",
      highlight: "bairros próximos entre si",
      tail: " para evitar deslocamentos em zigue-zague e sobrar tempo livre.",
    },
    {
      lead: "Todas as paradas e restaurantes passam por ",
      highlight: "conferência em bases geográficas reais",
      tail: ". Itens sem confirmação externa aparecem sinalizados para conferir no Maps.",
    },
  ];
}

function getStagePhrases(stage: 1 | 2 | 3, destination: string): string[] {
  const dest = destination.trim() || "seu destino";
  if (stage === 1) {
    return [
      `Conferindo os clássicos e garimpos de ${dest}…`,
      "Checando os dias da semana e a ordem das cidades…",
    ];
  }
  if (stage === 2) {
    return [
      "Agrupando passeios por bairro para evitar zigue-zague…",
      "Encaixando cada parada no melhor horário do dia…",
    ];
  }
  return [
    "Separando restaurantes perto de cada parada…",
    "Conferindo endereços reais no mapa antes de finalizar…",
  ];
}

export function PinoLoadingScreen({
  destination,
  country,
  startDate,
  endDate,
  stage,
  percent,
  estimatedSecondsLeft,
  statusOverride,
  currentDayIndex,
  totalTargetDays,
  onCancel,
}: PinoLoadingScreenProps) {
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [tipIdx, setTipIdx] = useState(0);

  const stagePhrases = useMemo(
    () => getStagePhrases(stage, destination),
    [stage, destination]
  );
  const postcards = useMemo(
    () => getDestinationPostcards(destination, country),
    [destination, country]
  );
  const tripDays = useMemo(
    () => computeTripDays(startDate, endDate),
    [startDate, endDate]
  );
  const stamp = useMemo(
    () => buildPostcardStamp(country, startDate),
    [country, startDate]
  );

  useEffect(() => {
    setPhraseIdx(0);
  }, [stage]);

  useEffect(() => {
    const phraseTimer = window.setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % stagePhrases.length);
    }, 3400);
    const tipTimer = window.setInterval(() => {
      setTipIdx((prev) => (prev + 1) % postcards.length);
    }, 5200);
    return () => {
      window.clearInterval(phraseTimer);
      window.clearInterval(tipTimer);
    };
  }, [stagePhrases.length, postcards.length]);

  const effectivePercent =
    typeof percent === "number"
      ? Math.max(8, Math.min(98, percent))
      : stage === 1
        ? 28
        : stage === 2
          ? 64
          : 88;

  const effectiveEta =
    typeof estimatedSecondsLeft === "number"
      ? Math.max(2, estimatedSecondsLeft)
      : stage === 1
        ? 20
        : stage === 2
          ? 12
          : 5;

  const activePhrase =
    statusOverride && statusOverride.trim().length > 0
      ? statusOverride
      : stagePhrases[phraseIdx % stagePhrases.length];

  const activePostcard = postcards[tipIdx % postcards.length];
  const destPillText = tripDays
    ? `${destination || "Sua viagem"} · ${tripDays} ${tripDays === 1 ? "dia" : "dias"}`
    : destination || "Sua viagem";
  const hasDayProgress =
    typeof currentDayIndex === "number" &&
    typeof totalTargetDays === "number" &&
    currentDayIndex >= 1 &&
    totalTargetDays >= 1;
  const progressCounterLabel = hasDayProgress
    ? `Dia ${currentDayIndex} de ${totalTargetDays}`
    : `Etapa ${stage} de 3`;

  return (
    <section
      data-testid="pino-loading-screen"
      role="status"
      aria-live="polite"
      aria-label={`Montando roteiro: ${progressCounterLabel}`}
      className="relative mx-auto flex min-h-[540px] w-full max-w-xl flex-col justify-between overflow-hidden rounded-[28px] border border-[var(--vitrip-border)] bg-[var(--vitrip-bg)] px-6 py-8 shadow-[var(--vitrip-shadow-card)] sm:px-8 sm:py-10"
    >
      <style>{`
        @keyframes vitrip-arc-dash {
          from { stroke-dashoffset: 0; }
          to { stroke-dashoffset: -48; }
        }
        .vitrip-pino-arc {
          animation: vitrip-arc-dash 4.8s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .vitrip-pino-arc {
            animation: none !important;
          }
        }
      `}</style>

      {/* Sun Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-16 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(253,88,50,0.16)_0%,rgba(253,180,120,0.06)_48%,transparent_72%)] dark:bg-[radial-gradient(circle,rgba(253,88,50,0.22)_0%,rgba(177,36,0,0.08)_48%,transparent_72%)]"
      />

      {/* Animated Dashed Flight Arc */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute top-14 -left-4 h-48 w-[calc(100%+2rem)] opacity-50"
        viewBox="0 0 430 220"
        fill="none"
        preserveAspectRatio="none"
      >
        <path
          className="vitrip-pino-arc"
          d="M-10 175 C 80 55, 220 20, 310 95 C 350 128, 390 118, 440 70"
          stroke="var(--vitrip-border)"
          strokeWidth="2.2"
          strokeDasharray="5 7"
          strokeLinecap="round"
        />
        <circle cx="94" cy="88" r="3.5" fill="#FD5832" />
        <circle cx="332" cy="112" r="3.5" fill="#005F9D" />
      </svg>

      {/* Top Destination Pill */}
      <div className="relative z-10 flex justify-center">
        <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)]/90 px-4 py-2 text-xs font-bold text-[var(--vitrip-muted)] shadow-sm">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full bg-[#FD5832] shadow-[0_0_0_4px_rgba(253,88,50,0.18)]"
          />
          <span className="truncate">{destPillText}</span>
        </div>
      </div>

      {/* Center Hero: Pino + Title + Phrase + Clean Progress Bar */}
      <div className="relative z-10 my-6 flex flex-col items-center text-center">
        <div className="relative flex h-32 w-32 items-center justify-center">
          {/* Decorative vector sparkles (SVG, zero emojis) */}
          <svg
            aria-hidden="true"
            className="absolute top-2 right-2 h-4 w-4 text-[#FD5832] opacity-75"
            viewBox="0 0 16 16"
            fill="currentColor"
          >
            <path d="M8 0L9.8 6.2L16 8L9.8 9.8L8 16L6.2 9.8L0 8L6.2 6.2L8 0Z" />
          </svg>
          <svg
            aria-hidden="true"
            className="absolute bottom-6 left-1 h-3 w-3 text-[#F59E0B] opacity-80"
            viewBox="0 0 16 16"
            fill="currentColor"
          >
            <path d="M8 0L9.8 6.2L16 8L9.8 9.8L8 16L6.2 9.8L0 8L6.2 6.2L8 0Z" />
          </svg>

          <PinoMascot
            mood="thinking"
            floating
            className="h-28 w-28"
            label="Pino planejando o roteiro"
          />
        </div>

        <h2 className="font-display mt-3 max-w-[300px] text-2xl font-extrabold leading-tight tracking-tight text-[var(--vitrip-text)]">
          O Pino está montando o seu roteiro
        </h2>

        <p
          data-testid="pino-status-phrase"
          className="mt-2.5 max-w-[310px] text-sm font-semibold leading-snug text-[var(--vitrip-accent-ink)]"
        >
          {activePhrase}
        </p>

        {/* Clean Progress Track */}
        <div className="mt-7 w-full max-w-md">
          <div
            role="progressbar"
            aria-valuenow={effectivePercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={progressCounterLabel}
            className="h-2 w-full overflow-hidden rounded-full bg-[var(--vitrip-surface-subtle)]"
          >
            <div
              style={{ width: `${effectivePercent}%` }}
              className="h-full rounded-full bg-gradient-to-r from-[#FD5832] to-[#B12400] transition-[width] duration-500 ease-out motion-reduce:transition-none"
            />
          </div>

          <div className="font-mono-spec mt-2.5 flex items-center justify-between text-xs font-bold text-[var(--vitrip-muted)]">
            <span data-testid="pino-stage-label">{progressCounterLabel}</span>
            <span data-testid="pino-eta-label">~{effectiveEta}s restantes</span>
          </div>

          <p className="mt-3.5 text-xs font-medium text-[var(--vitrip-muted)]">
            {hasDayProgress
              ? "Cada dia é conferido separadamente para garantir lugares reais."
              : "Levamos alguns segundos para conferir horários e locais reais."}
          </p>

          {onCancel ? (
            <div className="mt-5 flex flex-col items-center gap-2">
              <button
                type="button"
                data-testid="cancel-generation-btn"
                onClick={onCancel}
                className="vitrip-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-[var(--vitrip-border-strong)] bg-[var(--vitrip-surface)] px-5 text-xs font-semibold text-[var(--vitrip-text)] shadow-sm transition-colors hover:bg-[var(--vitrip-surface-subtle)]"
              >
                <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Cancelar geração</span>
              </button>
              <p
                data-testid="cancel-generation-hint"
                className="text-xs font-medium text-[var(--vitrip-muted)]"
              >
                Se cancelar, seu roteiro anterior continua intacto.
              </p>
            </div>
          ) : null}
        </div>
      </div>

      {/* Editorial Postcard with Destination Tip */}
      <aside
        aria-label="Dica do destino enquanto o roteiro fica pronto"
        className="relative z-10 overflow-hidden rounded-[22px] border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] p-4 shadow-sm sm:p-5"
      >
        <div
          aria-hidden="true"
          className="absolute top-0 right-0 left-0 h-[3.5px] opacity-80"
          style={{
            background:
              "repeating-linear-gradient(-45deg, #FD5832 0px, #FD5832 10px, transparent 10px, transparent 16px, #005F9D 16px, #005F9D 26px, transparent 26px, transparent 32px)",
          }}
        />

        <div className="mb-2 flex items-center justify-between gap-2 pt-1">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--vitrip-accent-ink)]">
            Enquanto o Pino planeja
          </span>
          <span className="font-mono-spec -rotate-2 rounded-md border border-dashed border-[var(--vitrip-border)] px-2 py-0.5 text-[10.5px] font-bold tracking-wider text-[var(--vitrip-muted)]">
            {stamp}
          </span>
        </div>

        <p
          data-testid="pino-postcard-tip"
          className="text-sm leading-relaxed font-medium text-[var(--vitrip-muted)]"
        >
          {activePostcard.lead}
          <strong className="font-bold text-[var(--vitrip-text)]">
            {activePostcard.highlight}
          </strong>
          {activePostcard.tail}
        </p>

        <div className="mt-3 flex items-center gap-1.5" role="tablist" aria-label="Dicas do destino">
          {postcards.map((_, idx) => {
            const active = idx === tipIdx % postcards.length;
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Ver dica ${idx + 1} de ${postcards.length}`}
                onClick={() => setTipIdx(idx)}
                className="flex min-h-8 min-w-6 items-center justify-center"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-200 ${
                    active
                      ? "w-5 bg-[#FD5832]"
                      : "w-1.5 bg-[var(--vitrip-border)]"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </aside>
    </section>
  );
}
