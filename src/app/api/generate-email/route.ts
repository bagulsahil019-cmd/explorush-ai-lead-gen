import { NextRequest, NextResponse } from "next/server";
import { generateEmailWithOllama } from "@/lib/ollama-email";
import type { EmailTone, Prospect } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      prospect?: Prospect;
      tone?: EmailTone;
      senderName?: string;
      senderRole?: string;
      senderCompany?: string;
      customFocus?: string;
    };

    if (!body?.prospect || !body.prospect.businessName) {
      return NextResponse.json(
        { error: "A valid prospect object is required to generate an email." },
        { status: 400 }
      );
    }

    const result = await generateEmailWithOllama({
      prospect: body.prospect,
      tone: body.tone ?? "Consultative",
      senderName: body.senderName?.trim() || "Aarav Sharma",
      senderRole: body.senderRole?.trim() || "Growth Strategist",
      senderCompany: body.senderCompany?.trim() || "Explorush",
      customFocus: body.customFocus,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate outreach email.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
