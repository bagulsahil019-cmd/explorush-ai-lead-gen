import type {
  Industry,
  LeadScore,
  Prospect,
  ScoreCategory,
  ScoreTier,
  TargetService,
  WebsiteAudit,
} from "@/types";

export interface ScoringInput {
  industry: Industry;
  targetService: TargetService;
  companySize: string;
  signals: string[];
  hasDirectEmail: boolean;
  hasPhone: boolean;
  hasLinkedIn: boolean;
  timingSignal: "high" | "medium" | "low";
  dataCompleteness: number;
  audit?: WebsiteAudit;
  website: string;
}

const INDUSTRY_SERVICE_FIT: Record<Industry, Record<TargetService, number>> = {
  "Local Restaurant": {
    "Local SEO & Google Ranking": 24,
    "Performance & Mobile Upgrade": 22,
    "Website Redesign": 21,
    "Lead Funnel & Booking System": 20,
    "Conversion Rate Optimisation": 17,
  },
  "Coaching Institute": {
    "Lead Funnel & Booking System": 24,
    "Website Redesign": 23,
    "Local SEO & Google Ranking": 21,
    "Conversion Rate Optimisation": 22,
    "Performance & Mobile Upgrade": 18,
  },
  "Real Estate Agency": {
    "Lead Funnel & Booking System": 25,
    "Conversion Rate Optimisation": 23,
    "Website Redesign": 22,
    "Local SEO & Google Ranking": 21,
    "Performance & Mobile Upgrade": 19,
  },
  "Dental Clinic": {
    "Local SEO & Google Ranking": 25,
    "Lead Funnel & Booking System": 24,
    "Performance & Mobile Upgrade": 21,
    "Website Redesign": 20,
    "Conversion Rate Optimisation": 19,
  },
  "Small IT Company": {
    "Conversion Rate Optimisation": 24,
    "Website Redesign": 23,
    "Lead Funnel & Booking System": 21,
    "Performance & Mobile Upgrade": 20,
    "Local SEO & Google Ranking": 16,
  },
};

