import { NextRequest, NextResponse } from "next/server";
import {
  generateMasterPromptEmail as generateMasterPromptEmailOllama,
  type MasterPromptAction,
  type MasterPromptInput,
} from "@/lib/master-email-prompt-ollama";
import type { MasterEmailTone } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ACTIONS: MasterPromptAction[] = [
  "generate",
  "subjects",
  "refine_professional",
  "refine_shorter",
  "refine_persuasive",
  "change_tone",
];

const ALLOWED_TONES: MasterEmailTone[] = [
  "Professional",
  "Friendly",
  "Conversational",
  "Premium Business",
  "Direct and Concise",
];

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<MasterPromptInput>;

    if (!body?.campaign?.id || !body?.campaign?.name) {
      return NextResponse.json(
        { error: "Valid campaign details are required." },
        { status: 400 }
      );
    }

    if (!body?.lead?.id || !body?.lead?.businessName) {
      return NextResponse.json(
        { error: "Valid lead details are required." },
        { status: 400 }
      );
    }

    const action: MasterPromptAction = ALLOWED_ACTIONS.includes(
      body.action as MasterPromptAction
    )
      ? (body.action as MasterPromptAction)
      : "generate";

    const tone: MasterEmailTone = ALLOWED_TONES.includes(
      body.tone as MasterEmailTone
    )
      ? (body.tone as MasterEmailTone)
      : "Professional";

    const result = await generateMasterPromptEmailOllama({
      action,
      campaign: body.campaign,
      lead: body.lead,
      tone,
      currentSubject: body.currentSubject,
      currentBody: body.currentBody,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to run Master Prompt email generator.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
