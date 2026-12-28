import { NextRequest, NextResponse } from "next/server";
import { geocodePlace } from "@/lib/discovery";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { query?: string };
    if (!body.query?.trim()) return NextResponse.json({ error: "A location search is required." }, { status: 400 });
    return NextResponse.json({ region: await geocodePlace(body.query.trim()) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Location lookup failed." }, { status: 502 });
  }
}
