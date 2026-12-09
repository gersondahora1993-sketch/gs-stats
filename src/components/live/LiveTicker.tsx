"use client";

import { Activity, Clock3, Radio } from "lucide-react";
import type { LiveEvent } from "@/lib/types";
import { useLive } from "@/components/live/LiveProvider";
import { formatClock } from "@/lib/format";

function shortTeam(name: string): string {
  if (name.length <= 13) return name;
  const parts = name.split(" ");
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1].slice(0, 3)}.` : `${name.slice(0, 12)}…`;
}

export function LiveTicker({ initialEvents = [], demo = false }: { initialEvents?: LiveEvent[]; demo?: boolean }) {
  const { snapshot, connected } = useLive();
  const events = snapshot?.events ?? initialEvents;

  return (
    <div className="panel flex items-stretch overflow-hidden">
      <div className="flex shrink-0 items-center gap-2 border-r border-white/[0.07] bg-brand/[0.08] px-3 py-2">
        <span className="relative flex h-2 w-2">
          <span className={`absolute inline-flex h-full w-full rounded-full ${events.length ? "animate-ping bg-over" : "bg-faint"} opacity-60`} />
          <span className={`relative inline-flex h-2 w-2 rounded-full ${events.length ? "bg-over" : "bg-faint"}`} />
        </span>
        <span className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-white">Ao vivo</span>
        <Radio size={11} className={connected ? "text-over" : "text-faint"} />
      </div>

      <div className="flex flex-1 items-stretch gap-0 overflow-x-auto no-scrollbar">
        {events.length === 0 && (
          <div className="flex items-center gap-2 px-4 py-2 text-[11px] text-faint">
            <Activity size={12} /> {connected ? (demo ? "Tempo real via ESPN — sem chave premium, valores por métrica são projetados" : "Conectado — aguardando eventos do dia") : "Conectando ao stream de dados…"}
          </div>
        )}
        {events.map((event) => {
          const isFootball = event.sport === "football";
          return (
            <div key={event.fixtureId} className="flex min-w-[220px] shrink-0 flex-col justify-center gap-1 border-r border-white/[0.05] px-3 py-2 last:border-r-0">
              <div className="flex items-center justify-between gap-2 text-[8.5px] uppercase tracking-[0.12em] text-faint">
                <span className="truncate">{isFootball ? event.label : "NBA"}</span>
                <span className="inline-flex items-center gap-1 font-bold text-over">
                  <span className="h-1 w-1 rounded-full bg-over" />
                  {event.period}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-white/90">{shortTeam(event.home)}</span>
                <span className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums text-white">
                  {event.homeScore}
                  <span className="mx-0.5 text-faint">-</span>
                  {event.awayScore}
                </span>
                <span className="min-w-0 flex-1 truncate text-right text-[11px] font-semibold text-white/90">{shortTeam(event.away)}</span>
              </div>
              <div className="h-0.5 overflow-hidden rounded-full bg-white/[0.06]">
                <div className="h-full rounded-full bg-over/70" style={{ width: `${event.progress}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="hidden shrink-0 flex-col items-end justify-center gap-0.5 border-l border-white/[0.07] bg-black/20 px-3 py-2 sm:flex">
        <span className="inline-flex items-center gap-1 text-[8px] font-bold uppercase tracking-[0.12em] text-faint">
          <Clock3 size={9} /> atualizado
        </span>
        <span className="font-display text-[13px] font-extrabold tabular-nums text-white">
          {snapshot ? formatClock(snapshot.generatedAt) : "--:--:--"}
        </span>
      </div>
    </div>
  );
}
