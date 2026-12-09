import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Série histórica persistida (SQLite/Prisma).
 * Serve como cache de longo prazo para Temporada/H2H/L5–L20.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const entityId = url.searchParams.get("entityId");
  const metric = url.searchParams.get("metric");
  const limit = Math.min(40, Number(url.searchParams.get("limit") ?? 20));

  if (!entityId) return NextResponse.json({ error: "entityId é obrigatório" }, { status: 400 });

  try {
    const { prisma } = await import("@/lib/db");

    const propLines = await prisma.propLine.findMany({
      where: { entityId, ...(metric ? { metric } : {}) },
      orderBy: { score: "desc" },
      take: 12,
    });

    const samples = entityId.startsWith("nba-")
      ? await prisma.nbaGameLog.findMany({
          where: { playerId: entityId },
          orderBy: { matchDate: "desc" },
          take: limit,
          include: { opponent: { select: { name: true, abbr: true } } },
        })
      : await prisma.statSample.findMany({
          where: { teamId: entityId, ...(metric ? { metric } : {}) },
          orderBy: { matchDate: "desc" },
          take: limit,
        });

    return NextResponse.json(
      {
        entityId,
        metric: metric ?? "all",
        source: "sqlite",
        propLines: propLines.map((line) => ({
          metric: line.metric,
          label: line.label,
          line: line.line,
          side: line.side,
          projection: line.projection,
          chance: line.chance,
          score: line.score,
          hitRate: line.hitRate,
          matchup: line.matchup,
          updatedAt: line.updatedAt,
        })),
        samples,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      { error: "banco indisponível — rode npm run db:push && npm run db:seed", detail: String(error) },
      { status: 503 },
    );
  }
}
