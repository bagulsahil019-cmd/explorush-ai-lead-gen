import type {
  DataConfidenceScore,
  DiscoveredBusiness,
  EnrichmentEmailStatus,
} from "@/types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

export function calculateDataConfidence(input: {
  businessName?: string;
  phone?: string;
  website?: string;
  email?: string;
  address?: string;
  city?: string;
  locality?: string;
  sourceId?: string;
  emailStatus?: EnrichmentEmailStatus;
}): DataConfidenceScore {
  const reasons: string[] = [];
  const businessIdentity = input.businessName?.trim() ? 20 : 0;
  const phoneDigits = (input.phone || "").replace(/\D/g, "");
  const phoneValidity = phoneDigits.length >= 7 && phoneDigits.length <= 15 ? 15 : input.phone ? 4 : 0;
  const websiteValidity = input.website && /^https?:\/\/[^\s]+$/i.test(input.website) ? 20 : input.website ? 5 : 0;
  const emailStatus = input.emailStatus || (input.email ? (EMAIL_RE.test(input.email) ? "syntax_valid" : "invalid") : "not_found");
  const businessEmailValidity = emailStatus === "independently_verified" ? 25 : emailStatus === "syntax_valid" || emailStatus === "discovered" ? 18 : emailStatus === "verification_inconclusive" ? 12 : emailStatus === "invalid" ? 3 : 0;
  const addressAccuracy = input.address || input.city || input.locality ? 10 : 0;
  const sourceConsistency = input.sourceId ? 10 : 0;

  if (!businessIdentity) reasons.push("Business name is missing.");
  if (!phoneValidity) reasons.push("No phone number was provided.");
  else if (phoneValidity < 15) reasons.push("Phone number has an unusual length.");
  if (!websiteValidity) reasons.push("No website was provided.");
  else if (websiteValidity < 20) reasons.push("Website URL syntax needs review.");
  if (!businessEmailValidity) reasons.push("No public business email was found.");
  else if (emailStatus !== "independently_verified") reasons.push("Email syntax/source is recorded; deliverability was not claimed.");
  if (!addressAccuracy) reasons.push("Address or locality is incomplete.");
  if (!sourceConsistency) reasons.push("Source consistency could not be established.");

  return {
    total: Math.max(0, Math.min(100, businessIdentity + phoneValidity + websiteValidity + businessEmailValidity + addressAccuracy + sourceConsistency)),
    components: { businessIdentity, phoneValidity, websiteValidity, businessEmailValidity, addressAccuracy, sourceConsistency },
    reasons,
    emailStatus,
    calculatedAt: new Date().toISOString(),
  };
}

export function calculateDiscoveryOpportunity(business: Pick<DiscoveredBusiness, "businessCategory" | "website" | "email" | "phone" | "confidence">): number {
  let score = 35;
  if (business.businessCategory) score += 15;
  if (business.website) score += 15;
  if (business.email) score += 20;
  if (business.phone) score += 10;
  if (business.confidence.total < 45) score -= 15;
  return Math.max(0, Math.min(100, score));
}
