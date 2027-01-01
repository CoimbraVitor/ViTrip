import { Compass, MapPin, Plane, UtensilsCrossed } from "lucide-react";

export function ProductShowcase() {
  return (
    <div
      id="recursos"
      className="mt-10 rounded-[28px] border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] p-4 shadow-[var(--vitrip-shadow-card)] sm:p-5"
    >
      <div className="grid grid-cols-1 gap-4 text-left sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Mapa e Roteiro */}
        <article className="flex flex-col overflow-hidden rounded-[20px] border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)]">
          <div className="relative h-[156px] overflow-hidden bg-[#FFF0ED] dark:bg-[#2B1C18]">
            {/* Mini mapa cartográfico editorial */}
            <svg
              viewBox="0 0 280 150"
              className="h-full w-full"
              fill="none"
              aria-hidden="true"
            >
              <rect
                width="280"
                height="150"
                className="fill-[#FFF0ED] dark:fill-[#2B1C18]"
              />
              {/* Malha urbana sutil */}
              <path
                d="M0 44L280 34M0 92L280 106M68 0L84 150M176 0L164 150M232 0L244 150"
                className="stroke-[#E4BEB6]/75 dark:stroke-[#5B403A]/70"
                strokeWidth="2"
              />
              <path
                d="M18 124C56 106 88 104 128 84C162 66 202 68 256 44"
                className="stroke-[#005F9D]/20 dark:stroke-[#9CCAFF]/20"
                strokeWidth="12"
                strokeLinecap="round"
              />
              {/* Trajeto do dia em terracota */}
              <path
                d="M52 104C94 94 114 68 148 70C178 72 198 48 228 48"
                stroke="#B12400"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="6 6"
              />
              {/* Pinos numerados 1, 2, 3 */}
              <g>
                <circle cx="52" cy="104" r="12" fill="#B12400" />
                <text
                  x="52"
                  y="108"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="sans-serif"
                >
                  1
                </text>
              </g>
              <g>
                <circle cx="148" cy="70" r="12" fill="#FD5832" />
                <text
                  x="148"
                  y="74"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="sans-serif"
                >
                  2
                </text>
              </g>
              <g>
                <circle cx="228" cy="48" r="12" fill="#271814" />
                <text
                  x="228"
                  y="52"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="sans-serif"
                >
                  3
                </text>
              </g>
            </svg>
            <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-[#B12400] px-2.5 py-0.5 font-mono-spec text-[10.5px] font-bold text-white">
              <MapPin className="h-3 w-3" aria-hidden="true" />
              Dia 1 · 09h30
            </span>
          </div>
          <div className="flex flex-1 flex-col justify-between p-3.5">
            <div>
              <h3 className="font-display text-sm font-bold text-[var(--vitrip-text)]">
                Mapa e roteiro por dia
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--vitrip-muted)]">
                Paradas na ordem certa, tempo a pé entre bairros e atalho direto para o Google Maps.
              </p>
            </div>
            <p className="mt-2.5 font-mono-spec text-[11px] font-semibold text-[var(--vitrip-accent-ink)]">
              3 paradas · 14 min a pé
            </p>
          </div>
        </article>

        {/* Card 2: Restaurantes (4 faixas) */}
        <article className="flex flex-col overflow-hidden rounded-[20px] border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)]">
          <div className="flex min-h-[156px] flex-col justify-between gap-2 bg-[var(--vitrip-surface-low)] p-3.5">
            <div className="flex items-center justify-between">
              <span className="vitrip-badge-indispensavel inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold">
                <UtensilsCrossed className="h-3 w-3" aria-hidden="true" />
                Indispensável
              </span>
              <span className="font-mono-spec text-[11px] font-semibold text-[var(--vitrip-muted)]">
                4 min a pé
              </span>
            </div>
            <div className="rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] p-2.5">
              <p className="font-display text-xs font-bold text-[var(--vitrip-text)]">
                Taberna da Rua das Flores
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--vitrip-muted)]">
                Almoço perto do Chiado · Petiscos tradicionais
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                <span className="vitrip-badge-economico rounded-full px-1.5 py-0.5 text-[9.5px] font-bold">
                  Econômico
                </span>
                <span className="vitrip-badge-custo rounded-full px-1.5 py-0.5 text-[9.5px] font-bold">
                  Custo-Benefício
                </span>
                <span className="vitrip-badge-especial rounded-full px-1.5 py-0.5 text-[9.5px] font-bold">
                  Especial
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-1 flex-col justify-between p-3.5">
            <div>
              <h3 className="font-display text-sm font-bold text-[var(--vitrip-text)]">
                Guia de restaurantes
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--vitrip-muted)]">
                Opções reais perto de cada passeio, separadas em quatro faixas claras de preço.
              </p>
            </div>
            <p className="mt-2.5 font-mono-spec text-[11px] font-semibold text-[var(--vitrip-accent-ink)]">
              R$ 45 a R$ 190 por pessoa
            </p>
          </div>
        </article>

        {/* Card 3: Carteira Offline */}
        <article className="flex flex-col overflow-hidden rounded-[20px] border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)]">
          <div className="flex min-h-[156px] flex-col justify-between gap-2 bg-[var(--vitrip-surface-low)] p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--vitrip-success-bg)] px-2.5 py-0.5 text-[10.5px] font-bold text-[var(--vitrip-success)]">
                <Plane className="h-3 w-3" aria-hidden="true" />
                Modo avião
              </span>
              <span className="font-mono-spec text-[11px] font-bold text-[var(--vitrip-text)]">
                TP 082
              </span>
            </div>
            <div className="rounded-xl border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] p-2.5">
              <div className="flex items-center justify-between font-mono-spec">
                <div>
                  <p className="text-sm font-bold text-[var(--vitrip-text)]">
                    GRU
                  </p>
                  <p className="text-[10px] text-[var(--vitrip-muted)]">16h40</p>
                </div>
                <div className="mx-2 flex-1 border-t border-dashed border-[var(--vitrip-border)]" />
                <div className="text-right">
                  <p className="text-sm font-bold text-[var(--vitrip-text)]">
                    LIS
                  </p>
                  <p className="text-[10px] text-[var(--vitrip-muted)]">06h25</p>
                </div>
              </div>
              <p className="mt-2 border-t border-[var(--vitrip-divider)] pt-1.5 text-[11px] text-[var(--vitrip-muted)]">
                Hotel Chiado · Seguro salvo no celular
              </p>
            </div>
          </div>
          <div className="flex flex-1 flex-col justify-between p-3.5">
            <div>
              <h3 className="font-display text-sm font-bold text-[var(--vitrip-text)]">
                Carteira e documentos offline
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--vitrip-muted)]">
                Voos, reservas de hotel, seguro e anexos acessíveis mesmo sem sinal de internet.
              </p>
            </div>
            <p className="mt-2.5 font-mono-spec text-[11px] font-semibold text-[var(--vitrip-success)]">
              Abre sem conexão
            </p>
          </div>
        </article>

        {/* Card 4: Passaporte + Stories */}
        <article className="flex flex-col overflow-hidden rounded-[20px] border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)]">
          <div className="relative flex min-h-[156px] flex-col justify-between gap-2 overflow-hidden bg-gradient-to-br from-[#271814] to-[#4A261D] p-3.5 text-white">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 font-mono-spec text-[10.5px] font-bold text-white">
                <Compass className="h-3 w-3" aria-hidden="true" />
                Passaporte
              </span>
              <span className="font-mono-spec text-[10.5px] text-[#FFDAD2]">
                Sem fundo
              </span>
            </div>
            {/* Preview estilo adesivo transparente para Stories */}
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="font-mono-spec text-[10px] tracking-wider text-[#FFB4A3] uppercase">
                  Meu mapa
                </p>
                <p className="font-display text-xl font-extrabold leading-tight">
                  12 países
                </p>
                <p className="font-mono-spec text-[11px] text-white/80">
                  29 cidades · 3 continentes
                </p>
              </div>
              <svg
                viewBox="0 0 88 54"
                className="h-12 w-20 shrink-0 opacity-95"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 18C18 11 29 10 35 16C39 20 35 28 29 31C23 34 15 30 12 24Z"
                  fill="#FD5832"
                />
                <path
                  d="M44 14C52 10 64 12 71 18C76 23 74 34 66 37C58 40 48 34 44 26Z"
                  fill="#FFB4A3"
                />
                <path
                  d="M27 36C31 35 37 38 38 44C38 48 33 50 29 47C25 45 24 38 27 36Z"
                  fill="#FD5832"
                />
                <circle cx="58" cy="24" r="3" fill="#FFFFFF" />
                <circle cx="24" cy="21" r="3" fill="#FFFFFF" />
              </svg>
            </div>
          </div>
          <div className="flex flex-1 flex-col justify-between p-3.5">
            <div>
              <h3 className="font-display text-sm font-bold text-[var(--vitrip-text)]">
                Passaporte para os Stories
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--vitrip-muted)]">
                Registre os países visitados e gere um adesivo transparente pronto para compartilhar.
              </p>
            </div>
            <p className="mt-2.5 font-mono-spec text-[11px] font-semibold text-[var(--vitrip-accent-ink)]">
              Mapa e bandeiras reais
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}
