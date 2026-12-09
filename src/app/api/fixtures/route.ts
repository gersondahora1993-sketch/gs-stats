import { NextResponse } from "next/server";
import type { Sport } from "@/lib/types";
import { sportsApi } from "@/services/sportsApi";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sport = (url.searchParams.get("sport") ?? undefined) as Sport | undefined;
  const leagueId = url.searchParams.get("leagueId") ?? undefined;
  const date = url.searchParams.get("date") ?? undefined;
  const status = url.searchParams.get("status") ?? undefined;

  // Grade real (ESPN) + mock nas ligas sem cobertura.
  let fixtures = await sportsApi.fixtures({ sport, leagueId, date });

  if (status) {
    const wanted = new Set(status.split(","));
    fixtures = fixtures.filter((fixture) => wanted.has(fixture.status));
  }

  return NextResponse.json(
    { date, sport: sport ?? "all", status: status ?? "all", total: fixtures.length, fixtures },
    { headers: { "Cache-Control": "no-store" } },
  );
}
