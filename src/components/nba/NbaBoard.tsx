"use client";

import { useMemo, useState } from "react";
import { Search, Users } from "lucide-react";
import type { AnalysisCard } from "@/lib/types";
import { StatsBarCard } from "@/components/stats/StatsBarCard";

const PLAYER_METRICS: { key: string; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "pts", label: "PTS" },
  { key: "reb", label: "REB" },
  { key: "ast", label: "AST" },
  { key: "tpm", label: "3PM" },
  { key: "tpa", label: "3PA" },
  { key: "tpm2", label: "2PM" },
  { key: "pra", label: "PRA" },
  { key: "pr", label: "PR" },
  { key: "ar", label: "AR" },
  { key: "pa", label: "PA" },
  { key: "tov", label: "TO" },
];

const TEAM_METRICS: { key: string; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "teamPts", label: "PTS" },
  { key: "teamReb", label: "REB" },
  { key: "teamAst", label: "AST" },
];

/** Busca sem acentos/caixa: "jokic" acha "Jokić", "alperen" acha "Alperen Şengün". */
const fold = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function NbaBoard({
  playerCards,
  teamCards,
}: {
  playerCards: AnalysisCard[];
  teamCards: AnalysisCard[];
}) {
  const [tab, setTab] = useState<"players" | "teams">("players");
  const [metric, setMetric] = useState("all");
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(9);

  const metrics = tab === "players" ? PLAYER_METRICS : TEAM_METRICS;

  const filtered = useMemo(() => {
    const term = fold(query.trim());
    const source = tab === "players" ? playerCards : teamCards;
    const list = source
      .filter((card) => metric === "all" || card.metric.key === metric)
      .filter((card) => !term || fold(card.entityName).includes(term) || fold(card.opponentName).includes(term))
      .sort((a, b) => b.score - a.score);
    if (metric !== "all") return list;
    // Round-robin por mercado: o board "Todos" mostra variedade em vez de só TO.
    const groups = new Map<string, AnalysisCard[]>();
    for (const card of list) {
      const bucket = groups.get(card.metric.key) ?? [];
      bucket.push(card);
      groups.set(card.metric.key, bucket);
    }
    const queues = [...groups.values()].sort((a, b) => b[0].score - a[0].score);
    const interleaved: AnalysisCard[] = [];
    for (let index = 0; interleaved.length < list.length && index < 40; index++) {
      for (const queue of queues) {
        if (queue[index]) interleaved.push(queue[index]);
      }
    }
    return interleaved;
  }, [tab, metric, query, playerCards, teamCards]);

  const switchTab = (next: "players" | "teams") => {
    setTab(next);
    setMetric("all");
    setVisible(9);
  };

  return (
    <section className="space-y-4">
      <div className="panel flex flex-wrap items-center gap-2 px-3 py-2.5">
        <div className="flex rounded-lg border border-white/10 bg-black/40 p-0.5">
          <button
            type="button"
            onClick={() => switchTab("players")}
            className={`rounded-md px-3 py-1.5 text-[11.5px] font-bold transition ${tab === "players" ? "bg-brand text-white" : "text-muted hover:text-white"}`}
          >
            Jogadores · Props
          </button>
          <button
            type="button"
            onClick={() => switchTab("teams")}
            className={`rounded-md px-3 py-1.5 text-[11.5px] font-bold transition ${tab === "teams" ? "bg-brand text-white" : "text-muted hover:text-white"}`}
          >
            Times
          </button>
        </div>

        <div className="relative ml-auto w-full sm:w-56">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setVisible(12);
            }}
            placeholder={tab === "players" ? "Buscar jogador…" : "Buscar time…"}
            aria-label="Buscar"
            className="w-full rounded-lg border border-white/10 bg-black/40 py-2 pl-8 pr-2.5 text-[12px] text-white placeholder:text-faint focus:border-brand/50 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 inline-flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-faint">
          <Users size={11} /> Mercado
        </span>
        {metrics.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setMetric(item.key);
              setVisible(9);
            }}
            className={`rounded-md border px-2 py-1 text-[10px] font-bold transition ${
              metric === item.key
                ? "border-over/40 bg-over/10 text-over"
                : "border-white/[0.07] bg-white/[0.02] text-faint hover:text-white"
            }`}
          >
            {item.label}
          </button>
        ))}
        <span className="ml-auto text-[10px] text-faint">
          {filtered.length} {tab === "players" ? "props" : "mercados"} · {tab === "players" ? "temporada regular" : "linhas de equipe"}
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.slice(0, visible).map((card) => (
          <StatsBarCard key={card.id} card={card} />
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="panel px-4 py-10 text-center text-[12px] text-faint">Nenhum mercado encontrado com esses filtros.</div>
      )}

      {filtered.length > visible && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setVisible((current) => current + 9)}
            className="rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2 text-[11px] font-semibold text-muted transition hover:border-over/40 hover:text-white"
          >
            Carregar mais ({filtered.length - visible} restantes)
          </button>
        </div>
      )}
    </section>
  );
}
