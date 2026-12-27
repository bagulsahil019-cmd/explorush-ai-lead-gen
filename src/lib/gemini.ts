import type { EmailTone, Prospect, TargetService } from "@/types";

export interface EmailGenerationResult {
  subject: string;
  body: string;
  identifiedOpportunity: string;
  suggestedService: TargetService;
  callToAction: string;
  source: "gemini" | "fallback";
  model?: string;
  warning?: string;
}

export interface EmailGenerationInput {
  prospect: Prospect;
  tone: EmailTone;
  senderName: string;
  senderRole: string;
  senderCompany: string;
  customFocus?: string;
}

function pickOpportunity(prospect: Prospect): {
  opportunity: string;
  suggestedService: TargetService;
  specificLine: string;
} {
  const audit = prospect.audit;
  if (audit) {
    const failed = audit.checks.filter((c) => c.status === "fail");
    const warned = audit.checks.filter((c) => c.status === "warning");

    if (!audit.hasContactForm) {
      return {
        opportunity:
          "No dedicated contact or booking form was found in the simulated audit, making it harder for visitors to enquire directly online.",
        suggestedService: "Lead Funnel & Booking System",
        specificLine:
          "visitors don't appear to have a quick contact or booking form to submit an inquiry directly on the site",
      };
    }
    if (!audit.httpsEnabled) {
      return {
        opportunity:
          "The site lacks HTTPS protection in the simulated audit, which triggers browser warnings and undermines visitor trust.",
        suggestedService: "Website Redesign",
        specificLine:
          "the website appears to run without HTTPS, which can display a 'Not Secure' warning to prospective clients",
      };
    }
    if (audit.mobileFriendlyScore < 70) {
      return {
        opportunity: `Mobile usability scored ${audit.mobileFriendlyScore}/100 in the simulated audit, which can reduce inquiries from smartphone visitors.`,
        suggestedService: "Performance & Mobile Upgrade",
        specificLine: `mobile usability scored ${audit.mobileFriendlyScore}/100 in our review, suggesting smartphone visitors may run into layout friction`,
      };
    }
    if (audit.performanceScore < 65) {
      return {
        opportunity: `Simulated page speed scored ${audit.performanceScore}/100 (${audit.loadTimeSeconds}s load time), creating drop-off risk before visitors engage.`,
        suggestedService: "Performance & Mobile Upgrade",
        specificLine: `page speed came in around ${audit.loadTimeSeconds}s (${audit.performanceScore}/100 performance), which can cause visitors to bounce before viewing your services`,
      };
    }
    if (!audit.metaDescriptionPresent || audit.seoScore < 70) {
      return {
        opportunity: `SEO metadata gaps (score ${audit.seoScore}/100) limit search visibility for local buyers.`,
        suggestedService: "Local SEO & Google Ranking",
        specificLine:
          "a few on-page SEO basics — including homepage meta description and heading structure — could be tightened to improve local search visibility",
      };
    }
    if (!audit.hasClearCta) {
      return {
        opportunity:
          "The simulated audit flagged a weak above-the-fold call-to-action, reducing conversion clarity.",
        suggestedService: "Conversion Rate Optimisation",
        specificLine:
          "the main call-to-action above the fold could be clearer so visitors immediately know the best next step",
      };
    }
    if (failed.length > 0 || warned.length > 0) {
      const top = failed[0] ?? warned[0];
      return {
        opportunity: `${top.label}: ${top.detail}`,
        suggestedService: audit.recommendations[0]?.suggestedService ?? prospect.targetService,
        specificLine: `${top.label.toLowerCase()} flagged a quick improvement area (${top.value})`,
      };
    }
  }

  return {
    opportunity: `Opportunity to strengthen ${prospect.targetService.toLowerCase()} for ${prospect.businessName} in ${prospect.city} to capture more inbound leads.`,
    suggestedService: prospect.targetService,
    specificLine: `there may be a practical opportunity to strengthen your ${prospect.targetService.toLowerCase()} flow for prospective clients in ${prospect.city}`,
  };
}

