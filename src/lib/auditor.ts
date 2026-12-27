import type {
  AuditCheck,
  AuditRecommendation,
  BrokenLinkExample,
  Industry,
  TargetService,
  WebsiteAudit,
} from "@/types";
import { hashString, generateId } from "./utils";

export interface AuditPreset {
  httpsEnabled?: boolean;
  mobileFriendlyScore?: number;
  performanceScore?: number;
  loadTimeSeconds?: number;
  seoScore?: number;
  hasContactForm?: boolean;
  hasClearCta?: boolean;
  metaDescriptionPresent?: boolean;
  h1Count?: number;
  brokenLinkPaths?: string[];
}

const INDUSTRY_BROKEN_PATHS: Record<Industry, string[]> = {
  "Local Restaurant": ["/menu-2023.pdf", "/reservations-old", "/catering-packages"],
  "Coaching Institute": ["/admissions-2024", "/brochure/jee-batch.pdf", "/faculty/legacy"],
  "Real Estate Agency": ["/listings/sold-oakwood", "/emi-calculator-v1", "/virtual-tour-old"],
  "Dental Clinic": ["/services/cosmetic-old", "/book-appointment-v1", "/insurance-faq"],
  "Small IT Company": ["/case-studies/fintech-2022", "/careers-old", "/blog/cloud-migration-draft"],
};

function sanitizeDomain(website: string): string {
  const cleaned = website.trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  return cleaned || "example-business.demo";
}

