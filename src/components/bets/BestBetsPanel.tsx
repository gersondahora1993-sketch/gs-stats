"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, ChevronRight, Flame, Radio, Trophy, TrendingUp } from "lucide-react";
import type { BestBet, StatSample } from "@/lib/types";
import { cardHref } from "@/lib/links";
import { formatLine, formatMetricValue } from "@/lib/metrics";
import { sideForMetric } from "@/lib/engine/analytics";
import { Crest } from "@/components/ui/Crest";
import { ScoreRing } from "@/components/ui/ScoreRing";

function MiniBars({ samples, line, side }: { samples: StatSample[]; line: number; side: "over" | "under" }) {
  const values = samples.slice(-10);
  if (!values.length) return null;
  const max = Math.max(line, ...values.map((v) => v.value)) * 1.05;
  const width = 68;
  const height = 26;
  const slot = width / values.length;
  return (
    <svg width={width} height={height} className="hidden shrink-0 sm:block" aria-hidden>
      {values.map((sample, index) => {
        const hit = side === "over" ? sample.value > line : sample.value < line;
        const h = Math.max(2, (sample.value / max) * height);
        return (
          <rect
            key={`${sample.date}-${index}`}
            x={index * slot + 1}
            y={height - h}
            width={Math.max(2, slot - 2.4)}
            height={h}
            rx={1}
            fill={hit ? "#00E676" : "#EF4444"}
            opacity={hit ? 0.92 : 0.85}
          />
        );
      })}
    </svg>
  );
}

export function BestBetsPanel({
  football,
  nba,
  lockedSport,
}: {
  football: BestBet[];
  nba: BestBet[];
  /** Quando definido, trava o painel no esporte (dashboard com abas separadas). */
  lockedSport?: "football" | "basketball";
}) {
  const [sport, setSport] = useState<"football" | "basketball">(lockedSport ?? "football");
  const activeSport = lockedSport ?? sport;
  const bets = activeSport === "football" ? football : nba;

  return (
    <section id="melhores" className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-3 py-3 sm:px-4">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-gold/25 bg-gold/10 text-gold">
            <Flame size={16} />
          </span>
          <div>
            <h2 className="font-display text-[19px] font-extrabold leading-none tracking-tight text-white">Melhores entradas do dia</h2>
            <p className="mt-0.5 text-[10px] text-muted">Ranking automático: score · projeção · matchup · L5/L10/L15</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {lockedSport ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[11px] font-bold text-white">
              {lockedSport === "football" ? <Trophy size={12} /> : <TrendingUp size={12} />}
              {lockedSport === "football" ? "Futebol" : "NBA"}
            </span>
          ) : (
            <div className="flex rounded-lg border border-white/10 bg-black/40 p-0.5">
              <TabButton active={sport === "football"} onClick={() => setSport("football")} icon={<Trophy size={12} />} label="Futebol" />
              <TabButton active={sport === "basketball"} onClick={() => setSport("basketball")} icon={<TrendingUp size={12} />} label="NBA" />
            </div>
          )}
          <span className="hidden items-center gap-1 rounded-md bg-white/[0.04] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-faint sm:flex">
            <Radio size={9} className="text-over" /> ao vivo
          </span>
        </div>
      </div>

      <div className="divide-y divide-white/[0.045]">
        {bets.map((bet) => {
          const side = sideForMetric(bet.card.metric);
          return (
            <Link
              key={bet.card.id}
              href={cardHref(bet.card)}
              className="group grid grid-cols-[26px_minmax(0,1fr)_auto] items-center gap-2.5 px-3 py-2.5 transition hover:bg-white/[0.025] sm:grid-cols-[30px_minmax(0,1fr)_112px_86px_64px_16px] sm:gap-3 sm:px-4"
            >
              <span className={`font-display text-[20px] font-extrabold tabular-nums ${bet.rank === 1 ? "text-gold" : bet.rank <= 3 ? "text-white/80" : "text-faint"}`}>
                {`${bet.rank}`.padStart(2, "0")}
              </span>

              <div className="flex min-w-0 items-center gap-2.5">
                <Crest crest={bet.card.entityCrest} size={34} className="drop-shadow" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[13.5px] font-bold text-white">{bet.card.entityName}</span>
                    <span className="shrink-0 rounded border border-white/10 px-1 py-px text-[8.5px] font-semibold uppercase tracking-wide text-faint">
                      {bet.card.leagueShort}
                    </span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-muted">
                    <span className="font-semibold text-over">
                      {side === "over" ? "O" : "U"} {formatLine(bet.card.line)}
                    </span>
                    <span className="text-faint">·</span>
                    <span>{bet.card.metric.label}</span>
                    <span className="hidden text-faint sm:inline">·</span>
                    <span className="hidden truncate text-faint sm:inline">x {bet.card.opponentName}</span>
                  </div>
                  <div className="mt-0.5 hidden text-[9.5px] text-faint lg:flex lg:flex-wrap lg:gap-x-2">
                    {bet.reasons.slice(0, 2).map((reason) => (
                      <span key={reason} className="inline-flex items-center gap-1">
                        <ArrowUpRight size={9} className="text-over" /> {reason}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="hidden items-center justify-end gap-2 sm:flex">
                <MiniBars samples={bet.card.samples} line={bet.card.line} side={side} />
              </div>

              <div className="hidden flex-col items-end gap-0.5 sm:flex">
                <span className="text-[13px] font-extrabold tabular-nums text-over">
                  {formatMetricValue(bet.card.projection, bet.card.metric)}
                </span>
                <span className="text-[9px] uppercase tracking-wide text-faint">
                  proj. {bet.edge >= 0 ? "+" : ""}
                  {bet.edge}%
                </span>
              </div>

              <div className="flex items-center justify-end gap-1.5">
                <ScoreRing score={bet.card.score} size={34} strokeWidth={3} />
                <div className="text-right">
                  <div className="text-[10px] font-bold text-white">{bet.confidence}</div>
                  <div className="text-[8px] uppercase tracking-wide text-faint">conf.</div>
                </div>
              </div>

              <ChevronRight size={14} className="hidden text-faint transition group-hover:translate-x-0.5 group-hover:text-white sm:block" />
            </Link>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] bg-black/30 px-4 py-2 text-[9.5px] text-faint">
        <span>* Projeções estatísticas com base em amostras históricas. Não é recomendação de aposta.</span>
        <Link href={activeSport === "football" ? "/futebol" : "/nba"} className="inline-flex items-center gap-1 font-semibold text-muted transition hover:text-white">
          Ver todos <ArrowUpRight size={10} />
        </Link>
      </div>
    </section>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-bold transition ${
        active ? "bg-brand text-white shadow-[0_6px_18px_-8px_rgba(220,38,38,0.9)]" : "text-muted hover:text-white"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
