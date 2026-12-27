import type {
  Campaign,
  MasterEmailTone,
  Prospect,
} from "@/types";
import { hashString } from "./utils";

export type MasterPromptAction =
  | "generate"
  | "subjects"
  | "refine_professional"
  | "refine_shorter"
  | "refine_persuasive"
  | "change_tone";

export interface MasterPromptInput {
  action: MasterPromptAction;
  campaign: Pick<
    Campaign,
    | "id"
    | "name"
    | "industry"
    | "location"
    | "dailyLeadLimit"
    | "targetService"
    | "leadsDiscovered"
  >;
  lead: Pick<
    Prospect,
    | "id"
    | "businessName"
    | "industry"
    | "location"
    | "city"
    | "website"
    | "contactName"
    | "contactRole"
    | "contactEmail"
    | "phone"
    | "description"
    | "signals"
    | "targetService"
  >;
  tone: MasterEmailTone;
  currentSubject?: string;
  currentBody?: string;
}

export interface MasterPromptResult {
  subject: string;
  body: string;
  subjectSuggestions?: string[];
  wordCount: number;
  source: "gemini" | "fallback";
  model?: string;
  warning?: string;
}

export const MASTER_EMAIL_SIGNATURE = `Regards,
Team Dimensity Labs
Website: https://dimensity.com`;

export function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function cleanOptional(value: string | undefined | null): string | null {
  const v = (value ?? "").trim();
  if (!v) return null;
  if (/^(n\/a|none|unknown|not provided)$/i.test(v)) return null;
  return v;
}

function ensureSignature(body: string): string {
  const trimmed = body.trim();
  if (trimmed.includes("Team Dimensity Labs")) return trimmed;
  return `${trimmed}\n\n${MASTER_EMAIL_SIGNATURE}`;
}

function buildFallbackSubjects(input: MasterPromptInput): string[] {
  const name = input.lead.businessName;
  const service = input.campaign.targetService;
  const city = input.lead.city || input.campaign.location;
  const seed = hashString(`${input.lead.id}:${service}`);

  const bank = [
    `A ${service.toLowerCase()} idea for ${name}`,
    `Improving ${name}'s online customer experience`,
    `Quick website thought for ${name} in ${city}`,
    `Helping ${name} capture more local enquiries`,
    `Online presence idea for ${name}`,
  ];
  return [
    bank[seed % bank.length],
    bank[(seed + 1) % bank.length],
    bank[(seed + 2) % bank.length],
  ];
}

