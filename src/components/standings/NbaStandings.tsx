import Link from "next/link";
import type { NbaStanding } from "@/lib/types";
import { NBA_TEAM_MAP } from "@/lib/data/nba";
import { Crest } from "@/components/ui/Crest";
import { teamHref } from "@/lib/links";

function ConferenceTable({ title, rows }: { title: string; rows: NbaStanding[] }) {
  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2.5">
        <h3 className="font-display text-[15px] font-bold text-white">Conferência {title}</h3>
        <span className="text-[9px] uppercase tracking-wider text-faint">top 10</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[380px] text-[11px]">
          <thead>
            <tr className="border-b border-white/[0.05] text-[8.5px] uppercase tracking-[0.1em] text-faint">
              <th className="px-2 py-2 text-left font-semibold">#</th>
              <th className="px-2 py-2 text-left font-semibold">Time</th>
              <th className="px-1.5 py-2 text-center font-semibold">V</th>
              <th className="px-1.5 py-2 text-center font-semibold">D</th>
              <th className="px-1.5 py-2 text-center font-semibold">%</th>
              <th className="px-1.5 py-2 text-center font-semibold">PPG</th>
              <th className="px-1.5 py-2 text-center font-semibold">RPG</th>
              <th className="px-1.5 py-2 text-center font-semibold">APG</th>
              <th className="px-2 py-2 text-center font-semibold">Seq</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.teamId} className="border-b border-white/[0.035] last:border-b-0 hover:bg-white/[0.02]">
                <td className="px-2 py-1.5 font-bold tabular-nums text-faint">{row.position}</td>
                <td className="px-2 py-1.5">
                  <div className="flex items-center gap-1.5">
                    <Crest crest={row.crest} size={16} />
                    <Link href={teamHref(row.teamId)} className="whitespace-nowrap font-semibold text-white/85 transition hover:text-white">{row.abbr}</Link>
                    <span className="hidden whitespace-nowrap text-[9.5px] text-faint sm:inline">{row.teamName}</span>
                  </div>
                </td>
                <td className="px-1.5 py-1.5 text-center tabular-nums text-over">{row.wins}</td>
                <td className="px-1.5 py-1.5 text-center tabular-nums text-under">{row.losses}</td>
                <td className="px-1.5 py-1.5 text-center tabular-nums text-muted">{row.pct.toFixed(3).replace("0.", ".")}</td>
                <td className="px-1.5 py-1.5 text-center tabular-nums text-muted">{row.ppg.toFixed(1)}</td>
                <td className="px-1.5 py-1.5 text-center tabular-nums text-muted">{row.rpg.toFixed(1)}</td>
                <td className="px-1.5 py-1.5 text-center tabular-nums text-muted">{row.apg.toFixed(1)}</td>
                <td className="px-2 py-1.5 text-center">
                  <span className={`text-[9.5px] font-bold ${row.streak.startsWith("V") ? "text-over" : "text-under"}`}>{row.streak}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function NbaStandings({ rows }: { rows: NbaStanding[] }) {
  const east = rows.filter((row) => NBA_TEAM_MAP.get(row.teamId)?.conference === "East").slice(0, 10);
  const west = rows.filter((row) => NBA_TEAM_MAP.get(row.teamId)?.conference === "West").slice(0, 10);
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <ConferenceTable title="Leste" rows={east} />
      <ConferenceTable title="Oeste" rows={west} />
    </div>
  );
}
