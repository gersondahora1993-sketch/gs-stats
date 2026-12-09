import Link from "next/link";
import { Clock3, MapPin } from "lucide-react";
import type { Fixture } from "@/lib/types";
import { LEAGUE_MAP } from "@/lib/data/leagues";
import { Crest } from "@/components/ui/Crest";
import { formatKickoff } from "@/lib/format";
import { fixtureTeam } from "@/lib/fixture-teams";
import { fixtureHref, teamHref } from "@/lib/links";

export function FixtureRow({ fixture, compact = false }: { fixture: Fixture; compact?: boolean }) {
  const league = LEAGUE_MAP.get(fixture.leagueId);
  const home = fixtureTeam(fixture, "home");
  const away = fixtureTeam(fixture, "away");

  const live = fixture.status === "live";
  const finished = fixture.status === "finished";

  const Name = ({ side, align = "left" }: { side: typeof home; align?: "left" | "right" }) => {
    const external = side.id.startsWith("ext-");
    const content = (
      <>
        {side.crest && <Crest crest={side.crest} size={17} />}
        <span className={`truncate text-[11.5px] font-semibold ${align === "right" ? "text-right text-white/75" : "text-white/90"}`}>{side.name}</span>
      </>
    );
    if (external) {
      return <span className="pointer-events-auto flex min-w-0 flex-1 items-center gap-1.5">{content}</span>;
    }
    return (
      <Link href={teamHref(side.id)} className="pointer-events-auto flex min-w-0 flex-1 items-center gap-1.5 transition hover:text-white">
        {content}
      </Link>
    );
  };

  return (
    <div className="group relative flex items-center gap-3 border-b border-white/[0.045] px-3 py-2.5 transition last:border-b-0 hover:bg-white/[0.025]">
      <Link href={fixtureHref(fixture.id)} aria-label={`Abrir ${home.name} x ${away.name}`} className="absolute inset-0 z-0" />

      <div className="pointer-events-none relative z-10 w-[52px] shrink-0">
        {live ? (
          <span className="inline-flex items-center gap-1 rounded bg-brand/15 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-brand-bright">
            <span className="h-1 w-1 animate-pulse-live rounded-full bg-brand-bright" />
            {fixture.minute ?? 0}&apos;
          </span>
        ) : finished ? (
          <span className="text-[9px] font-bold uppercase tracking-wide text-faint">ENC</span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold tabular-nums text-muted">
            <Clock3 size={10} className="text-faint" />
            {formatKickoff(fixture.kickoff).split(" ")[1]}
          </span>
        )}
        {!compact && <div className="mt-0.5 text-[8.5px] uppercase tracking-wide text-faint">{league?.countryCode ?? "NBA"}</div>}
      </div>

      <div className="pointer-events-none relative z-10 flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <Name side={home} />
          <span className="shrink-0 text-[11px] font-bold tabular-nums text-white">
            {live || finished ? `${fixture.scoreHome ?? 0} - ${fixture.scoreAway ?? 0}` : "vs"}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <Name side={away} align="right" />
          {!compact && league && (
            <span className="hidden shrink-0 items-center gap-1 text-[9px] text-faint sm:flex">
              <MapPin size={8} /> {league.shortName}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
