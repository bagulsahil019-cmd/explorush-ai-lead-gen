import type { EmailTone, Prospect, TargetService } from "@/types";
import { ollamaChat, parseOllamaJson } from "@/lib/ollama";

export interface EmailGenerationResult { subject: string; body: string; identifiedOpportunity: string; suggestedService: TargetService; callToAction: string; source: "ollama" | "fallback"; model?: string; warning?: string; }
export interface EmailGenerationInput { prospect: Prospect; tone: EmailTone; senderName: string; senderRole: string; senderCompany: string; customFocus?: string; }
const SERVICES: TargetService[] = ["Website Redesign", "Local SEO & Google Ranking", "Conversion Rate Optimisation", "Performance & Mobile Upgrade", "Lead Funnel & Booking System"];
function opportunity(prospect: Prospect) {
  const audit = prospect.audit;
  if (audit && !audit.hasContactForm) return { text: "No dedicated contact or booking form was found in the available audit data.", service: "Lead Funnel & Booking System" as TargetService };
  if (audit && audit.mobileFriendlyScore < 70) return { text: `Mobile usability scored ${audit.mobileFriendlyScore}/100 in the available audit data.`, service: "Performance & Mobile Upgrade" as TargetService };
  if (audit && audit.seoScore < 70) return { text: `The available audit recorded an SEO score of ${audit.seoScore}/100.`, service: "Local SEO & Google Ranking" as TargetService };
  return { text: `An opportunity to strengthen ${prospect.targetService.toLowerCase()} for ${prospect.businessName}.`, service: prospect.targetService };
}
export function buildFallbackEmail(input: EmailGenerationInput, warning?: string): EmailGenerationResult {
  const found = opportunity(input.prospect); const first = input.prospect.contactName?.trim().split(/\s+/)[0]; const greeting = first ? `Hi ${first},` : `Hi ${input.prospect.businessName} team,`; const cta = input.tone === "Direct & Concise" ? "Open to a quick 10-minute walkthrough this week?" : "Would you be open to a brief 15-minute call next week?";
  return { subject: `A quick ${found.service.toLowerCase()} idea for ${input.prospect.businessName}`, body: `${greeting}\n\nI was reviewing ${input.prospect.businessName} in ${input.prospect.city || input.prospect.location} and noticed a practical opportunity: ${found.text}\n\nAt ${input.senderCompany}, we help businesses improve ${found.service.toLowerCase()} with focused changes.${input.customFocus?.trim() ? ` Our focus would include ${input.customFocus.trim()}.` : ""}\n\n${cta}\n\nBest,\n${input.senderName}\n${input.senderRole}, ${input.senderCompany}`, identifiedOpportunity: found.text, suggestedService: found.service, callToAction: cta, source: "fallback", warning };
}
export async function generateEmailWithOllama(input: EmailGenerationInput): Promise<EmailGenerationResult> {
  const found = opportunity(input.prospect);
  try {
    const result = await ollamaChat({ temperature: 0.45, system: `You write grounded B2B outreach for ${input.senderCompany}. Never invent facts. Return only JSON with subject, body, identifiedOpportunity, suggestedService, callToAction. suggestedService must be one of: ${SERVICES.join(" | ")}. Keep body under 170 words. Tone: ${input.tone}. Sender: ${input.senderName}, ${input.senderRole}.`, prompt: JSON.stringify({ businessName: input.prospect.businessName, industry: input.prospect.industry, location: input.prospect.location, website: input.prospect.website || null, contactName: input.prospect.contactName || null, description: input.prospect.description || null, signals: input.prospect.signals, targetService: input.prospect.targetService, customFocus: input.customFocus || null }) });
    const parsed = parseOllamaJson<Partial<EmailGenerationResult>>(result.text); if (!parsed.subject || !parsed.body) throw new Error("Ollama response was missing subject or body.");
    return { subject: String(parsed.subject).trim(), body: String(parsed.body).trim(), identifiedOpportunity: String(parsed.identifiedOpportunity || found.text).trim(), suggestedService: SERVICES.includes(parsed.suggestedService as TargetService) ? parsed.suggestedService as TargetService : input.prospect.targetService, callToAction: String(parsed.callToAction || "Would you be open to a quick conversation?").trim(), source: "ollama", model: result.model };
  } catch (error) { return buildFallbackEmail(input, `Ollama was unavailable or returned invalid JSON (${error instanceof Error ? error.message : "unknown error"}).`); }
}
