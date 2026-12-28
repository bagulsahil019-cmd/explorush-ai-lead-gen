import type { Campaign, MasterEmailTone, Prospect, TargetService } from "@/types";
import { hashString } from "@/lib/utils";
import { ollamaChat, parseOllamaJson } from "@/lib/ollama";

export type MasterPromptAction = "generate" | "subjects" | "refine_professional" | "refine_shorter" | "refine_persuasive" | "change_tone";
export interface MasterPromptInput {
  action: MasterPromptAction;
  campaign: Pick<Campaign, "id" | "name" | "industry" | "location" | "dailyLeadLimit" | "targetService" | "leadsDiscovered">;
  lead: Pick<Prospect, "id" | "businessName" | "industry" | "location" | "city" | "website" | "contactName" | "contactRole" | "contactEmail" | "phone" | "description" | "signals" | "targetService">;
  tone: MasterEmailTone;
  currentSubject?: string;
  currentBody?: string;
}
export interface MasterPromptResult { subject: string; body: string; subjectSuggestions?: string[]; wordCount: number; source: "ollama" | "fallback"; model?: string; warning?: string; }

const signature = "Regards,\nTeam Dimensity Labs\nWebsite: https://dimensity.com";
const countWords = (value: string) => value.trim().split(/\s+/).filter(Boolean).length;
const subjects = (input: MasterPromptInput) => {
  const seed = hashString(`${input.lead.id}:${input.campaign.targetService}`);
  const bank = [`A ${input.campaign.targetService.toLowerCase()} idea for ${input.lead.businessName}`, `Improving ${input.lead.businessName}'s online customer experience`, `A quick website thought for ${input.lead.businessName}`];
  return [bank[seed % bank.length], bank[(seed + 1) % bank.length], bank[(seed + 2) % bank.length]];
};
function fallback(input: MasterPromptInput, warning?: string): MasterPromptResult {
  const options = subjects(input);
  if (input.action === "subjects") return { subject: input.currentSubject || options[0], body: input.currentBody || "", subjectSuggestions: options, wordCount: countWords(input.currentBody || ""), source: "fallback", warning };
  const greeting = input.lead.contactName && !/owner|manager|admin/i.test(input.lead.contactName) ? `Hi ${input.lead.contactName.split(" ")[0]},` : `Hi ${input.lead.businessName} team,`;
  const body = `${greeting}\n\nI noticed ${input.lead.businessName} while looking into ${input.lead.industry.toLowerCase()} businesses in ${input.lead.city || input.campaign.location}. There may be an opportunity to improve how prospective customers discover and contact you online.\n\nAt Dimensity Labs, we help businesses strengthen ${input.campaign.targetService.toLowerCase()} through practical, mobile-first improvements and clearer enquiry paths.\n\nWould it make sense to share a few ideas tailored to your business?\n\n${signature}`;
  return { subject: input.currentSubject || options[0], body, subjectSuggestions: options, wordCount: countWords(body), source: "fallback", warning };
}

export async function generateMasterPromptEmail(input: MasterPromptInput): Promise<MasterPromptResult> {
  try {
    const result = await ollamaChat({
      temperature: input.action === "subjects" ? 0.7 : 0.55,
      system: `You are a grounded B2B copywriter for Team Dimensity Labs. Never invent facts or claim an audit. Return only JSON with subject, body, subjectSuggestions. Preserve the exact signature: ${signature}. Requested action: ${input.action}; tone: ${input.tone}.`,
      prompt: JSON.stringify({ campaign: input.campaign, lead: input.lead, currentSubject: input.currentSubject || null, currentBody: input.currentBody || null }),
    });
    const parsed = parseOllamaJson<{ subject?: string; body?: string; subjectSuggestions?: string[] }>(result.text);
    const suggestions = Array.isArray(parsed.subjectSuggestions) ? parsed.subjectSuggestions.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 3) : subjects(input);
    if (input.action === "subjects") return { subject: input.currentSubject || suggestions[0], body: input.currentBody || "", subjectSuggestions: suggestions, wordCount: countWords(input.currentBody || ""), source: "ollama", model: result.model };
    if (!parsed.body) throw new Error("Ollama response was missing the email body.");
    const body = String(parsed.body).trim().includes("Team Dimensity Labs") ? String(parsed.body).trim() : `${String(parsed.body).trim()}\n\n${signature}`;
    return { subject: String(parsed.subject || suggestions[0]).trim(), body, subjectSuggestions: suggestions, wordCount: countWords(body), source: "ollama", model: result.model };
  } catch (error) {
    return fallback(input, `Ollama was unavailable or returned invalid JSON (${error instanceof Error ? error.message : "unknown error"}).`);
  }
}
