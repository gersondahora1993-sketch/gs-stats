"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronRight, Globe2, Search, Trophy } from "lucide-react";
import type { League } from "@/lib/types";
import { Crest } from "@/components/ui/Crest";

/** Busca sem acentos/caixa para ligas e países. */
const fold = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

interface LeagueExplorerProps {
  leagues: League[];
  counts: Record<string, number>;
  activeLeague?: string;
  limitHeight?: boolean;
}

export function LeagueExplorer({ leagues, counts, activeLeague, limitHeight = true }: LeagueExplorerProps) {
  const [query, setQuery] = useState("");
  const [letter, setLetter] = useState<string>("ALL");
  const [country, setCountry] = useState<string>("ALL");

  const countries = useMemo(
    () => [...new Set(leagues.map((l) => l.country))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [leagues],
  );

  const letters = useMemo(() => [...new Set(leagues.map((l) => l.country.charAt(0).toUpperCase()))].sort(), [leagues]);

  const filtered = useMemo(() => {
    const term = fold(query.trim());
    return leagues
      .filter((league) => {
        if (letter !== "ALL" && league.country.charAt(0).toUpperCase() !== letter) return false;
        if (country !== "ALL" && league.country !== country) return false;
        if (!term) return true;
        return (
          fold(league.name).includes(term) ||
          fold(league.country).includes(term) ||
          fold(league.shortName).includes(term)
        );
      })
      .sort((a, b) => a.country.localeCompare(b.country, "pt-BR") || b.priority - a.priority);
  }, [leagues, query, letter, country]);

  return (
    <div className="panel overflow-hidden">
      <div className="border-b border-white/[0.06] px-3 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-md border border-gold/25 bg-gold/10 text-gold">
              <Globe2 size={14} />
            </span>
            <div>
              <h3 className="font-display text-[16px] font-bold leading-none text-white">Ligas de A a Z</h3>
              <p className="mt-0.5 text-[9.5px] text-faint">{leagues.length} competições · 5 confederações</p>
            </div>
          </div>
          <Link href="/futebol" className="text-[10px] font-semibold text-muted transition hover:text-white">
            Explorar
          </Link>
        </div>

        <div className="relative mt-3">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar liga ou país…"
            aria-label="Buscar liga ou país"
            className="w-full rounded-lg border border-white/10 bg-black/40 py-2 pl-8 pr-2.5 text-[12px] text-white placeholder:text-faint focus:border-brand/50 focus:outline-none"
          />
        </div>

        <div className="mt-2 flex items-center gap-1.5">
          <select
            value={country}
            onChange={(event) => setCountry(event.target.value)}
            aria-label="Filtrar por país"
            className="w-full rounded-md border border-white/10 bg-black/40 px-2 py-1.5 text-[10.5px] text-muted focus:border-brand/50 focus:outline-none"
          >
            <option value="ALL">Todos os países</option>
            {countries.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-2 flex flex-wrap gap-0.5">
          <button
            type="button"
            onClick={() => setLetter("ALL")}
            className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase transition ${
              letter === "ALL" ? "bg-brand text-white" : "text-faint hover:text-white"
            }`}
          >
            Todas
          </button>
          {letters.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setLetter(item)}
              className={`rounded px-1.5 py-0.5 text-[9px] font-bold transition ${
                letter === item ? "bg-brand text-white" : "text-faint hover:text-white"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className={`divide-y divide-white/[0.04] overflow-y-auto ${limitHeight ? "max-h-[380px]" : "max-h-none"}`}>
        {filtered.length === 0 && <div className="px-4 py-6 text-center text-[11px] text-faint">Nenhuma liga encontrada.</div>}
        {filtered.map((league) => {
          const active = league.id === activeLeague;
          return (
            <Link
              key={league.id}
              href={`/futebol?liga=${league.id}`}
              className={`group flex items-center gap-2.5 px-3 py-2 transition ${
                active ? "bg-brand/[0.08]" : "hover:bg-white/[0.025]"
              }`}
            >
              <Crest crest={league.badge} size={24} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[11.5px] font-semibold text-white/90">{league.name}</span>
                  {league.type === "cup" && <Trophy size={9} className="shrink-0 text-gold" />}
                </div>
                <div className="flex items-center gap-1.5 text-[9.5px] text-faint">
                  <span>{league.country}</span>
                  <span>·</span>
                  <span className="truncate">{league.phase}</span>
                </div>
              </div>
              <span className="shrink-0 rounded bg-white/[0.04] px-1.5 py-0.5 text-[9px] font-semibold tabular-nums text-muted">
                {counts[league.id] ?? 0}
              </span>
              <ChevronRight size={12} className="shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-white" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
