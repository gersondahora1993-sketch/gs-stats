import { NextResponse } from "next/server";
import { LEAGUES } from "@/lib/data/leagues";
import { NBA_TEAMS } from "@/lib/data/nba";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sport = url.searchParams.get("sport");
  const country = url.searchParams.get("country")?.toLowerCase();
  const search = url.searchParams.get("q")?.toLowerCase();

  if (sport === "basketball" || sport === "nba") {
    return NextResponse.json({
      sport: "basketball",
      leagues: [{ id: "nba", name: "NBA", country: "Estados Unidos", teams: NBA_TEAMS.map((t) => ({ id: t.id, name: t.name, abbr: t.abbr })) }],
    });
  }

  const leagues = LEAGUES.filter((league) => {
    if (country && !league.country.toLowerCase().includes(country)) return false;
    if (search && !`${league.name} ${league.country}`.toLowerCase().includes(search)) return false;
    return true;
  }).map((league) => ({
    id: league.id,
    name: league.name,
    country: league.country,
    confederation: league.confederation,
    tier: league.tier,
    type: league.type,
    phase: league.phase,
    priority: league.priority,
  }));

  return NextResponse.json({ sport: "football", total: leagues.length, leagues });
}
