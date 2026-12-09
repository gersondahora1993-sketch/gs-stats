import { NextResponse } from "next/server";
import { providersStatus } from "@/services/sportsApi";
import { getFixtures } from "@/lib/engine";

export const dynamic = "force-dynamic";

export async function GET() {
  const now = new Date();
  let database = { ready: false, counts: null as null | Record<string, number> };
  try {
    const { prisma } = await import("@/lib/db");
    const [leagues, teams, fixtures, propLines, nbaPlayers] = await Promise.all([
      prisma.league.count(),
      prisma.team.count(),
      prisma.fixture.count(),
      prisma.propLine.count(),
      prisma.nbaPlayer.count(),
    ]);
    database = { ready: true, counts: { leagues, teams, fixtures, propLines, nbaPlayers } };
  } catch {
    database = { ready: false, counts: null };
  }

  const fixtures = getFixtures({ now });
  return NextResponse.json(
    {
      status: "ok",
      app: "GS Stats",
      version: "1.0.0",
      time: now.toISOString(),
      database,
      providers: providersStatus(),
      live: {
        fixtures: fixtures.length,
        liveEvents: fixtures.filter((fixture) => fixture.status === "live").length,
        football: fixtures.filter((fixture) => fixture.sport === "football").length,
        basketball: fixtures.filter((fixture) => fixture.sport === "basketball").length,
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
