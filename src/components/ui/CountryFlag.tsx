import type { ReactNode } from "react";

interface CountryFlagProps {
  code: string;
  name?: string;
  className?: string;
}

type FlagDrawer = () => ReactNode;

function horizontalTricolor(top: string, mid: string, bot: string): FlagDrawer {
  const Drawer: FlagDrawer = () => (
    <>
      <rect width="36" height="8" fill={top} />
      <rect y="8" width="36" height="8" fill={mid} />
      <rect y="16" width="36" height="8" fill={bot} />
    </>
  );
  return Drawer;
}

function verticalTricolor(left: string, mid: string, right: string): FlagDrawer {
  const Drawer: FlagDrawer = () => (
    <>
      <rect width="12" height="24" fill={left} />
      <rect x="12" width="12" height="24" fill={mid} />
      <rect x="24" width="12" height="24" fill={right} />
    </>
  );
  return Drawer;
}

function horizontalBicolor(top: string, bot: string): FlagDrawer {
  const Drawer: FlagDrawer = () => (
    <>
      <rect width="36" height="12" fill={top} />
      <rect y="12" width="36" height="12" fill={bot} />
    </>
  );
  return Drawer;
}

function nordicCross(bg: string, outer: string, inner?: string): FlagDrawer {
  const Drawer: FlagDrawer = () => (
    <>
      <rect width="36" height="24" fill={bg} />
      <rect x="10" width="5.2" height="24" fill={outer} />
      <rect y="9.4" width="36" height="5.2" fill={outer} />
      {inner ? (
        <>
          <rect x="11.3" width="2.6" height="24" fill={inner} />
          <rect y="10.7" width="36" height="2.6" fill={inner} />
        </>
      ) : null}
    </>
  );
  return Drawer;
}

function fivePointStar(cx: number, cy: number, r: number): string {
  const points: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? r : r * 0.42;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    points.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return points.join(" ");
}

