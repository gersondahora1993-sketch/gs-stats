import { NextResponse } from "next/server";
import { sportsApi } from "@/services/sportsApi";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const lineParam = url.searchParams.get("line");
  const line = lineParam !== null && !Number.isNaN(Number(lineParam)) ? Number(lineParam) : undefined;
  const card = await sportsApi.card(decodeURIComponent(id), line);
  if (!card) return NextResponse.json({ error: "análise não encontrada" }, { status: 404 });

  const related = url.searchParams.get("related") === "1" ? await sportsApi.relatedCards(card, 6) : undefined;
  return NextResponse.json({ card, related }, { headers: { "Cache-Control": "no-store" } });
}