export function buildFallbackEmail(
  input: EmailGenerationInput,
  warning?: string
): EmailGenerationResult {
  const { prospect, tone, senderName, senderRole, senderCompany, customFocus } = input;
  const trimmedContact = prospect.contactName?.trim() || "";
  const firstName = trimmedContact ? trimmedContact.split(" ")[0] : "";
  const websiteRef = prospect.website?.trim()
    ? ` (${prospect.website.trim()})`
    : "";
  const websitePhrase = prospect.website?.trim()
    ? `I looked at ${prospect.website.trim()}`
    : `I reviewed your available business profile`;
  const { opportunity, suggestedService, specificLine } = pickOpportunity(prospect);

  const greeting = firstName
    ? tone === "Direct & Concise"
      ? `Hello ${firstName},`
      : `Hi ${firstName},`
    : `Hi ${prospect.businessName} team,`;

  const subject =
    tone === "Direct & Concise"
      ? `Quick website idea for ${prospect.businessName}`
      : tone === "Warm & Friendly"
      ? `A quick note about ${prospect.businessName}'s online experience`
      : `Opportunity noticed on ${prospect.businessName}'s website`;

  const focusSentence = customFocus?.trim()
    ? ` We also kept your focus area in mind: ${customFocus.trim()}.`
    : "";

  const ctaText =
    tone === "Direct & Concise"
      ? "Open to a quick 10-minute walkthrough this week?"
      : "Would you be open to a brief 15-minute call next week to review a short 3-point checklist I put together?";

  const brokenLine =
    prospect.audit && prospect.audit.brokenLinks.length > 0
      ? `\n\nWe also noticed ${prospect.audit.brokenLinks.length} outdated link example(s) such as ${prospect.audit.brokenLinks[0].url} (HTTP ${prospect.audit.brokenLinks[0].statusCode}) that are worth cleaning up.`
      : "";

  const body =
    tone === "Direct & Concise"
      ? `${greeting}

I took a quick look at ${prospect.businessName}${websiteRef} and noticed ${specificLine}.${brokenLine}

At ${senderCompany}, we help ${prospect.industry.toLowerCase()} teams in ${prospect.city} turn existing website visitors into qualified enquiries through focused ${suggestedService.toLowerCase()}.${focusSentence}

${ctaText}

Best,
${senderName}
${senderRole}, ${senderCompany}`
      : `${greeting}

I hope your week is going well at ${prospect.businessName}. While reviewing ${prospect.industry.toLowerCase()} businesses in ${prospect.city}, ${websitePhrase} and spotted a practical improvement worth sharing.

Specifically, ${specificLine}. Addressing this typically helps businesses capture more enquiries from the traffic they already receive.${brokenLine}${focusSentence}

At ${senderCompany}, our team focuses on ${suggestedService.toLowerCase()} tailored to growing ${prospect.industry.toLowerCase()} businesses — without overcomplicating your day-to-day workflow.

${ctaText} No pressure at all — happy to send the summary over email instead if that's easier.

Warm regards,
${senderName}
${senderRole}, ${senderCompany}`;

  return {
    subject,
    body,
    identifiedOpportunity: opportunity,
    suggestedService,
    callToAction: ctaText,
    source: "fallback",
    warning,
  };
}

