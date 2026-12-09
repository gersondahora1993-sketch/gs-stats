import Link from "next/link";
import type { LeagueStanding } from "@/lib/types";
import { Crest } from "@/components/ui/Crest";
import { teamHref } from "@/lib/links";

const FORM_STYLE: Record<string, string> = {
  W: "bg-over/15 text-over",
  D: "bg-white/10 text-muted",
  L: "bg-under/15 text-under",
};

export function StandingsTable({ rows, title }: { rows: LeagueStanding[]; title: string }) {
  if (rows.length === 0) return null;
  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2.5">
        <h3 className="font-display text-[15px] font-bold text-white">Classificação · {title}</h3>
        <span className="text-[9px] uppercase tracking-wider text-faint">{rows.length} times</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-[11px]">
          <thead>
            <tr className="border-b border-white/[0.05] text-[8.5px] uppercase tracking-[0.1em] text-faint">
              <th className="px-2 py-2 text-left font-semibold">#</th>
              <th className="px-2 py-2 text-left font-semibold">Time</th>
              <th className="px-1.5 py-2 text-center font-semibold">J</th>
              <th className="px-1.5 py-2 text-center font-semibold">V</th>
              <th className="px-1.5 py-2 text-center font-semibold">E</th>
              <th className="px-1.5 py-2 text-center font-semibold">D</th>
              <th className="px-1.5 py-2 text-center font-semibold">GP</th>
              <th className="px-1.5 py-2 text-center font-semibold">GC</th>
              <th className="px-1.5 py-2 text-center font-semibold">SG</th>
              <th className="px-2 py-2 text-center font-semibold text-white/70">Pts</th>
              <th className="px-2 py-2 text-left font-semibold">Forma</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.teamId} className="border-b border-white/[0.035] last:border-b-0 hover:bg-white/[0.02]">
                <td className="px-2 py-1.5">
                  <span className={`inline-block w-4 text-center font-bold tabular-nums ${row.position <= 4 ? "text-over" : row.position >= rows.length - 2 ? "text-under" : "text-faint"}`}>
                    {row.position}
                  </span>
                </td>
                <td className="px-2 py-1.5">
                  <div className="flex items-center gap-1.5">
                    <Crest crest={row.crest} size={16} />
                    <Link href={teamHref(row.teamId)} className="whitespace-nowrap font-semibold text-white/85 transition hover:text-white">
                      {row.teamName}
                    </Link>
                  </div>
                </td>
                <td className="px-1.5 py-1.5 text-center tabular-nums text-muted">{row.played}</td>
                <td className="px-1.5 py-1.5 text-center tabular-nums text-muted">{row.won}</td>
                <td className="px-1.5 py-1.5 text-center tabular-nums text-muted">{row.drawn}</td>
                <td className="px-1.5 py-1.5 text-center tabular-nums text-muted">{row.lost}</td>
                <td className="px-1.5 py-1.5 text-center tabular-nums text-muted">{row.goalsFor}</td>
                <td className="px-1.5 py-1.5 text-center tabular-nums text-muted">{row.goalsAgainst}</td>
                <td className="px-1.5 py-1.5 text-center tabular-nums text-muted">{row.goalsFor - row.goalsAgainst}</td>
                <td className="px-2 py-1.5 text-center font-extrabold tabular-nums text-white">{row.points}</td>
                <td className="px-2 py-1.5">
                  <div className="flex gap-0.5">
                    {row.form.map((result, index) => (
                      <span key={index} className={`grid h-4 w-4 place-items-center rounded text-[8px] font-bold ${FORM_STYLE[result]}`}>
                        {result}
                      </span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
