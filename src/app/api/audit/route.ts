import { NextRequest, NextResponse } from "next/server";
import { runSimulatedAudit } from "@/lib/auditor";
import type { Industry, TargetService } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      id?: string;
      businessName?: string;
      industry?: Industry;
      website?: string;
      targetService?: TargetService;
    };

    if (!body?.id || !body?.businessName || !body?.website || !body?.industry) {
      return NextResponse.json(
        { error: "Missing required prospect fields for simulated audit." },
        { status: 400 }
      );
    }

    const audit = runSimulatedAudit({
      id: body.id,
      businessName: body.businessName,
      industry: body.industry,
      website: body.website,
      targetService: body.targetService ?? "Website Redesign",
    });

    return NextResponse.json({
      audit,
      disclaimer:
        "Simulated website audit using deterministic sample checks (not a live crawl).",
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload for website audit." },
      { status: 400 }
    );
  }
}
