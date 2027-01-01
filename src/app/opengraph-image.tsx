import { ImageResponse } from "next/og";

export const alt = "ViTrip · Seu assistente editorial de viagem";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const HIGHLIGHTS = [
  "Mapa e roteiro",
  "Guia gastronômico",
  "Passaporte e Stories",
  "Carteira offline",
] as const;

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "row",
          alignItems: "stretch",
          justifyContent: "space-between",
          backgroundColor: "#FFF8F6",
          backgroundImage:
            "radial-gradient(circle at 86% 18%, rgba(253, 88, 50, 0.16), transparent 44%), radial-gradient(circle at 10% 92%, rgba(177, 36, 0, 0.08), transparent 42%)",
          padding: "56px 64px",
          color: "#271814",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Coluna editorial esquerda */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "690px",
            paddingRight: "28px",
          }}
        >
          {/* Topo: selo + marca */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "24px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                alignSelf: "flex-start",
                gap: "10px",
                backgroundColor: "#FFFFFF",
                border: "1.5px solid #E4BEB6",
                borderRadius: "999px",
                padding: "9px 18px",
                fontSize: "19px",
                fontWeight: 700,
                color: "#5B403A",
              }}
            >
              <div
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "999px",
                  backgroundColor: "#0F766E",
                }}
              />
              <span>Código aberto · BYOK Multi-IA · Offline</span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "14px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: "40px",
                  fontWeight: 800,
                  letterSpacing: "-0.03em",
                  color: "#271814",
                }}
              >
                <span>Vi</span>
                <span style={{ color: "#B12400" }}>Trip</span>
              </div>
              <div
                style={{
                  height: "24px",
                  width: "2px",
                  backgroundColor: "#E4BEB6",
                }}
              />
              <span
                style={{
                  fontSize: "21px",
                  fontWeight: 600,
                  color: "#5B403A",
                }}
              >
                Gestão de Viagens
              </span>
            </div>
          </div>

          {/* Headline principal */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "18px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "54px",
                fontWeight: 800,
                lineHeight: 1.08,
                letterSpacing: "-0.03em",
                color: "#271814",
              }}
            >
              Seu assistente editorial de viagem.
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "24px",
                lineHeight: 1.4,
                color: "#5B403A",
                fontWeight: 500,
              }}
            >
              Monte roteiros reais com a sua chave de IA, consulte o mapa na rua
              e guarde reservas e PDFs no modo avião.
            </div>
          </div>

          {/* Chips de recursos */}
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              flexWrap: "wrap",
              gap: "10px",
            }}
          >
            {HIGHLIGHTS.map((item) => (
              <div
                key={item}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  backgroundColor: "#FFF0ED",
                  border: "1.5px solid #E4BEB6",
                  borderRadius: "14px",
                  padding: "10px 16px",
                  fontSize: "18px",
                  fontWeight: 700,
                  color: "#271814",
                }}
              >
                <div
                  style={{
                    width: "8px",
                    height: "8px",
                    borderRadius: "999px",
                    backgroundColor: "#FD5832",
                  }}
                />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Coluna visual direita com mascote Pino */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            width: "356px",
            backgroundColor: "#FFFFFF",
            border: "2px solid #E4BEB6",
            borderRadius: "36px",
            padding: "32px",
            boxShadow: "0 18px 42px rgba(39, 24, 20, 0.1)",
          }}
        >
          {/* Medalhão Terracota com Pino vetorial */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "288px",
              height: "288px",
              borderRadius: "56px",
              backgroundImage:
                "linear-gradient(145deg, #FF7852 0%, #FD5832 46%, #B12400 100%)",
              position: "relative",
            }}
          >
            <svg
              width="224"
              height="224"
              viewBox="0 0 100 100"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <ellipse
                cx="48"
                cy="87"
                rx="20"
                ry="4.2"
                fill="#5A0E00"
                fillOpacity="0.22"
              />
              <path
                d="M56 14C73 14 84 26 83 43C82 59 69 72 52 80C45 83.3 39 81 35 76C23 65 17 53 19 38C21 22 36 14 56 14Z"
                fill="#FFFFFF"
              />
              <circle cx="84" cy="18" r="5.2" fill="#FFDAD2" />
              <ellipse cx="38.5" cy="49.5" rx="3.9" ry="2.3" fill="#FFD1C4" />
              <ellipse cx="70.5" cy="47.5" rx="3.9" ry="2.3" fill="#FFD1C4" />
              <ellipse cx="46" cy="43" rx="3.3" ry="4.5" fill="#271814" />
              <ellipse cx="64" cy="41" rx="3.3" ry="4.5" fill="#271814" />
              <circle cx="47.1" cy="41.4" r="1.15" fill="#FFFFFF" />
              <circle cx="65.1" cy="39.4" r="1.15" fill="#FFFFFF" />
              <path
                d="M49.5 49.2C52.5 54.2 58.6 53.7 60.8 48.2"
                stroke="#271814"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* Cartão resumo inferior */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: "100%",
              gap: "8px",
              paddingTop: "18px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                width: "100%",
              }}
            >
              <span
                style={{
                  fontSize: "20px",
                  fontWeight: 800,
                  color: "#271814",
                }}
              >
                Grátis para sempre
              </span>
              <span
                style={{
                  fontSize: "28px",
                  fontWeight: 800,
                  color: "#B12400",
                }}
              >
                R$ 0
              </span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                width: "100%",
                paddingTop: "10px",
                borderTop: "1.5px solid #FFE2DB",
                fontSize: "17px",
                fontWeight: 600,
                color: "#5B403A",
              }}
            >
              <span>Gemini · OpenAI · Claude</span>
              <span style={{ color: "#B12400", fontWeight: 700 }}>
                vitrip.vercel.app
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