export async function generateEmailWithGemini(
  input: EmailGenerationInput
): Promise<EmailGenerationResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

  if (!apiKey) {
    return buildFallbackEmail(
      input,
      "GEMINI_API_KEY is not configured — generated using Explorush's grounded template fallback."
    );
  }

  const { prospect, tone, senderName, senderRole, senderCompany, customFocus } = input;

  const auditFacts = prospect.audit
    ? {
        overallHealth: `${prospect.audit.overallHealth}/100 (simulated demo audit)`,
        httpsEnabled: prospect.audit.httpsEnabled,
        mobileFriendlyScore: `${prospect.audit.mobileFriendlyScore}/100`,
        performanceScore: `${prospect.audit.performanceScore}/100`,
        loadTimeSeconds: `${prospect.audit.loadTimeSeconds}s`,
        seoScore: `${prospect.audit.seoScore}/100`,
        metaDescriptionPresent: prospect.audit.metaDescriptionPresent,
        hasContactForm: prospect.audit.hasContactForm,
        hasClearCta: prospect.audit.hasClearCta,
        brokenLinkExamples: prospect.audit.brokenLinks.map(
          (l) => `${l.url} (HTTP ${l.statusCode})`
        ),
        failedChecks: prospect.audit.checks
          .filter((c) => c.status === "fail")
          .map((c) => `${c.label}: ${c.detail}`),
        warnings: prospect.audit.checks
          .filter((c) => c.status === "warning")
          .map((c) => `${c.label}: ${c.detail}`),
      }
    : "No website audit has been run yet.";

  const systemPrompt = `You are a senior B2B outreach copywriter for ${senderCompany}.
Write a personalised, concise, human-sounding cold outreach email grounded STRICTLY in the provided prospect and audit facts.
CRITICAL RULES:
- NEVER invent business facts, awards, revenue, customer counts, reviews, or metrics not explicitly present in the input JSON.
- Only reference website findings explicitly present in auditFacts.
- Tone requested: ${tone}.
- Sender: ${senderName}, ${senderRole} at ${senderCompany}.
- Keep the email body under 170 words, clear, respectful, and non-spammy.
- Return ONLY valid JSON matching this schema:
{
  "subject": "string",
  "body": "string (plain text with \\n line breaks)",
  "identifiedOpportunity": "string (1 concise sentence referencing the actual fact)",
  "suggestedService": "one of: Website Redesign | Local SEO & Google Ranking | Conversion Rate Optimisation | Performance & Mobile Upgrade | Lead Funnel & Booking System",
  "callToAction": "string (1 sentence CTA)"
}`;

  const payloadContext = {
    businessName: prospect.businessName,
    industry: prospect.industry,
    location: prospect.location,
    website: prospect.website,
    contactName: prospect.contactName,
    contactRole: prospect.contactRole,
    description: prospect.description,
    preferredTargetService: prospect.targetService,
    signals: prospect.signals,
    leadScore: `${prospect.score.total}/100 (${prospect.score.tier})`,
    customFocus: customFocus?.trim() || null,
    auditFacts,
  };

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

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
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `${systemPrompt}\n\nPROSPECT DATA:\n${JSON.stringify(
                    payloadContext,
                    null,
                    2
                  )}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.45,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    clearTimeout(timeout);

    if (!response.ok) {
      return buildFallbackEmail(
        input,
        `Gemini API returned HTTP ${response.status} — automatically fell back to grounded template mode.`
      );
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return buildFallbackEmail(
        input,
        "Gemini returned an empty response — automatically fell back to grounded template mode."
      );
    }

    const parsed = JSON.parse(rawText) as Partial<EmailGenerationResult>;
    const validServices: TargetService[] = [
      "Website Redesign",
      "Local SEO & Google Ranking",
      "Conversion Rate Optimisation",
      "Performance & Mobile Upgrade",
      "Lead Funnel & Booking System",
    ];

    if (!parsed.subject || !parsed.body) {
      return buildFallbackEmail(
        input,
        "Gemini response was missing required fields — automatically fell back to grounded template mode."
      );
    }

    return {
      subject: String(parsed.subject).trim(),
      body: String(parsed.body).trim(),
      identifiedOpportunity:
        String(parsed.identifiedOpportunity || "").trim() ||
        pickOpportunity(prospect).opportunity,
      suggestedService: validServices.includes(
        parsed.suggestedService as TargetService
      )
        ? (parsed.suggestedService as TargetService)
        : prospect.targetService,
      callToAction:
        String(parsed.callToAction || "").trim() ||
        "Would you be open to a quick 15-minute call next week?",
      source: "gemini",
      model,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return buildFallbackEmail(
      input,
      `Could not reach Gemini API (${message}) — automatically fell back to grounded template mode.`
    );
  }
}
