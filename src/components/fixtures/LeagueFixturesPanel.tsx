import Link from "next/link";
import { ChevronRight, Trophy } from "lucide-react";
import type { Fixture, League } from "@/lib/types";
import { Crest } from "@/components/ui/Crest";
import { FixtureRow } from "@/components/fixtures/FixtureRow";

export function LeagueFixturesPanel({ league, fixtures }: { league: League; fixtures: Fixture[] }) {
  if (fixtures.length === 0) return null;
  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.06] bg-card/60">
      <div className="flex items-center gap-2 border-b border-white/[0.05] bg-black/25 px-3 py-2">
        <Crest crest={league.badge} size={22} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[11.5px] font-bold text-white/90">{league.name}</span>
            {league.type === "cup" && <Trophy size={9} className="text-gold" />}
          </div>
          <div className="text-[9px] text-faint">
            {league.country} · {league.phase}
          </div>
        </div>
        <Link href={`/futebol?liga=${league.id}`} className="inline-flex items-center gap-1 text-[9.5px] font-semibold text-faint transition hover:text-white">
          {fixtures.length} {fixtures.length === 1 ? "jogo" : "jogos"} <ChevronRight size={10} />
        </Link>
      </div>
      <div>
        {fixtures.map((fixture) => (
          <FixtureRow key={fixture.id} fixture={fixture} compact />
        ))}
      </div>
    </div>
  );
}