const INDUSTRY_RELEVANCE_BASE: Record<Industry, number> = {
  "Dental Clinic": 14,
  "Real Estate Agency": 14,
  "Coaching Institute": 13,
  "Small IT Company": 12,
  "Local Restaurant": 11,
};

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function calculateLeadScore(input: ScoringInput): LeadScore {
  // 1. Service Fit (25 pts)
  const rawFit = INDUSTRY_SERVICE_FIT[input.industry]?.[input.targetService] ?? 18;
  const serviceFitReasons: string[] = [
    `${input.targetService} strongly aligns with typical acquisition needs for a ${input.industry.toLowerCase()}.`,
  ];
  let serviceFitScore = rawFit;
  if (input.audit) {
    const matchedRec = input.audit.recommendations.some(
      (r) => r.suggestedService === input.targetService
    );
    if (matchedRec) {
      serviceFitScore = Math.min(25, serviceFitScore + 1);
      serviceFitReasons.push(
        `Simulated audit flagged issues directly solved by ${input.targetService}.`
      );
    }
  } else {
    serviceFitScore = Math.max(12, serviceFitScore - 2);
    serviceFitReasons.push("Pending website audit to confirm exact service alignment.");
  }

  // 2. Observed Opportunity (25 pts)
  let oppScore = 10;
  const oppReasons: string[] = [];
  if (input.audit) {
    const failedCount = input.audit.checks.filter((c) => c.status === "fail").length;
    const warnCount = input.audit.checks.filter((c) => c.status === "warning").length;
    oppScore = 8 + failedCount * 4 + warnCount * 1.5;
    if (!input.audit.httpsEnabled) {
      oppReasons.push("Missing HTTPS creates browser trust warnings for visitors.");
    }
    if (input.audit.mobileFriendlyScore < 70) {
      oppReasons.push(
        `Mobile usability score is ${input.audit.mobileFriendlyScore}/100, limiting mobile inquiries.`
      );
    }
    if (!input.audit.hasContactForm) {
      oppReasons.push("No visible contact or booking form detected in the audit.");
    }
    if (!input.audit.hasClearCta) {
      oppReasons.push("Weak or missing above-the-fold call-to-action reduces conversions.");
    }
    if (input.audit.brokenLinks.length > 0) {
      oppReasons.push(
        `${input.audit.brokenLinks.length} broken link example(s) identified in simulated crawl.`
      );
    }
    if (oppReasons.length === 0) {
      oppReasons.push(
        "Website fundamentals are solid; incremental optimisation opportunities remain."
      );
      oppScore = Math.min(oppScore, 14);
    }
  } else {
    oppScore = input.signals.length >= 2 ? 15 : 12;
    oppReasons.push("Estimated from prospect profile — run a simulated audit for exact gap scoring.");
    if (input.signals[0]) oppReasons.push(input.signals[0]);
  }
  oppScore = clamp(oppScore, 4, 25);

  // 3. Business Relevance (15 pts)
  let relScore = INDUSTRY_RELEVANCE_BASE[input.industry] ?? 12;
  const relReasons: string[] = [
    `${input.industry} matches Explorush's core SMB client profile.`,
  ];
  const sizeLower = input.companySize.toLowerCase();
  if (sizeLower.includes("50") || sizeLower.includes("40") || sizeLower.includes("25") || sizeLower.includes("30") || sizeLower.includes("60")) {
    relScore = Math.min(15, relScore + 1);
    relReasons.push(`Team size (${input.companySize}) indicates active marketing capacity.`);
  } else if (sizeLower.includes("1-5") || sizeLower.includes("2-8")) {
    relScore = Math.max(8, relScore - 2);
    relReasons.push(`Smaller team (${input.companySize}) may have leaner digital budgets.`);
  } else {
    relReasons.push(`Established local operation (${input.companySize}).`);
  }
  relScore = clamp(relScore, 5, 15);

  // 4. Contactability (15 pts)
  let contactScore = 0;
  const contactReasons: string[] = [];
  if (input.hasDirectEmail) {
    contactScore += 7;
    contactReasons.push("Direct demo contact email is available.");
  } else {
    contactScore += 2;
    contactReasons.push("Only generic contact route available.");
  }
  if (input.hasPhone) {
    contactScore += 4;
    contactReasons.push("Business phone number is recorded.");
  }
  if (input.hasLinkedIn) {
    contactScore += 4;
    contactReasons.push("Decision-maker profile / social presence listed.");
  } else {
    contactReasons.push("No LinkedIn profile attached yet.");
  }
  contactScore = clamp(contactScore, 0, 15);

  // 5. Timing (10 pts)
  let timingScore = 5;
  const timingReasons: string[] = [];
  if (input.timingSignal === "high") {
    timingScore = 9;
    timingReasons.push("Active growth or seasonal demand window makes outreach timely.");
  } else if (input.timingSignal === "medium") {
    timingScore = 6;
    timingReasons.push("Moderate urgency; steady local competition supports improvement outreach.");
  } else {
    timingScore = 3;
    timingReasons.push("Low immediate urgency signals observed.");
  }
  if (input.signals.some((s) => /launch|expand|new|peak|hiring|open/i.test(s))) {
    timingScore = Math.min(10, timingScore + 1);
    timingReasons.push("Expansion or hiring activity noted in demo profile.");
  }
  timingScore = clamp(timingScore, 1, 10);

  // 6. Data Confidence (10 pts)
  let confScore = Math.round((input.dataCompleteness / 100) * 7);
  const confReasons: string[] = [
    `Profile data completeness is ${input.dataCompleteness}% (demo dataset).`,
  ];
  if (input.audit) {
    confScore += 3;
    confReasons.push("Includes simulated website audit findings.");
  } else {
    confReasons.push("Audit not yet run — run an audit to raise confidence.");
  }
  confScore = clamp(confScore, 2, 10);

  const categories: ScoreCategory[] = [
    {
      key: "serviceFit",
      label: "Service Fit",
      score: clamp(serviceFitScore, 0, 25),
      maxScore: 25,
      reasons: serviceFitReasons,
    },
    {
      key: "observedOpportunity",
      label: "Observed Opportunity",
      score: oppScore,
      maxScore: 25,
      reasons: oppReasons,
    },
    {
      key: "businessRelevance",
      label: "Business Relevance",
      score: relScore,
      maxScore: 15,
      reasons: relReasons,
    },
    {
      key: "contactability",
      label: "Contactability",
      score: contactScore,
      maxScore: 15,
      reasons: contactReasons,
    },
    {
      key: "timing",
      label: "Timing",
      score: timingScore,
      maxScore: 10,
      reasons: timingReasons,
    },
    {
      key: "dataConfidence",
      label: "Data Confidence",
      score: confScore,
      maxScore: 10,
      reasons: confReasons,
    },
  ];

  const total = categories.reduce((sum, cat) => sum + cat.score, 0);
  const tier: ScoreTier =
    total >= 75 ? "Priority" : total >= 50 ? "Review" : "Deprioritise";

  const summary =
    tier === "Priority"
      ? `High-value outreach candidate (${total}/100) with clear digital gaps and strong fit for ${input.targetService}.`
      : tier === "Review"
      ? `Promising prospect (${total}/100) worth reviewing after verifying audit gaps and timing.`
      : `Lower-priority lead (${total}/100) — limited immediate urgency or fewer observable gaps.`;

  return {
    total,
    tier,
    categories,
    summary,
    calculatedAt: new Date().toISOString(),
  };
}

export function rescoreProspect(prospect: Prospect, audit?: WebsiteAudit): Prospect {
  const effectiveAudit = audit ?? prospect.audit;
  const score = calculateLeadScore({
    industry: prospect.industry,
    targetService: prospect.targetService,
    companySize: prospect.companySize,
    signals: prospect.signals,
    hasDirectEmail: prospect.hasDirectEmail,
    hasPhone: prospect.hasPhone,
    hasLinkedIn: prospect.hasLinkedIn,
    timingSignal: prospect.timingSignal,
    dataCompleteness: prospect.dataCompleteness,
    audit: effectiveAudit,
    website: prospect.website,
  });
  return {
    ...prospect,
    audit: effectiveAudit,
    score,
    lastUpdatedAt: new Date().toISOString(),
  };
}
