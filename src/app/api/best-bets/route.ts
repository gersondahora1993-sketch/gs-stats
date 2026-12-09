import { NextResponse } from "next/server";
import type { Sport } from "@/lib/types";
import { sportsApi } from "@/services/sportsApi";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sport = (url.searchParams.get("sport") ?? "football") as Sport;
  const limit = Math.min(20, Number(url.searchParams.get("limit") ?? 5));
  if (sport !== "football" && sport !== "basketball") {
    return NextResponse.json({ error: "sport inválido" }, { status: 400 });
  }
  const bets = (await sportsApi.bestBets(sport, limit)).map((bet) => ({
    rank: bet.rank,
    edge: bet.edge,
    confidence: bet.confidence,
    reasons: bet.reasons,
    id: bet.card.id,
    href: `/analise/${encodeURIComponent(bet.card.id)}?line=${bet.card.line}`,
    entity: bet.card.entityName,
    opponent: bet.card.opponentName,
    league: bet.card.leagueName,
    metric: bet.card.metric.key,
    metricLabel: bet.card.metric.label,
    line: bet.card.line,
    projection: bet.card.projection,
    hitRate: bet.card.hitRate,
    score: bet.card.score,
    matchup: bet.card.matchup.grade,
    live: bet.card.live ?? null,
  }));
  return NextResponse.json({ sport, generatedAt: new Date().toISOString(), bets }, { headers: { "Cache-Control": "no-store" } });
}
