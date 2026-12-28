import { NextRequest, NextResponse } from "next/server";
import { discoverBusinesses } from "@/lib/discovery";
import type { DiscoveryRegion } from "@/types";

export const runtime = "nodejs";
export const maxDuration = 90;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { region?: DiscoveryRegion; categories?: string[] };
    if (!body.region || !Array.isArray(body.categories)) return NextResponse.json({ error: "A selected region and categories are required." }, { status: 400 });
    const businesses = await discoverBusinesses({ region: body.region, categories: body.categories, signal: request.signal });
    return NextResponse.json({ businesses, count: businesses.length, source: "OpenStreetMap / Overpass" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Business discovery failed.";
    return NextResponse.json({ error: message }, { status: message.includes("aborted") ? 499 : 502 });
  }
}