function buildFallbackEmail(
  input: MasterPromptInput,
  warning?: string
): MasterPromptResult {
  const { campaign, lead, tone, action, currentSubject, currentBody } = input;
  const subjects = buildFallbackSubjects(input);

  if (action === "subjects") {
    return {
      subject: currentSubject?.trim() || subjects[0],
      body: currentBody?.trim() || "",
      subjectSuggestions: subjects,
      wordCount: countWords(currentBody || ""),
      source: "fallback",
      warning,
    };
  }

  const name = lead.businessName;
  const firstName =
    lead.contactName && !/owner|manager|admin/i.test(lead.contactName)
      ? lead.contactName.split(" ")[0]
      : null;
  const greeting = firstName ? `Hi ${firstName},` : `Hi ${name} team,`;
  const hasWebsite = Boolean(cleanOptional(lead.website));
  const city = lead.city || campaign.location;
  const isRestaurant = /restaurant|food|cafe|bistro|eatery|kitchen/i.test(
    `${lead.industry} ${campaign.industry}`
  );
  const seed = hashString(`${lead.id}:${tone}:${action}`);

  const opening =
    tone === "Friendly" || tone === "Conversational"
      ? `I came across ${name} while researching ${lead.industry.toLowerCase()} businesses in ${city} and wanted to share a quick idea.`
      : tone === "Premium Business"
      ? `I was reviewing established ${lead.industry.toLowerCase()} businesses across ${city} and took note of ${name}.`
      : `I noticed ${name} while looking into ${lead.industry.toLowerCase()} businesses in ${city} and wanted to reach out briefly.`;

  const observation = hasWebsite
    ? `Looking at your listed online presence (${lead.website}), there may be an opportunity to refresh how visitors explore your offerings on mobile.`
    : `Since a dedicated website wasn't listed in our available profile, creating a clean, mobile-first online home could help local customers find key details faster.`;

  const problems = isRestaurant
    ? [
        "many local diners check menus, directions, and reservation or enquiry options straight from their phones before visiting",
        "an outdated layout, slow loading, or hard-to-read menu can quietly send hungry visitors elsewhere",
      ]
    : [
        "prospective customers often decide whether to enquire within seconds of opening a business page on mobile",
        "outdated design, slow loading, or unclear enquiry paths can create unnecessary friction",
      ];

  const valueOptions = isRestaurant
    ? "At Dimensity Labs, we help local restaurants elevate their digital presence through modern website redesign, mobile-first UX, faster loading speeds, online menus, and streamlined reservation or enquiry systems."
    : `At Dimensity Labs, we help ${lead.industry.toLowerCase()} businesses strengthen their online presence through ${campaign.targetService.toLowerCase()}, mobile-first user experience, faster performance, and clearer enquiry flows.`;

  const ctaOptions = [
    "If this is on your radar, would you be open to a quick, no-pressure conversation this week?",
    "Would it make sense to share a few simple ideas tailored to your business?",
    "If you're interested, I'd be glad to walk through what a practical refresh could look like.",
  ];

  let subject = subjects[0];
  let body: string;

  if (action === "refine_shorter") {
    body = `${greeting}

${opening} ${observation}

${valueOptions}

${ctaOptions[0]}

${MASTER_EMAIL_SIGNATURE}`;
    subject = currentSubject?.trim() || `Quick idea for ${name}`;
  } else if (action === "refine_persuasive") {
    body = `${greeting}

${opening}

${observation} ${problems[0].charAt(0).toUpperCase() + problems[0].slice(1)} — removing that friction can directly turn existing interest into real customer enquiries.

${valueOptions}

${ctaOptions[2]}

${MASTER_EMAIL_SIGNATURE}`;
    subject = currentSubject?.trim() || `Turning more visitors into enquiries for ${name}`;
  } else if (action === "refine_professional" || action === "change_tone") {
    const toneLine =
      tone === "Direct and Concise"
        ? `In short: ${valueOptions}`
        : tone === "Friendly"
        ? `We'd love to help make it effortless for customers in ${city} to discover and reach you. ${valueOptions}`
        : valueOptions;
    body = `${greeting}

${opening}

${observation} ${problems[seed % problems.length].charAt(0).toUpperCase() + problems[seed % problems.length].slice(1)}.

${toneLine}

${ctaOptions[seed % ctaOptions.length]}

${MASTER_EMAIL_SIGNATURE}`;
    subject = currentSubject?.trim() || subjects[seed % subjects.length];
  } else {
    body = `${greeting}

${opening}

${observation} ${problems[seed % problems.length].charAt(0).toUpperCase() + problems[seed % problems.length].slice(1)}.

${valueOptions}

${ctaOptions[seed % ctaOptions.length]}

${MASTER_EMAIL_SIGNATURE}`;
  }

  return {
    subject,
    body,
    subjectSuggestions: subjects,
    wordCount: countWords(body),
    source: "fallback",
    warning,
  };
}

