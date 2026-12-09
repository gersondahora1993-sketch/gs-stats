import type { Crest } from "./types";

function luminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function esc(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function patternMarkup(crest: Crest, opacity: number): string {
  const { primary, secondary, pattern = "solid" } = crest;
  const clip = "url(#shieldClip)";

  switch (pattern) {
    case "stripes":
      return `<g clip-path="${clip}" opacity="${opacity}">
        ${[0, 1, 2, 3].map((i) => `<rect x="${7 + i * 14}" y="0" width="5" height="72" fill="${secondary}"/>`).join("")}
      </g>`;
    case "hoops":
      return `<g clip-path="${clip}" opacity="${opacity}">
        ${[0, 1, 2, 3].map((i) => `<rect x="0" y="${13 + i * 14}" width="64" height="4" fill="${secondary}"/>`).join("")}
      </g>`;
    case "sash":
      return `<g clip-path="${clip}" opacity="${opacity}">
        <path d="M-8 56 L40 -4 L51 -4 L3 56 Z" fill="${secondary}"/>
      </g>`;
    case "halves":
      return `<g clip-path="${clip}" opacity="${opacity}"><rect x="32" y="0" width="32" height="72" fill="${secondary}"/></g>`;
    case "chevron":
      return `<g clip-path="${clip}" opacity="${opacity}">
        <path d="M0 24 L32 43 L64 24 L64 35 L32 54 L0 35 Z" fill="${secondary}"/>
      </g>`;
    case "ring":
      return `<circle cx="32" cy="32" r="25" fill="none" stroke="${secondary}" stroke-width="2.5" opacity="${opacity}"/>`;
    default:
      return `<g clip-path="${clip}"><path d="M-4 62 L56 -6 L64 -6 L4 62 Z" fill="${secondary}" opacity="${Math.min(opacity, 0.16)}"/></g>`;
  }
}

export function crestSvg(crest: Crest, size = 64, simple = false): string {
  const { primary, secondary, initials, kind } = crest;
  if (simple) {
    if (kind === "club" || kind === "league") {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(size * 0.9)}" height="${size}" viewBox="0 0 64 72">
        <path d="M32 2 L61 11 V39 C61 55 48 65 32 70 C16 65 3 55 3 39 V11 Z" fill="${primary}"/>
        <path d="M32 2 L61 11 V39 C61 55 48 65 32 70 C16 65 3 55 3 39 V11 Z" fill="none" stroke="${secondary}" stroke-width="4" opacity="0.85"/>
      </svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
      <circle cx="32" cy="32" r="30" fill="${primary}"/>
      <circle cx="32" cy="32" r="24" fill="none" stroke="${secondary}" stroke-width="5" opacity="0.9"/>
    </svg>`;
  }

  const light = luminance(primary) > 0.66;
  const textFill = light ? "#101319" : "#FFFFFF";
  const stroke = light ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.55)";
  const patternOpacity = Math.abs(luminance(primary) - luminance(secondary)) > 0.5 ? 0.4 : 0.68;
  const fontSize = initials.length >= 3 ? 20 : 24;

  if (kind === "nba" || kind === "player" || kind === "league") {
    const isPlayer = kind === "player";
    const number = crest.number ?? "";
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64" role="img">
      <defs>
        <radialGradient id="bg" cx="35%" cy="20%" r="90%">
          <stop offset="0%" stop-color="${primary}" stop-opacity="1"/>
          <stop offset="70%" stop-color="${primary}" stop-opacity="0.92"/>
          <stop offset="100%" stop-color="#05070A" stop-opacity="0.85"/>
        </radialGradient>
        <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.28"/>
          <stop offset="45%" stop-color="#FFFFFF" stop-opacity="0.03"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0.25"/>
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="31" fill="#0B0E12"/>
      <circle cx="32" cy="32" r="30" fill="url(#bg)"/>
      ${isPlayer
        ? `<path d="M12 58 C13 43 22 37 32 37 C42 37 51 43 52 58 Z" fill="${secondary}" opacity="0.28"/>
           <text x="32" y="30" text-anchor="middle" font-family="Arial Narrow, Arial, sans-serif" font-size="17" font-weight="800" fill="#FFFFFF" letter-spacing="0.5">${esc(initials)}</text>
           <text x="32" y="53" text-anchor="middle" font-family="Arial Narrow, Arial, sans-serif" font-size="${number.length > 2 ? 13 : 16}" font-weight="800" fill="${secondary}" opacity="0.95">${esc(number)}</text>`
        : `<circle cx="32" cy="32" r="25.5" fill="none" stroke="${secondary}" stroke-width="2" opacity="0.55"/>
           <text x="32" y="38.5" text-anchor="middle" font-family="Arial Narrow, Arial, sans-serif" font-size="${initials.length >= 3 ? 16 : 20}" font-weight="800" fill="#FFFFFF" letter-spacing="0.6">${esc(initials)}</text>`}
      <circle cx="32" cy="32" r="30" fill="url(#sheen)"/>
      <circle cx="32" cy="32" r="30.5" fill="none" stroke="${stroke}" stroke-width="1.2" opacity="0.6"/>
    </svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(size * 0.9)}" height="${size}" viewBox="0 0 64 72" role="img">
    <defs>
      <clipPath id="shieldClip"><path d="M32 2 L61 11 V39 C61 55 48 65 32 70 C16 65 3 55 3 39 V11 Z"/></clipPath>
      <linearGradient id="shine" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.18"/>
        <stop offset="38%" stop-color="#FFFFFF" stop-opacity="0.02"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0.3"/>
      </linearGradient>
    </defs>
    <path d="M32 2 L61 11 V39 C61 55 48 65 32 70 C16 65 3 55 3 39 V11 Z" fill="${primary}"/>
    ${patternMarkup(crest, patternOpacity)}
    <path d="M32 2 L61 11 V39 C61 55 48 65 32 70 C16 65 3 55 3 39 V11 Z" fill="url(#shine)"/>
    <path d="M32 2 L61 11 V39 C61 55 48 65 32 70 C16 65 3 55 3 39 V11 Z" fill="none" stroke="${stroke}" stroke-width="1.2"/>
    <text x="32" y="42" text-anchor="middle" font-family="Arial Narrow, Arial, sans-serif" font-size="${fontSize}" font-weight="800" fill="${textFill}" letter-spacing="0.6" paint-order="stroke" stroke="${light ? "rgba(0,0,0,0.55)" : "rgba(0,0,0,0.5)"}" stroke-width="1.1">${esc(initials)}</text>
    <circle cx="32" cy="15" r="1.6" fill="${secondary}" opacity="0.9"/>
  </svg>`;
}

export function crestDataUri(crest: Crest, size = 64, simple = false): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(crestSvg(crest, size, simple))}`;
}

/** Selo da competição no estilo "escudo pequeno" usado no header do card. */
export function leagueBadgeSvg(name: string, primary: string, secondary: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="24" viewBox="0 0 40 48">
    <path d="M20 1 L38 7 V25 C38 36 30 43 20 47 C10 43 2 36 2 25 V7 Z" fill="${primary}"/>
    <path d="M20 1 L38 7 V25 C38 36 30 43 20 47 C10 43 2 36 2 25 V7 Z" fill="none" stroke="${secondary}" stroke-width="2"/>
    <text x="20" y="30" text-anchor="middle" font-family="Arial Narrow, Arial" font-size="14" font-weight="800" fill="${secondary}">${esc(name.slice(0, 2).toUpperCase())}</text>
  </svg>`;
}
