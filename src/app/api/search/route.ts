import { NextResponse } from "next/server";
import { searchEntities, searchIndexSize } from "@/lib/search";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get("q") ?? "";
  const limit = Math.min(30, Math.max(1, Number(url.searchParams.get("limit") ?? 12)));
  const items = searchEntities(q, limit);
  return NextResponse.json(
    { q, total: items.length, indexSize: searchIndexSize(), items },
    { headers: { "Cache-Control": "no-store" } },
  );
}
