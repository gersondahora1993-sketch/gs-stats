"use client";

import { useEffect, useState } from "react";
import type { Crest as CrestModel } from "@/lib/types";
import { crestDataUri } from "@/lib/crest";

interface CrestProps {
  crest: CrestModel;
  size?: number;
  className?: string;
  alt?: string;
}

/**
 * Escudo real (CDN) com fallback para o escudo SVG determinístico.
 * Se a imagem externa falhar (offline/bloqueio), o SVG da marca entra no lugar.
 */
export function Crest({ crest, size = 40, className = "", alt = "" }: CrestProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [crest.logoUrl]);

  const useLogo = Boolean(crest.logoUrl) && !failed;
  const isPlayerPhoto = useLogo && crest.kind === "player";
  const width = useLogo ? size : crest.kind === "club" ? Math.round(size * 0.9) : size;
  const src = useLogo ? (crest.logoUrl as string) : crestDataUri(crest, size, size <= 26);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      width={width}
      height={size}
      alt={alt}
      className={`shrink-0 ${isPlayerPhoto ? "rounded-full object-cover object-top ring-1 ring-white/15" : "object-contain"} ${className}`}
      style={useLogo && !isPlayerPhoto ? { filter: "drop-shadow(0 0 7px rgba(255,255,255,0.22))" } : undefined}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}
