import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";

const PAGE_TITLE = "Termos de Uso";
const PAGE_DESCRIPTION =
  "Regras simples de uso do ViTrip: software gratuito e open-source, responsabilidade na conferência de dados de viagem, uso de chaves BYOK e limites para PDFs.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/termos",
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "/termos",
    siteName: "ViTrip",
    title: `${PAGE_TITLE} · ViTrip`,
    description: PAGE_DESCRIPTION,
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "ViTrip · Seu assistente editorial de viagem",
      },
    ],
  },
};

export default function TermosPage() {
  return (
    <LegalPageShell
      currentPage="termos"
      eyebrow="Regras de uso"
      title="Termos de Uso"
      summary="Compromissos claros para usar o ViTrip sem surpresas, em português direto e sem letras miúdas."
      updatedLabel="Versão vigente · Software gratuito e open-source"
    >
      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[var(--vitrip-text)]">
          1. Software gratuito e aberto, fornecido &quot;como está&quot;
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          O ViTrip é um aplicativo gratuito e de código aberto criado para ajudar
          você a organizar roteiros, mapas, restaurantes e documentos de viagem.
          Ele é oferecido &quot;como está&quot;, sem promessa de disponibilidade
          contínua nem garantia contra falhas técnicas ou mudanças de
          funcionalidades.
        </p>
      </section>

      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[var(--vitrip-text)]">
          2. Conferência de horários, reservas e sugestões de IA
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          Roteiros, endereços, faixas de preço, dicas locais e dados extraídos de
          PDFs por inteligência artificial servem como apoio para o seu
          planejamento. Modelos de IA podem cometer erros ou trazer informações
          desatualizadas.
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          A responsabilidade final de conferir horários de voo, endereços de
          hotel, regras de visto, vacinas, funcionamento de atrações e reservas
          pagas é sempre do viajante, direto nas fontes oficiais das empresas e
          órgãos responsáveis.
        </p>
      </section>

      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[var(--vitrip-text)]">
          3. Consumo de cota nas suas chaves de IA (BYOK)
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          Para gerar roteiros, sugerir lugares ou ler documentos com IA, você
          conecta sua própria chave de API (Gemini, OpenAI, Claude, Groq ou
          OpenRouter). Todo consumo de cota gratuita ou cobrança eventual ocorre
          diretamente na sua conta junto ao provedor escolhido, seguindo os
          limites e preços daquela plataforma. O ViTrip não cobra taxa extra e
          só dispara chamadas de IA quando você clica em uma ação.
        </p>
      </section>

      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[var(--vitrip-text)]">
          4. Envio de PDFs e proibição de abuso
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          O armazenamento de arquivos PDF existe exclusivamente para guardar
          comprovantes legítimos das suas viagens, como passagens, reservas de
          hospedagem, seguro e ingressos, respeitando o limite de tamanho por
          arquivo definido no aplicativo.
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          É proibido enviar arquivos maliciosos, conteúdo ilegal, material que
          viole direitos de terceiros ou explorar o armazenamento e as rotas do
          serviço de forma automatizada ou abusiva. Contas usadas para abuso
          podem ter arquivos removidos ou o acesso suspenso sem aviso prévio.
        </p>
      </section>

      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[var(--vitrip-text)]">
          5. Privacidade e atualizações
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          O tratamento das suas informações pessoais e das chaves cadastradas
          está detalhado na nossa{" "}
          <Link
            href="/privacidade"
            className="font-semibold text-[var(--vitrip-accent-ink)] underline underline-offset-2 hover:text-[var(--vitrip-text)]"
          >
            Política de Privacidade
          </Link>
          . Estes termos podem ser atualizados conforme o ViTrip evolui, e a
          versão publicada nesta página passa a valer a partir da data da
          alteração.
        </p>
        <p className="mt-3 text-sm text-[var(--vitrip-muted)]">
          Dúvidas ou sugestões sobre o projeto podem ser enviadas em{" "}
          <a
            href="https://github.com/CoimbraVitor"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[var(--vitrip-accent-ink)] underline underline-offset-2 hover:text-[var(--vitrip-text)]"
          >
            github.com/CoimbraVitor
          </a>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
