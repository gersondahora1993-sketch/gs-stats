import Link from "next/link";

export function LogoMark({ size = 46, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="gsRed" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FF5A5A" />
          <stop offset="55%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </linearGradient>
        <radialGradient id="gsBall" cx="32%" cy="26%" r="78%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="58%" stopColor="#C9D1DA" />
          <stop offset="100%" stopColor="#5B6672" />
        </radialGradient>
        <linearGradient id="gsArrow" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
      </defs>

      <ellipse cx="28" cy="35" rx="27" ry="14" transform="rotate(-17 28 35)" fill="none" stroke="url(#gsRed)" strokeWidth="4.5" opacity="0.95" />
      <g fill="url(#gsRed)">
        <rect x="36" y="40" width="6" height="12" rx="1.4" />
        <rect x="44.5" y="33" width="6" height="19" rx="1.4" />
        <rect x="53" y="25" width="6" height="27" rx="1.4" />
      </g>
      <circle cx="24" cy="31" r="13.5" fill="url(#gsBall)" stroke="#0A0C0F" strokeWidth="1" />
      <g fill="#0E1116">
        <polygon points="24,23.5 29.4,27.4 27.3,33.6 20.5,33.4 18.6,27.3" />
        <polygon points="14.5,36.6 17.6,41.2 15.4,44.1 11.4,39.4" opacity="0.85" />
        <polygon points="33.6,22.4 38.4,25.5 38.7,30.4 34.2,28.1" opacity="0.85" />
      </g>
      <path d="M24 31 L37 43" stroke="#0E1116" strokeWidth="1.4" opacity="0.45" />
      <path d="M33 20 L51.5 9" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
      <path d="M51.5 9 L45.8 9.6 M51.5 9 L50.9 14.7" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2.5">
      <LogoMark size={compact ? 38 : 46} className="drop-shadow-[0_4px_14px_rgba(220,38,38,0.45)] transition group-hover:scale-[1.03]" />
      <span className="flex flex-col">
        <span className="font-display text-[25px] font-black leading-none tracking-tight sm:text-[28px]">
          <span className="metal-text">GS</span>
          <span className="red-text">Stats</span>
        </span>
        <span className={`mt-1 flex items-center gap-1.5 whitespace-nowrap text-[7.5px] font-semibold uppercase tracking-[0.28em] text-muted ${compact ? "hidden sm:flex" : "flex"}`}>
          <span className="h-px w-3 bg-brand" />
          Análises Esportivas
          <span className="h-px w-3 bg-brand" />
        </span>
      </span>
    </Link>
  );
}
