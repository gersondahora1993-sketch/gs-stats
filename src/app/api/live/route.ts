import { NextResponse } from "next/server";
import { sportsApi } from "@/services/sportsApi";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await sportsApi.live(), {
    headers: { "Cache-Control": "no-store" },
  });
}