export function runSimulatedAudit(
  prospect: {
    id: string;
    businessName: string;
    industry: Industry;
    website: string;
    targetService: TargetService;
  },
  preset?: AuditPreset
): WebsiteAudit {
  const seed = hashString(`${prospect.id}:${prospect.website}:${prospect.businessName}`);
  const domain = sanitizeDomain(prospect.website);

  const httpsEnabled = preset?.httpsEnabled ?? seed % 5 !== 0;
  const mobileFriendlyScore =
    preset?.mobileFriendlyScore ?? 48 + (seed % 47); // 48-94
  const performanceScore =
    preset?.performanceScore ?? 38 + ((seed >> 3) % 54); // 38-91
  const loadTimeSeconds =
    preset?.loadTimeSeconds ??
    Number((6.2 - (performanceScore / 100) * 4.4).toFixed(1));
  const metaDescriptionPresent =
    preset?.metaDescriptionPresent ?? (seed >> 2) % 3 !== 0;
  const h1Count = preset?.h1Count ?? ((seed >> 4) % 4 === 0 ? 0 : (seed >> 5) % 4 === 0 ? 3 : 1);
  const seoScore =
    preset?.seoScore ??
    Math.min(
      95,
      Math.max(
        32,
        (metaDescriptionPresent ? 42 : 18) +
          (h1Count === 1 ? 24 : 10) +
          (httpsEnabled ? 15 : 0) +
          ((seed >> 6) % 18)
      )
    );
  const hasContactForm = preset?.hasContactForm ?? (seed >> 1) % 3 !== 0;
  const hasClearCta = preset?.hasClearCta ?? (seed >> 7) % 5 > 1;

  const pathPool = preset?.brokenLinkPaths ?? INDUSTRY_BROKEN_PATHS[prospect.industry];
  const brokenCount =
    preset?.brokenLinkPaths !== undefined
      ? preset.brokenLinkPaths.length
      : performanceScore < 65
      ? 2
      : seoScore < 72
      ? 1
      : 0;

  const brokenLinks: BrokenLinkExample[] = pathPool
    .slice(0, brokenCount)
    .map((path, idx) => ({
      url: `${httpsEnabled ? "https" : "http"}://${domain}${path}`,
      statusCode: idx % 2 === 0 ? 404 : 500,
      foundOn: idx === 0 ? "/" : "/services",
    }));

  const checks: AuditCheck[] = [
    {
      id: "https",
      label: "HTTPS & SSL Certificate",
      category: "Security",
      status: httpsEnabled ? "pass" : "fail",
      value: httpsEnabled ? "Enabled (Valid TLS)" : "Missing / HTTP Only",
      detail: httpsEnabled
        ? "Simulated check shows secure HTTPS redirection is active."
        : "Visitors see a 'Not Secure' browser warning before browsing or submitting details.",
    },
    {
      id: "mobile",
      label: "Mobile Friendliness",
      category: "Mobile",
      status:
        mobileFriendlyScore >= 80
          ? "pass"
          : mobileFriendlyScore >= 62
          ? "warning"
          : "fail",
      value: `${mobileFriendlyScore}/100`,
      detail:
        mobileFriendlyScore >= 80
          ? "Responsive viewport and tap targets render cleanly on phone screens."
          : mobileFriendlyScore >= 62
          ? "Minor horizontal overflow and small tap targets detected on narrow viewports."
          : "Text scaling, navigation menu, and buttons are difficult to use on mobile devices.",
    },
    {
      id: "performance",
      label: "Website Performance & Speed",
      category: "Performance",
      status:
        performanceScore >= 78
          ? "pass"
          : performanceScore >= 58
          ? "warning"
          : "fail",
      value: `${performanceScore}/100 (${loadTimeSeconds}s LCP)`,
      detail:
        performanceScore >= 78
          ? `Simulated Largest Contentful Paint is ${loadTimeSeconds}s, within recommended threshold.`
          : performanceScore >= 58
          ? `Simulated load time (${loadTimeSeconds}s) is slower than optimal due to unoptimised media.`
          : `Slow simulated load time (${loadTimeSeconds}s) can cause high bounce rates on mobile traffic.`,
    },
    {
      id: "seo",
      label: "SEO Metadata & Heading Structure",
      category: "SEO",
      status:
        metaDescriptionPresent && h1Count === 1 && seoScore >= 75
          ? "pass"
          : seoScore >= 55
          ? "warning"
          : "fail",
      value: `${seoScore}/100`,
      detail: !metaDescriptionPresent
        ? "Homepage meta description is missing, reducing search result click-through clarity."
        : h1Count !== 1
        ? `Detected ${h1Count} H1 heading(s); a single descriptive H1 per page is recommended.`
        : "Title tag, meta description, and primary heading structure look balanced.",
    },
    {
      id: "contact_form",
      label: "Contact / Inquiry Form Availability",
      category: "Lead Capture",
      status: hasContactForm ? "pass" : "fail",
      value: hasContactForm ? "Form Detected" : "Not Found",
      detail: hasContactForm
        ? "An accessible inquiry or callback form is visible on the site."
        : "No dedicated contact or booking form found; visitors must manually email or call.",
    },
    {
      id: "cta",
      label: "Primary Call-to-Action (CTA)",
      category: "Conversion",
      status: hasClearCta ? "pass" : "warning",
      value: hasClearCta ? "Clear Above-the-Fold CTA" : "Weak / Buried CTA",
      detail: hasClearCta
        ? "Primary action button is visible early on the homepage."
        : "No prominent primary action button above the fold guiding visitors to enquire or book.",
    },
    {
      id: "broken_links",
      label: "Broken Link Hygiene",
      category: "Reliability",
      status:
        brokenLinks.length === 0
          ? "pass"
          : brokenLinks.length === 1
          ? "warning"
          : "fail",
      value:
        brokenLinks.length === 0
          ? "0 Broken Links"
          : `${brokenLinks.length} Example Link(s) Broken`,
      detail:
        brokenLinks.length === 0
          ? "Simulated crawl sampled key pages with no 404/500 responses."
          : `Sampled links returned HTTP ${brokenLinks.map((b) => b.statusCode).join(", ")} errors.`,
    },
  ];

  const recommendations: AuditRecommendation[] = [];

  if (!httpsEnabled) {
    recommendations.push({
      id: "rec_https",
      title: "Install SSL certificate and enforce HTTPS redirects",
      priority: "High",
      impact: "Removes browser security warnings and protects search ranking trust signals.",
      suggestedService: "Website Redesign",
      effort: "Quick Win",
    });
  }
  if (!hasContactForm) {
    recommendations.push({
      id: "rec_form",
      title: "Add a frictionless lead capture or booking form",
      priority: "High",
      impact: "Captures high-intent visitors 24/7 instead of relying only on phone calls.",
      suggestedService: "Lead Funnel & Booking System",
      effort: "Quick Win",
    });
  }
  if (mobileFriendlyScore < 72) {
    recommendations.push({
      id: "rec_mobile",
      title: "Rebuild mobile navigation and responsive layouts",
      priority: "High",
      impact: "Improves browsing experience and inquiry rates for smartphone visitors.",
      suggestedService: "Performance & Mobile Upgrade",
      effort: "Moderate",
    });
  }
  if (performanceScore < 68) {
    recommendations.push({
      id: "rec_perf",
      title: "Compress hero assets and optimise page speed",
      priority: "Medium",
      impact: `Bringing simulated load time down from ${loadTimeSeconds}s toward ~2.0s reduces bounce risk.`,
      suggestedService: "Performance & Mobile Upgrade",
      effort: "Moderate",
    });
  }
  if (!metaDescriptionPresent || h1Count !== 1 || seoScore < 72) {
    recommendations.push({
      id: "rec_seo",
      title: "Complete on-page SEO metadata and local schema",
      priority: "Medium",
      impact: "Helps local prospects find the business clearly for high-intent search queries.",
      suggestedService: "Local SEO & Google Ranking",
      effort: "Quick Win",
    });
  }
  if (!hasClearCta) {
    recommendations.push({
      id: "rec_cta",
      title: "Introduce a clear above-the-fold CTA hierarchy",
      priority: "Medium",
      impact: "Guides visitors directly toward booking a call, demo, or table.",
      suggestedService: "Conversion Rate Optimisation",
      effort: "Quick Win",
    });
  }
  if (brokenLinks.length > 0) {
    recommendations.push({
      id: "rec_links",
      title: "Fix or redirect outdated URLs returning 404/500 errors",
      priority: "Low",
      impact: "Prevents visitor frustration and preserves crawl efficiency.",
      suggestedService: "Website Redesign",
      effort: "Quick Win",
    });
  }
  if (recommendations.length === 0) {
    recommendations.push({
      id: "rec_cro_polish",
      title: "Run landing-page conversion tests for top service pages",
      priority: "Low",
      impact: "Builds on strong fundamentals with structured lead-capture experiments.",
      suggestedService: prospect.targetService,
      effort: "Moderate",
    });
  }

  const overallHealth = Math.round(
    (httpsEnabled ? 15 : 0) +
      mobileFriendlyScore * 0.25 +
      performanceScore * 0.25 +
      seoScore * 0.2 +
      (hasContactForm ? 10 : 0) +
      (hasClearCta ? 5 : 0) -
      brokenLinks.length * 4
  );
  const clampedHealth = Math.max(18, Math.min(96, overallHealth));

  const failedCount = checks.filter((c) => c.status === "fail").length;
  const warnCount = checks.filter((c) => c.status === "warning").length;

  const summary =
    failedCount >= 2
      ? `Simulated audit found ${failedCount} critical issue(s) and ${warnCount} warning(s) on ${domain}, creating strong opportunity for ${prospect.targetService}.`
      : failedCount === 1 || warnCount >= 2
      ? `Simulated audit shows a workable baseline (${clampedHealth}/100 health) with ${failedCount} failed check(s) and ${warnCount} warning(s) worth improving.`
      : `Simulated audit shows healthy core fundamentals (${clampedHealth}/100) with focused optimisation opportunities.`;

  return {
    id: generateId("aud"),
    prospectId: prospect.id,
    auditedAt: new Date().toISOString(),
    isSimulated: true,
    overallHealth: clampedHealth,
    httpsEnabled,
    mobileFriendlyScore,
    performanceScore,
    loadTimeSeconds,
    seoScore,
    hasContactForm,
    hasClearCta,
    metaDescriptionPresent,
    h1Count,
    checks,
    brokenLinks,
    recommendations,
    summary,
  };
}