const FLAG_DRAWERS: Record<string, FlagDrawer> = {
  // South America
  BR: () => (
    <>
      <rect width="36" height="24" fill="#009C3B" />
      <polygon points="18,2.6 32.5,12 18,21.4 3.5,12" fill="#FFDF00" />
      <circle cx="18" cy="12" r="5" fill="#002776" />
      <path
        d="M13.3 10.7C16.2 9.7 20.1 10.4 22.8 12.6"
        stroke="#FFFFFF"
        strokeWidth="1.2"
        fill="none"
      />
    </>
  ),
  UY: () => (
    <>
      <rect width="36" height="24" fill="#FFFFFF" />
      <rect y="2.7" width="36" height="2.7" fill="#0038A8" />
      <rect y="8.1" width="36" height="2.7" fill="#0038A8" />
      <rect y="13.5" width="36" height="2.7" fill="#0038A8" />
      <rect y="18.9" width="36" height="2.7" fill="#0038A8" />
      <rect width="14" height="13.5" fill="#FFFFFF" />
      <circle
        cx="7"
        cy="6.75"
        r="3.4"
        fill="#FCD116"
        stroke="#B45309"
        strokeWidth="0.7"
      />
    </>
  ),
  AR: () => (
    <>
      <rect width="36" height="8" fill="#74ACDF" />
      <rect y="8" width="36" height="8" fill="#FFFFFF" />
      <rect y="16" width="36" height="8" fill="#74ACDF" />
      <circle
        cx="18"
        cy="12"
        r="2.4"
        fill="#F6B40E"
        stroke="#854D0E"
        strokeWidth="0.5"
      />
    </>
  ),
  CL: () => (
    <>
      <rect width="36" height="12" fill="#FFFFFF" />
      <rect y="12" width="36" height="12" fill="#D52B1E" />
      <rect width="12" height="12" fill="#0039A6" />
      <polygon points={fivePointStar(6, 6, 3.2)} fill="#FFFFFF" />
    </>
  ),
  PE: verticalTricolor("#D91023", "#FFFFFF", "#D91023"),
  CO: () => (
    <>
      <rect width="36" height="12" fill="#FCD116" />
      <rect y="12" width="36" height="6" fill="#003893" />
      <rect y="18" width="36" height="6" fill="#CE1126" />
    </>
  ),
  EC: () => (
    <>
      <rect width="36" height="12" fill="#FFDD00" />
      <rect y="12" width="36" height="6" fill="#034EA2" />
      <rect y="18" width="36" height="6" fill="#ED1C24" />
      <circle cx="18" cy="12" r="2.2" fill="#8B5A2B" />
    </>
  ),
  BO: horizontalTricolor("#D52B1E", "#F9E300", "#007934"),
  PY: () => (
    <>
      <rect width="36" height="8" fill="#D52B1E" />
      <rect y="8" width="36" height="8" fill="#FFFFFF" />
      <rect y="16" width="36" height="8" fill="#0038A8" />
      <circle
        cx="18"
        cy="12"
        r="2.1"
        fill="#FFFFFF"
        stroke="#007934"
        strokeWidth="0.9"
      />
      <circle cx="18" cy="12" r="0.9" fill="#FCD116" />
    </>
  ),
  VE: () => (
    <>
      <rect width="36" height="8" fill="#CF142B" />
      <rect width="36" height="8" fill="#FFCC00" />
      <rect y="8" width="36" height="8" fill="#00247D" />
      <rect y="16" width="36" height="8" fill="#CF142B" />
      <path
        d="M13 13.5 A5.5 5.5 0 0 1 23 13.5"
        stroke="#FFFFFF"
        strokeWidth="1.2"
        strokeDasharray="1.1 1.4"
        fill="none"
      />
    </>
  ),
  GY: () => (
    <>
      <rect width="36" height="24" fill="#009E49" />
      <polygon points="0,0 36,12 0,24" fill="#FFFFFF" />
      <polygon points="0,1.6 31.5,12 0,22.4" fill="#FCD116" />
      <polygon points="0,0 17,12 0,24" fill="#111111" />
      <polygon points="0,2 14.5,12 0,22" fill="#CE1126" />
    </>
  ),
  SR: () => (
    <>
      <rect width="36" height="24" fill="#377E3F" />
      <rect y="5" width="36" height="14" fill="#FFFFFF" />
      <rect y="7" width="36" height="10" fill="#B40A2D" />
      <polygon points={fivePointStar(18, 12, 3.3)} fill="#ECC81D" />
    </>
  ),

  // North, Central America & Caribbean
  US: () => (
    <>
      <rect width="36" height="24" fill="#FFFFFF" />
      {[0, 2, 4, 6, 8, 10, 12].map((i) => (
        <rect
          key={i}
          y={(i * 24) / 13}
          width="36"
          height={24 / 13}
          fill="#B22234"
        />
      ))}
      <rect width="15.5" height={(7 * 24) / 13} fill="#3C3B6E" />
      {[2.5, 5.5, 8.5, 11.5].map((y) =>
        [2.4, 5.6, 8.8, 12].map((x) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="0.65" fill="#FFFFFF" />
        ))
      )}
    </>
  ),
  CA: () => (
    <>
      <rect width="9" height="24" fill="#D80621" />
      <rect x="9" width="18" height="24" fill="#FFFFFF" />
      <rect x="27" width="9" height="24" fill="#D80621" />
      <path
        d="M18 5.2L19.4 9.2L22.6 8.3L21.3 11.4L23.7 12.6L20.5 14.3L21.1 16.4L18.5 15.6V18.8H17.5V15.6L14.9 16.4L15.5 14.3L12.3 12.6L14.7 11.4L13.4 8.3L16.6 9.2Z"
        fill="#D80621"
      />
    </>
  ),
  MX: () => (
    <>
      <rect width="12" height="24" fill="#006847" />
      <rect x="12" width="12" height="24" fill="#FFFFFF" />
      <rect x="24" width="12" height="24" fill="#CE1126" />
      <circle cx="18" cy="12" r="2.5" fill="#8B5A2B" />
      <circle cx="18" cy="12" r="1.1" fill="#006847" />
    </>
  ),
  CR: () => (
    <>
      <rect width="36" height="4" fill="#002B7F" />
      <rect y="4" width="36" height="4" fill="#FFFFFF" />
      <rect y="8" width="36" height="8" fill="#CE1126" />
      <rect y="16" width="36" height="4" fill="#FFFFFF" />
      <rect y="20" width="36" height="4" fill="#002B7F" />
    </>
  ),
  PA: () => (
    <>
      <rect width="18" height="12" fill="#FFFFFF" />
      <rect x="18" width="18" height="12" fill="#DA121A" />
      <rect y="12" width="18" height="12" fill="#072357" />
      <rect x="18" y="12" width="18" height="12" fill="#FFFFFF" />
      <polygon points={fivePointStar(9, 6, 2.6)} fill="#072357" />
      <polygon points={fivePointStar(27, 18, 2.6)} fill="#DA121A" />
    </>
  ),
  CU: () => (
    <>
      <rect width="36" height="24" fill="#002A8F" />
      <rect y="4.8" width="36" height="4.8" fill="#FFFFFF" />
      <rect y="14.4" width="36" height="4.8" fill="#FFFFFF" />
      <polygon points="0,0 16,12 0,24" fill="#CF142B" />
      <polygon points={fivePointStar(5.6, 12, 2.7)} fill="#FFFFFF" />
    </>
  ),
  DO: () => (
    <>
      <rect width="16" height="10" fill="#002D62" />
      <rect x="20" width="16" height="10" fill="#CE1126" />
      <rect y="14" width="16" height="10" fill="#CE1126" />
      <rect x="20" y="14" width="16" height="10" fill="#002D62" />
      <rect x="16" width="4" height="24" fill="#FFFFFF" />
      <rect y="10" width="36" height="4" fill="#FFFFFF" />
      <circle cx="18" cy="12" r="1.6" fill="#006847" />
    </>
  ),
  JM: () => (
    <>
      <rect width="36" height="24" fill="#009B3A" />
      <polygon points="0,0 18,12 0,24" fill="#111111" />
      <polygon points="36,0 18,12 36,24" fill="#111111" />
      <path
        d="M0 0 L36 24 M36 0 L0 24"
        stroke="#FED100"
        strokeWidth="3.4"
      />
    </>
  ),
  PR: () => (
    <>
      <rect width="36" height="24" fill="#ED0000" />
      <rect y="4.8" width="36" height="4.8" fill="#FFFFFF" />
      <rect y="14.4" width="36" height="4.8" fill="#FFFFFF" />
      <polygon points="0,0 16,12 0,24" fill="#0050F0" />
      <polygon points={fivePointStar(5.6, 12, 2.7)} fill="#FFFFFF" />
    </>
  ),
  AW: () => (
    <>
      <rect width="36" height="24" fill="#418FDE" />
      <rect y="15.5" width="36" height="1.6" fill="#F9D616" />
      <rect y="18.6" width="36" height="1.6" fill="#F9D616" />
      <polygon points="6.5,2.5 7.7,5.3 10.5,6.5 7.7,7.7 6.5,10.5 5.3,7.7 2.5,6.5 5.3,5.3" fill="#D21034" stroke="#FFFFFF" strokeWidth="0.6" />
    </>
  ),
  CW: () => (
    <>
      <rect width="36" height="24" fill="#002B7F" />
      <rect y="15" width="36" height="3.6" fill="#F9E814" />
      <polygon points={fivePointStar(6, 5.5, 1.8)} fill="#FFFFFF" />
      <polygon points={fivePointStar(10.5, 8.8, 2.4)} fill="#FFFFFF" />
    </>
  ),
  BS: () => (
    <>
      <rect width="36" height="8" fill="#00778B" />
      <rect y="8" width="36" height="8" fill="#FFC72C" />
      <rect y="16" width="36" height="8" fill="#00778B" />
      <polygon points="0,0 15,12 0,24" fill="#111111" />
    </>
  ),

  // Europe
  PT: () => (
    <>
      <rect width="14.4" height="24" fill="#006600" />
      <rect x="14.4" width="21.6" height="24" fill="#FF0000" />
      <circle cx="14.4" cy="12" r="4.5" fill="#FFCC00" />
      <rect
        x="12.2"
        y="9.7"
        width="4.4"
        height="4.8"
        rx="1.1"
        fill="#FFFFFF"
        stroke="#C8102E"
        strokeWidth="1"
      />
    </>
  ),
  ES: () => (
    <>
      <rect width="36" height="6" fill="#AA151B" />
      <rect y="6" width="36" height="12" fill="#F1BF00" />
      <rect y="18" width="36" height="6" fill="#AA151B" />
      <rect x="8.5" y="9" width="4" height="6" rx="1" fill="#AA151B" />
    </>
  ),
  FR: verticalTricolor("#002395", "#FFFFFF", "#ED2939"),
  IT: verticalTricolor("#009246", "#FFFFFF", "#CE2B37"),
  DE: horizontalTricolor("#111111", "#DD0000", "#FFCE00"),
  GB: () => (
    <>
      <rect width="36" height="24" fill="#012169" />
      <path d="M0 0 L36 24 M36 0 L0 24" stroke="#FFFFFF" strokeWidth="4.6" />
      <path d="M0 0 L36 24 M36 0 L0 24" stroke="#C8102E" strokeWidth="2.2" />
      <rect x="14.5" width="7" height="24" fill="#FFFFFF" />
      <rect y="8.5" width="36" height="7" fill="#FFFFFF" />
      <rect x="16" width="4" height="24" fill="#C8102E" />
      <rect y="10" width="36" height="4" fill="#C8102E" />
    </>
  ),
  IE: verticalTricolor("#169B62", "#FFFFFF", "#FF883E"),
  NL: horizontalTricolor("#AE1C28", "#FFFFFF", "#21468B"),
  BE: verticalTricolor("#111111", "#FAE042", "#ED2939"),
  LU: horizontalTricolor("#ED2939", "#FFFFFF", "#00A1DE"),
  CH: () => (
    <>
      <rect width="36" height="24" fill="#D52B1E" />
      <rect x="15.5" y="5" width="5" height="14" fill="#FFFFFF" />
      <rect x="11" y="9.5" width="14" height="5" fill="#FFFFFF" />
    </>
  ),
  AT: horizontalTricolor("#ED2939", "#FFFFFF", "#ED2939"),
  GR: () => (
    <>
      <rect width="36" height="24" fill="#0D5EAF" />
      {[1, 3, 5, 7].map((i) => (
        <rect
          key={i}
          y={(i * 24) / 9}
          width="36"
          height={24 / 9}
          fill="#FFFFFF"
        />
      ))}
      <rect width="13.5" height={(5 * 24) / 9} fill="#0D5EAF" />
      <rect x="5.4" width="2.7" height={(5 * 24) / 9} fill="#FFFFFF" />
      <rect y={(2 * 24) / 9} width="13.5" height={24 / 9} fill="#FFFFFF" />
    </>
  ),
  HR: () => (
    <>
      <rect width="36" height="8" fill="#FF0000" />
      <rect y="8" width="36" height="8" fill="#FFFFFF" />
      <rect y="16" width="36" height="8" fill="#171796" />
      <rect x="15.5" y="9" width="5" height="6" rx="1" fill="#FF0000" stroke="#FFFFFF" strokeWidth="0.6" />
    </>
  ),
  CZ: () => (
    <>
      <rect width="36" height="12" fill="#FFFFFF" />
      <rect y="12" width="36" height="12" fill="#D7141A" />
      <polygon points="0,0 18,12 0,24" fill="#11457E" />
    </>
  ),
  PL: horizontalBicolor("#FFFFFF", "#DC143C"),
  HU: horizontalTricolor("#CD2A3E", "#FFFFFF", "#436F4D"),
  SE: nordicCross("#006AA7", "#FECC02"),
  NO: nordicCross("#BA0C2F", "#FFFFFF", "#00205B"),
  DK: nordicCross("#C60C30", "#FFFFFF"),
  FI: nordicCross("#FFFFFF", "#003580"),
  IS: nordicCross("#02529C", "#FFFFFF", "#DC1E35"),
  TR: () => (
    <>
      <rect width="36" height="24" fill="#E30A17" />
      <circle cx="14.5" cy="12" r="5.5" fill="#FFFFFF" />
      <circle cx="16.1" cy="12" r="4.4" fill="#E30A17" />
      <polygon points={fivePointStar(21.2, 12, 2.4)} fill="#FFFFFF" />
    </>
  ),
  RU: horizontalTricolor("#FFFFFF", "#0039A6", "#D52B1E"),
  UA: horizontalBicolor("#005BBB", "#FFD500"),
  RO: verticalTricolor("#002B7F", "#FCD116", "#CE1126"),
  BG: horizontalTricolor("#FFFFFF", "#00966E", "#D62612"),
  SK: () => (
    <>
      <rect width="36" height="8" fill="#FFFFFF" />
      <rect y="8" width="36" height="8" fill="#0B4EA2" />
      <rect y="16" width="36" height="8" fill="#EE1C25" />
      <rect x="8.5" y="8.5" width="4.4" height="6.2" rx="1.2" fill="#EE1C25" stroke="#FFFFFF" strokeWidth="0.7" />
    </>
  ),
  SI: () => (
    <>
      <rect width="36" height="8" fill="#FFFFFF" />
      <rect y="8" width="36" height="8" fill="#005DA4" />
      <rect y="16" width="36" height="8" fill="#ED1C24" />
      <rect x="8" y="6.5" width="3.8" height="4.8" rx="1" fill="#005DA4" stroke="#FFFFFF" strokeWidth="0.6" />
    </>
  ),
  RS: horizontalTricolor("#C6363C", "#0C4076", "#FFFFFF"),
  EE: horizontalTricolor("#0072CE", "#111111", "#FFFFFF"),
  LV: () => (
    <>
      <rect width="36" height="9.6" fill="#9E3039" />
      <rect y="9.6" width="36" height="4.8" fill="#FFFFFF" />
      <rect y="14.4" width="36" height="9.6" fill="#9E3039" />
    </>
  ),
  LT: horizontalTricolor("#FDB913", "#006A44", "#C1272D"),
  MT: () => (
    <>
      <rect width="18" height="24" fill="#FFFFFF" />
      <rect x="18" width="18" height="24" fill="#CF142B" />
      <rect x="4" y="4" width="3" height="3" fill="#CCCCCC" />
    </>
  ),
  CY: () => (
    <>
      <rect width="36" height="24" fill="#FFFFFF" />
      <path d="M11 13 C15 10, 21 9, 25 8 C23 13, 19 15, 13 15 Z" fill="#D57800" />
    </>
  ),
  MC: horizontalBicolor("#CE1126", "#FFFFFF"),
  VA: () => (
    <>
      <rect width="18" height="24" fill="#FFE000" />
      <rect x="18" width="18" height="24" fill="#FFFFFF" />
      <circle cx="27" cy="12" r="3" fill="#D4AF37" />
    </>
  ),
  AD: verticalTricolor("#0018A8", "#FEDF00", "#D0103A"),
  AL: () => (
    <>
      <rect width="36" height="24" fill="#E41E20" />
      <circle cx="18" cy="12" r="4.2" fill="#111111" />
    </>
  ),

  // Asia & Middle East
  JP: () => (
    <>
      <rect width="36" height="24" fill="#FFFFFF" />
      <circle cx="18" cy="12" r="6.2" fill="#BC002D" />
    </>
  ),
  KR: () => (
    <>
      <rect width="36" height="24" fill="#FFFFFF" />
      <circle cx="18" cy="12" r="5.5" fill="#CD2E3A" />
      <path d="M12.5 12 A5.5 5.5 0 0 0 23.5 12 A2.75 2.75 0 0 0 18 12 A2.75 2.75 0 0 1 12.5 12 Z" fill="#0047A0" />
    </>
  ),
  CN: () => (
    <>
      <rect width="36" height="24" fill="#DE2910" />
      <polygon points={fivePointStar(7, 7, 3.2)} fill="#FFDE00" />
      <circle cx="13" cy="4" r="0.9" fill="#FFDE00" />
      <circle cx="14.5" cy="6.5" r="0.9" fill="#FFDE00" />
      <circle cx="14.5" cy="9.5" r="0.9" fill="#FFDE00" />
      <circle cx="13" cy="12" r="0.9" fill="#FFDE00" />
    </>
  ),
  TW: () => (
    <>
      <rect width="36" height="24" fill="#FE0000" />
      <rect width="18" height="12" fill="#000095" />
      <circle cx="9" cy="6" r="3" fill="#FFFFFF" />
    </>
  ),
  HK: () => (
    <>
      <rect width="36" height="24" fill="#DE2910" />
      <circle cx="18" cy="12" r="4.5" fill="#FFFFFF" />
      <circle cx="18" cy="12" r="1.4" fill="#DE2910" />
    </>
  ),
  TH: () => (
    <>
      <rect width="36" height="4" fill="#A51931" />
      <rect y="4" width="36" height="4" fill="#F4F5F8" />
      <rect y="8" width="36" height="8" fill="#2D2A4A" />
      <rect y="16" width="36" height="4" fill="#F4F5F8" />
      <rect y="20" width="36" height="4" fill="#A51931" />
    </>
  ),
  VN: () => (
    <>
      <rect width="36" height="24" fill="#DA251D" />
      <polygon points={fivePointStar(18, 12, 5.2)} fill="#FFFF00" />
    </>
  ),
  ID: horizontalBicolor("#CE1126", "#FFFFFF"),
  SG: () => (
    <>
      <rect width="36" height="12" fill="#ED2939" />
      <rect y="12" width="36" height="12" fill="#FFFFFF" />
      <circle cx="8" cy="6" r="3.4" fill="#FFFFFF" />
      <circle cx="9.2" cy="6" r="2.8" fill="#ED2939" />
      <circle cx="11.5" cy="5.2" r="0.8" fill="#FFFFFF" />
      <circle cx="13" cy="6.8" r="0.8" fill="#FFFFFF" />
      <circle cx="11.2" cy="8" r="0.8" fill="#FFFFFF" />
    </>
  ),
  MY: () => (
    <>
      <rect width="36" height="24" fill="#FFFFFF" />
      {[0, 2, 4, 6, 8, 10, 12].map((i) => (
        <rect
          key={i}
          y={(i * 24) / 14}
          width="36"
          height={24 / 14}
          fill="#CC0001"
        />
      ))}
      <rect width="17" height={12} fill="#010066" />
      <circle cx="7.5" cy="6" r="3.5" fill="#FFCC00" />
      <circle cx="8.8" cy="6" r="3" fill="#010066" />
      <polygon points={fivePointStar(11.8, 6, 2)} fill="#FFCC00" />
    </>
  ),
  PH: () => (
    <>
      <rect width="36" height="12" fill="#0038A8" />
      <rect y="12" width="36" height="12" fill="#CE1126" />
      <polygon points="0,0 15,12 0,24" fill="#FFFFFF" />
      <circle cx="5.2" cy="12" r="2.5" fill="#FCD116" />
    </>
  ),
  IN: () => (
    <>
      <rect width="36" height="8" fill="#FF9933" />
      <rect y="8" width="36" height="8" fill="#FFFFFF" />
      <rect y="16" width="36" height="8" fill="#138808" />
      <circle
        cx="18"
        cy="12"
        r="2.6"
        fill="none"
        stroke="#000080"
        strokeWidth="0.9"
      />
    </>
  ),
  AE: () => (
    <>
      <rect width="36" height="8" fill="#00732F" />
      <rect y="8" width="36" height="8" fill="#FFFFFF" />
      <rect y="16" width="36" height="8" fill="#111111" />
      <rect width="9.5" height="24" fill="#FF0000" />
    </>
  ),
  IL: () => (
    <>
      <rect width="36" height="24" fill="#FFFFFF" />
      <rect y="2.6" width="36" height="2.8" fill="#0038B8" />
      <rect y="18.6" width="36" height="2.8" fill="#0038B8" />
      <polygon
        points="18,7.4 22,14.5 14,14.5"
        fill="none"
        stroke="#0038B8"
        strokeWidth="1"
      />
      <polygon
        points="18,16.6 22,9.5 14,9.5"
        fill="none"
        stroke="#0038B8"
        strokeWidth="1"
      />
    </>
  ),
  JO: () => (
    <>
      <rect width="36" height="8" fill="#111111" />
      <rect y="8" width="36" height="8" fill="#FFFFFF" />
      <rect y="16" width="36" height="8" fill="#007A3D" />
      <polygon points="0,0 15,12 0,24" fill="#CE1126" />
      <circle cx="5.2" cy="12" r="1.4" fill="#FFFFFF" />
    </>
  ),
  QA: () => (
    <>
      <rect width="36" height="24" fill="#8D1B3D" />
      <polygon
        points="0,0 10,0 12.5,2 10,4 12.5,6 10,8 12.5,10 10,12 12.5,14 10,16 12.5,18 10,20 12.5,22 10,24 0,24"
        fill="#FFFFFF"
      />
    </>
  ),
  SA: () => (
    <>
      <rect width="36" height="24" fill="#006C35" />
      <rect x="9" y="10" width="18" height="2.2" rx="1" fill="#FFFFFF" />
      <rect x="11" y="14.5" width="14" height="1.2" rx="0.6" fill="#FFFFFF" />
    </>
  ),
  MV: () => (
    <>
      <rect width="36" height="24" fill="#D21034" />
      <rect x="5" y="4.5" width="26" height="15" fill="#007E3A" />
      <circle cx="19" cy="12" r="4.2" fill="#FFFFFF" />
      <circle cx="20.6" cy="12" r="3.6" fill="#007E3A" />
    </>
  ),

  // Oceania
  AU: () => (
    <>
      <rect width="36" height="24" fill="#00008B" />
      <rect width="16" height="11" fill="#012169" />
      <path d="M0 0 L16 11 M16 0 L0 11" stroke="#FFFFFF" strokeWidth="2.2" />
      <path d="M0 0 L16 11 M16 0 L0 11" stroke="#C8102E" strokeWidth="1" />
      <rect x="6.5" width="3" height="11" fill="#FFFFFF" />
      <rect y="4" width="16" height="3" fill="#FFFFFF" />
      <rect x="7.2" width="1.6" height="11" fill="#C8102E" />
      <rect y="4.7" width="16" height="1.6" fill="#C8102E" />
      <polygon points={fivePointStar(8, 17.5, 2.5)} fill="#FFFFFF" />
      <circle cx="26" cy="6" r="1.2" fill="#FFFFFF" />
      <circle cx="29.5" cy="10.5" r="1.2" fill="#FFFFFF" />
      <circle cx="23" cy="11.5" r="1.2" fill="#FFFFFF" />
      <circle cx="26.5" cy="18" r="1.4" fill="#FFFFFF" />
    </>
  ),
  NZ: () => (
    <>
      <rect width="36" height="24" fill="#00247D" />
      <rect width="16" height="11" fill="#012169" />
      <path d="M0 0 L16 11 M16 0 L0 11" stroke="#FFFFFF" strokeWidth="2.2" />
      <path d="M0 0 L16 11 M16 0 L0 11" stroke="#C8102E" strokeWidth="1" />
      <rect x="6.5" width="3" height="11" fill="#FFFFFF" />
      <rect y="4" width="16" height="3" fill="#FFFFFF" />
      <rect x="7.2" width="1.6" height="11" fill="#C8102E" />
      <rect y="4.7" width="16" height="1.6" fill="#C8102E" />
      <circle cx="26" cy="6" r="1.5" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.6" />
      <circle cx="30" cy="11" r="1.4" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.6" />
      <circle cx="22.5" cy="11.5" r="1.4" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.6" />
      <circle cx="26" cy="18.2" r="1.6" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.6" />
    </>
  ),

  // Africa
  ZA: () => (
    <>
      <rect width="36" height="12" fill="#E03C31" />
      <rect y="12" width="36" height="12" fill="#001489" />
      <path d="M0 0 L14 12 L0 24" fill="#111111" stroke="#FFB81C" strokeWidth="2.4" />
      <path
        d="M0 0 L15 12 L0 24 M15 12 L36 12"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="6.2"
      />
      <path
        d="M0 0 L15 12 L0 24 M15 12 L36 12"
        fill="none"
        stroke="#007749"
        strokeWidth="3.8"
      />
    </>
  ),
  MA: () => (
    <>
      <rect width="36" height="24" fill="#C1272D" />
      <polygon
        points={fivePointStar(18, 12, 4.6)}
        fill="none"
        stroke="#006233"
        strokeWidth="1.3"
      />
    </>
  ),
  EG: () => (
    <>
      <rect width="36" height="8" fill="#CE1126" />
      <rect y="8" width="36" height="8" fill="#FFFFFF" />
      <rect y="16" width="36" height="8" fill="#111111" />
      <circle cx="18" cy="12" r="2" fill="#C09300" />
    </>
  ),
  KE: () => (
    <>
      <rect width="36" height="7" fill="#111111" />
      <rect y="7" width="36" height="1.5" fill="#FFFFFF" />
      <rect y="8.5" width="36" height="7" fill="#BB0000" />
      <rect y="15.5" width="36" height="1.5" fill="#FFFFFF" />
      <rect y="17" width="36" height="7" fill="#006600" />
      <ellipse cx="18" cy="12" rx="2.8" ry="4.8" fill="#BB0000" stroke="#FFFFFF" strokeWidth="0.7" />
    </>
  ),
  TZ: () => (
    <>
      <polygon points="0,0 36,0 0,24" fill="#1EB53A" />
      <polygon points="36,0 36,24 0,24" fill="#00A3DD" />
      <path d="M0 24 L36 0" stroke="#FCD116" strokeWidth="8.5" />
      <path d="M0 24 L36 0" stroke="#111111" strokeWidth="5.4" />
    </>
  ),
  CV: () => (
    <>
      <rect width="36" height="24" fill="#003893" />
      <rect y="13" width="36" height="4.5" fill="#FFFFFF" />
      <rect y="14.5" width="36" height="1.5" fill="#CF2027" />
      <circle
        cx="13"
        cy="15.2"
        r="4"
        fill="none"
        stroke="#F7D116"
        strokeWidth="1.2"
        strokeDasharray="1 1.6"
      />
    </>
  ),
  AO: () => (
    <>
      <rect width="36" height="12" fill="#CC092F" />
      <rect y="12" width="36" height="12" fill="#111111" />
      <circle cx="18" cy="12" r="3.4" fill="none" stroke="#FFCB00" strokeWidth="1.4" strokeDasharray="8 6" />
      <polygon points={fivePointStar(18, 12, 1.8)} fill="#FFCB00" />
    </>
  ),
  MZ: () => (
    <>
      <rect width="36" height="7.5" fill="#007168" />
      <rect y="7.5" width="36" height="1" fill="#FFFFFF" />
      <rect y="8.5" width="36" height="7" fill="#111111" />
      <rect y="15.5" width="36" height="1" fill="#FFFFFF" />
      <rect y="16.5" width="36" height="7.5" fill="#FCE100" />
      <polygon points="0,0 14,12 0,24" fill="#D21034" />
      <polygon points={fivePointStar(5.2, 12, 2.5)} fill="#FCE100" />
    </>
  ),
  TN: () => (
    <>
      <rect width="36" height="24" fill="#E70013" />
      <circle cx="18" cy="12" r="5.4" fill="#FFFFFF" />
      <circle cx="18.6" cy="12" r="3.8" fill="#E70013" />
      <circle cx="19.6" cy="12" r="3" fill="#FFFFFF" />
      <polygon points={fivePointStar(19.8, 12, 1.8)} fill="#E70013" />
    </>
  ),
  NG: verticalTricolor("#008751", "#FFFFFF", "#008751"),
  SN: () => (
    <>
      <rect width="12" height="24" fill="#00853F" />
      <rect x="12" width="12" height="24" fill="#FDEF42" />
      <rect x="24" width="12" height="24" fill="#E31B23" />
      <polygon points={fivePointStar(18, 12, 2.8)} fill="#00853F" />
    </>
  ),

  // Antarctica
  AQ: () => (
    <>
      <rect width="36" height="24" fill="#3A75C4" />
      <path
        d="M11 13 L15 9 L21 8 L25 11 L24 16 L19 18 L13 17 Z"
        fill="#FFFFFF"
      />
    </>
  ),
};