export async function generateMasterPromptEmail(
  input: MasterPromptInput
): Promise<MasterPromptResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

  if (!apiKey) {
    return buildFallbackEmail(
      input,
      "GEMINI_API_KEY is not configured — generated using grounded Master Prompt fallback."
    );
  }

  const website = cleanOptional(input.lead.website);
  const email = cleanOptional(input.lead.contactEmail);
  const phone = cleanOptional(input.lead.phone);
  const description = cleanOptional(input.lead.description);

  const taskInstruction =
    input.action === "subjects"
      ? `Generate exactly 3 distinct, short, engaging, non-clickbait subject lines for the lead below.`
      : input.action === "refine_professional"
      ? `Rewrite the current email to sound more polished, executive, and professional while keeping every fact accurate and staying between 100 and 160 words.`
      : input.action === "refine_shorter"
      ? `Rewrite the current email to be crisper and shorter (aim for 90–120 words) without losing personalization or clarity.`
      : input.action === "refine_persuasive"
      ? `Rewrite the current email to focus more clearly on tangible business benefits and low-friction next steps (110–160 words), without hype or misleading urgency.`
      : input.action === "change_tone"
      ? `Rewrite the current email strictly in the "${input.tone}" tone (100–160 words), preserving only verified facts.`
      : `Write a unique, natural, human-sounding cold outreach email for the business lead below in the "${input.tone}" tone.`;

  const prompt = `You are a senior B2B copywriter writing on behalf of Team Dimensity Labs (Website: https://dimensity.com).

TASK:
${taskInstruction}

STRICT GROUNDING & QUALITY RULES:
- NEVER invent business facts, awards, reviews, achievements, revenue, or client testimonials.
- NEVER claim Dimensity Labs has worked with this business.
- NEVER pretend to have audited their website or cite fake speed/SEO scores.
- Only reference information actually present in LEAD_DATA. If website is null, do NOT invent a URL.
- Avoid generic mass-email phrases ("I hope this email finds you well"), excessive flattery, and misleading urgency.
- Target 100–160 words for the full email body (including signature).
- Use this exact structure for emails:
  A. Subject line (short, relevant, non-clickbait)
  B. Personalized opening addressing the business by its actual name
  C. Potential website opportunity framed honestly (e.g., outdated design, mobile responsiveness, slow load experience, missing online menu, reservation/enquiry friction, online ordering integration) — NEVER claim you audited them
  D. Value proposition: how Dimensity Labs helps via ${input.campaign.targetService} (modern redesign, mobile-first UX, performance, online menu/booking/enquiry systems where relevant to the industry)
  E. Simple, low-pressure CTA
  F. Exact signature:
Regards,
Team Dimensity Labs
Website: https://dimensity.com

CAMPAIGN_DATA:
${JSON.stringify(
  {
    campaignName: input.campaign.name,
    industry: input.campaign.industry,
    targetLocation: input.campaign.location,
    dailyLeadLimit: input.campaign.dailyLeadLimit,
    servicePitch: input.campaign.targetService,
    totalDiscoveredLeads: input.campaign.leadsDiscovered,
  },
  null,
  2
)}

LEAD_DATA:
${JSON.stringify(
  {
    businessName: input.lead.businessName,
    industry: input.lead.industry,
    location: input.lead.location,
    website,
    businessEmail: email,
    contactName: cleanOptional(input.lead.contactName),
    contactRole: cleanOptional(input.lead.contactRole),
    phone,
    description,
    observedSignals: input.lead.signals,
  },
  null,
  2
)}
${
  input.currentSubject || input.currentBody
    ? `\nCURRENT_DRAFT:\nSubject: ${input.currentSubject || ""}\nBody:\n${input.currentBody || ""}\n`
    : ""
}
Return ONLY valid JSON matching:
{
  "subject": "string",
  "body": "string (plain text with \\n line breaks, ending with exact signature)",
  "subjectSuggestions": ["string", "string", "string"]
}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: input.action === "subjects" ? 0.7 : 0.55,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    clearTimeout(timeout);

    if (response.status === 429) {
      return buildFallbackEmail(
        input,
        "Gemini rate limit reached (HTTP 429) — automatically used grounded template fallback. Retry in a moment for live AI."
      );
    }

    if (!response.ok) {
      return buildFallbackEmail(
        input,
        `Gemini API returned HTTP ${response.status} — automatically used grounded template fallback.`
      );
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) {
      return buildFallbackEmail(
        input,
        "Gemini returned an empty response — automatically used grounded template fallback."
      );
    }

    const parsed = JSON.parse(raw) as {
      subject?: string;
      body?: string;
      subjectSuggestions?: string[];
    };

    const suggestions = Array.isArray(parsed.subjectSuggestions)
      ? parsed.subjectSuggestions
          .map((s) => String(s).trim())
          .filter(Boolean)
          .slice(0, 3)
      : buildFallbackSubjects(input);

    if (input.action === "subjects") {
      return {
        subject: input.currentSubject?.trim() || suggestions[0],
        body: input.currentBody?.trim() || "",
        subjectSuggestions: suggestions,
        wordCount: countWords(input.currentBody || ""),
        source: "gemini",
        model,
      };
    }

    const finalSubject =
      String(parsed.subject || "").trim() || suggestions[0];
    const finalBody = ensureSignature(String(parsed.body || ""));

    if (!parsed.body || countWords(finalBody) < 25) {
      return buildFallbackEmail(
        input,
        "Gemini returned incomplete email body — automatically used grounded template fallback."
      );
    }

    return {
      subject: finalSubject,
      body: finalBody,
      subjectSuggestions: suggestions,
      wordCount: countWords(finalBody),
      source: "gemini",
      model,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    return buildFallbackEmail(
      input,
      `Gemini request failed (${msg}) — automatically used grounded template fallback.`
    );
  }
}
