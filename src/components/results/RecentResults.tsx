import Link from "next/link";
import { CalendarClock, ChevronRight } from "lucide-react";
import type { RecentResult } from "@/lib/types";
import { Crest } from "@/components/ui/Crest";
import { formatFullDateTime, formatKickoff } from "@/lib/format";

function dayLabel(results: RecentResult[]): string {
  if (!results.length) return "";
  return formatFullDateTime(results[0].fixture.kickoff).split(" · ")[0];
}

function Column({ title, results }: { title: string; results: RecentResult[] }) {
  if (!results.length) return null;
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between border-b border-white/[0.05] bg-black/20 px-3 py-1.5">
        <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted">{title}</span>
        <span className="text-[8.5px] uppercase tracking-wide text-faint">placar final</span>
      </div>
      <div className="divide-y divide-white/[0.035]">
        {results.map((result) => (
          <Link
            key={result.fixture.id}
            href={`/jogo/${encodeURIComponent(result.fixture.id)}`}
            className="group flex items-center gap-2 px-3 py-1.5 transition hover:bg-white/[0.025]"
            title={`${result.home.name} ${result.homeScore} x ${result.awayScore} ${result.away.name} · ${result.leagueName}`}
          >
            <Crest crest={result.leagueBadge} size={16} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="flex min-w-0 flex-1 items-center gap-1">
                  <Crest crest={result.home.crest} size={15} />
                  <span className="truncate text-[10.5px] font-semibold text-white/85">{result.home.abbr}</span>
                </span>
                <span className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 text-[10.5px] font-extrabold tabular-nums text-white">
                  {result.homeScore}
                  <span className="mx-0.5 text-faint">-</span>
                  {result.awayScore}
                </span>
                <span className="flex min-w-0 flex-1 items-center justify-end gap-1">
                  <span className="truncate text-right text-[10.5px] font-semibold text-white/85">{result.away.abbr}</span>
                  <Crest crest={result.away.crest} size={15} />
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-2 text-[8px] text-faint">
                <span className="truncate">{result.leagueShort}</span>
                <span className="tabular-nums">{formatKickoff(result.fixture.kickoff)}</span>
              </div>
            </div>
            <ChevronRight size={11} className="shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-white" />
          </Link>
        ))}
      </div>
    </div>
  );
}

export function RecentResults({ football = [], nba = [], real = true }: { football?: RecentResult[]; nba?: RecentResult[]; real?: boolean }) {
  const results = [...football, ...nba];
  if (!results.length) return null;
  const date = dayLabel(results);
  const columns = [football.length ? { title: "Futebol", results: football } : null, nba.length ? { title: "NBA", results: nba } : null].filter(Boolean) as { title: string; results: RecentResult[] }[];

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-over/25 bg-over/10 text-over">
            <CalendarClock size={15} />
          </span>
          <div>
            <h2 className="font-display text-[17px] font-extrabold leading-none text-white">Últimos resultados</h2>
            <p className="mt-0.5 text-[9.5px] text-faint">
              {date ? `ontem · ${date}` : "ontem"} · placares finais e datas atualizadas
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[8.5px] font-bold uppercase tracking-[0.1em] text-faint">
          {real ? "placares oficiais" : "demonstração"}
        </span>
      </div>
      <div className={`grid gap-0 ${columns.length > 1 ? "md:grid-cols-2 md:divide-x md:divide-white/[0.05]" : ""}`}>
        {columns.map((column) => (
          <Column key={column.title} title={column.title} results={column.results} />
        ))}
      </div>
    </section>
  );
}