function FallbackGlobeFlag() {
  return (
    <>
      <rect width="36" height="24" fill="#FFF0ED" />
      <circle
        cx="18"
        cy="12"
        r="7.5"
        fill="#FFE2DB"
        stroke="#B12400"
        strokeWidth="1.4"
      />
      <ellipse
        cx="18"
        cy="12"
        rx="3.6"
        ry="7.5"
        fill="none"
        stroke="#B12400"
        strokeWidth="1.1"
      />
      <line x1="10.8" y1="12" x2="25.2" y2="12" stroke="#B12400" strokeWidth="1.1" />
    </>
  );
}

/**
 * Renders a crisp, offline vector SVG national flag by ISO 3166-1 alpha-2 code.
 * Never renders Unicode flag emojis (broken on Windows) or raw country letter codes.
 */
export function CountryFlag({ code, name, className = "h-7 w-10" }: CountryFlagProps) {
  const normalized = code.trim().toUpperCase();
  const Drawer = FLAG_DRAWERS[normalized];
  const label = name ? `Bandeira: ${name}` : "Bandeira do país";

  return (
    <span
      className={`inline-flex shrink-0 overflow-hidden rounded-lg border border-[var(--vitrip-border)] bg-[var(--vitrip-surface)] shadow-xs ${className}`}
      role="img"
      aria-label={label}
    >
      <svg
        viewBox="0 0 36 24"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        aria-hidden="true"
      >
        {Drawer ? <Drawer /> : <FallbackGlobeFlag />}
      </svg>
    </span>
  );
}
