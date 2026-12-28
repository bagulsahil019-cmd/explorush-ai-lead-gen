import { NextRequest, NextResponse } from "next/server";
import { enrichBusinessWebsite } from "@/lib/enrichment";
import type { DiscoveredBusiness } from "@/types";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { business?: DiscoveredBusiness };
    if (!body.business?.id) return NextResponse.json({ error: "A discovered business is required." }, { status: 400 });
    return NextResponse.json({ business: await enrichBusinessWebsite(body.business) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Enrichment failed." }, { status: 502 });
  }
}
