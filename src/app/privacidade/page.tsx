import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";

const PAGE_TITLE = "Política de Privacidade";
const PAGE_DESCRIPTION =
  "Como o ViTrip guarda seus dados de viagem, protege chaves de IA com AES-256-GCM, isola contas no Supabase e respeita a LGPD sem rastreadores de anúncio.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/privacidade",
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "/privacidade",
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

export default function PrivacidadePage() {
  return (
    <LegalPageShell
      currentPage="privacidade"
      eyebrow="LGPD e transparência"
      title="Política de Privacidade"
      summary="Explicação direta sobre quais dados guardamos, como sua conta fica isolada, como protegemos suas chaves de IA e como excluir tudo quando quiser."
      updatedLabel="Versão vigente · Lei 13.709/2018 (LGPD)"
    >
      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[var(--vitrip-text)]">
          1. Quais dados armazenamos
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          Guardamos apenas o necessário para o aplicativo funcionar na sua conta:
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          <li>
            <strong className="text-[var(--vitrip-text)]">
              Dados de acesso:
            </strong>{" "}
            seu e-mail e a autenticação gerenciada pelo Supabase Auth.
          </li>
          <li>
            <strong className="text-[var(--vitrip-text)]">
              Conteúdo das viagens:
            </strong>{" "}
            destinos, datas, roteiros, restaurantes salvos, registros de
            passaporte, lista de mala, observações e dados que você optar por
            preencher na carteira de viagem.
          </li>
          <li>
            <strong className="text-[var(--vitrip-text)]">
              Documentos PDF enviados:
            </strong>{" "}
            comprovantes de voo, hotel, seguro ou ingressos que você anexar para
            leitura ou consulta na viagem.
          </li>
          <li>
            <strong className="text-[var(--vitrip-text)]">
              Preferências de IA (opcional):
            </strong>{" "}
            as chaves de API que você decidir cadastrar para usar sua própria
            cota nos provedores de inteligência artificial.
          </li>
        </ul>
      </section>

      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[var(--vitrip-text)]">
          2. Isolamento entre contas no banco de dados
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          O ViTrip separa os dados de cada viajante por meio de regras de
          segurança por linha (Row Level Security, ou RLS) no banco PostgreSQL
          do Supabase. Cada leitura, edição ou exclusão verifica a identidade
          autenticada no servidor. Uma conta só enxerga as próprias viagens, os
          próprios PDFs e as próprias configurações.
        </p>
      </section>

      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[var(--vitrip-text)]">
          3. Proteção das suas chaves de IA (BYOK)
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          Quando você salva uma chave de API do Gemini, OpenAI, Claude, Groq ou
          OpenRouter, ela é criptografada no servidor com o algoritmo{" "}
          <strong className="text-[var(--vitrip-text)]">AES-256-GCM</strong>{" "}
          antes de ser gravada no banco. A chave original nunca volta para o
          navegador e só é descriptografada em memória, no servidor, no instante
          em que você clica para gerar um roteiro, extrair dados de um PDF ou
          pedir sugestões. Você pode trocar ou apagar qualquer chave na tela de
          Ajustes quando quiser.
        </p>
      </section>

      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[var(--vitrip-text)]">
          4. Serviços de terceiros envolvidos
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          Para colocar o ViTrip no ar sem cobrar mensalidade, usamos poucos
          serviços essenciais:
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          <li>
            <strong className="text-[var(--vitrip-text)]">Supabase:</strong>{" "}
            autenticação, banco de dados PostgreSQL com RLS e armazenamento
            privado dos PDFs anexados.
          </li>
          <li>
            <strong className="text-[var(--vitrip-text)]">Vercel:</strong>{" "}
            hospedagem da interface web e das rotas de servidor do aplicativo.
          </li>
          <li>
            <strong className="text-[var(--vitrip-text)]">
              Provedor de IA escolhido por você:
            </strong>{" "}
            quando você aciona um recurso de IA, o texto necessário daquele
            pedido é enviado ao provedor cuja chave você configurou (Gemini,
            OpenAI, Claude, Groq ou OpenRouter). Nenhuma chamada de IA acontece
            em segundo plano sem o seu clique. O tratamento desse envio segue a
            política do provedor escolhido.
          </li>
        </ul>
      </section>

      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[var(--vitrip-text)]">
          5. Cookies e ausência de rastreadores
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          Usamos apenas cookies estritamente necessários para manter sua sessão
          autenticada de forma segura e armazenamento local do navegador para
          lembrar preferências básicas, como tema claro ou escuro e cache
          offline da sua viagem.
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          O ViTrip não carrega cookies de publicidade, pixels de redes sociais
          nem scripts de venda de dados. Por isso você não precisa fechar
          janelas de consentimento de cookies para navegar aqui.
        </p>
      </section>

      <section className="vitrip-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[var(--vitrip-text)]">
          6. Seus direitos na LGPD e como excluir conta e dados
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          Você tem direito a acessar, corrigir e excluir os seus dados pessoais
          a qualquer momento, conforme a Lei Geral de Proteção de Dados (Lei
          13.709/2018).
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-[var(--vitrip-muted)]">
          <li>
            <strong className="text-[var(--vitrip-text)]">
              Dentro do aplicativo:
            </strong>{" "}
            você pode excluir viagens, documentos PDF anexados, registros do
            passaporte e chaves de IA cadastradas na hora.
          </li>
          <li>
            <strong className="text-[var(--vitrip-text)]">
              Exclusão completa da conta:
            </strong>{" "}
            para remover permanentemente seu login e qualquer registro restante
            associado ao seu e-mail, abra uma solicitação em{" "}
            <a
              href="https://github.com/CoimbraVitor"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--vitrip-accent-ink)] underline underline-offset-2 hover:text-[var(--vitrip-text)]"
            >
              github.com/CoimbraVitor
            </a>{" "}
            informando o e-mail cadastrado. Também recomendamos apagar suas
            chaves de IA em Ajustes antes do pedido.
          </li>
        </ul>
        <p className="mt-4 text-sm text-[var(--vitrip-muted)]">
          Consulte também os nossos{" "}
          <Link
            href="/termos"
            className="font-semibold text-[var(--vitrip-accent-ink)] underline underline-offset-2 hover:text-[var(--vitrip-text)]"
          >
            Termos de Uso
          </Link>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
