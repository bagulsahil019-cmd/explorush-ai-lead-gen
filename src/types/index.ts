export type Industry =
  | "Local Restaurant"
  | "Coaching Institute"
  | "Real Estate Agency"
  | "Dental Clinic"
  | "Small IT Company";

export type TargetService =
  | "Website Redesign"
  | "Local SEO & Google Ranking"
  | "Conversion Rate Optimisation"
  | "Performance & Mobile Upgrade"
  | "Lead Funnel & Booking System";

export type LeadStatus =
  | "New"
  | "Audited"
  | "Qualified"
  | "Draft Generated"
  | "Approved"
  | "Email Sent (Demo)"
  | "Email Sent (Real)"
  | "Replied"
  | "Converted"
  | "Rejected";

export type ScoreTier = "Priority" | "Review" | "Deprioritise";

export type AuditCheckStatus = "pass" | "warning" | "fail";

export interface AuditCheck {
  id: string;
  label: string;
  category:
    | "Security"
    | "Mobile"
    | "Performance"
    | "SEO"
    | "Lead Capture"
    | "Conversion"
    | "Reliability";
  status: AuditCheckStatus;
  value: string;
  detail: string;
}

export interface BrokenLinkExample {
  url: string;
  statusCode: number;
  foundOn: string;
}

export interface AuditRecommendation {
  id: string;
  title: string;
  priority: "High" | "Medium" | "Low";
  impact: string;
  suggestedService: TargetService;
  effort: "Quick Win" | "Moderate" | "Project";
}

export interface WebsiteAudit {
  id: string;
  prospectId: string;
  auditedAt: string;
  isSimulated: true;
  overallHealth: number; // 0-100
  httpsEnabled: boolean;
  mobileFriendlyScore: number; // 0-100
  performanceScore: number; // 0-100
  loadTimeSeconds: number;
  seoScore: number; // 0-100
  hasContactForm: boolean;
  hasClearCta: boolean;
  metaDescriptionPresent: boolean;
  h1Count: number;
  checks: AuditCheck[];
  brokenLinks: BrokenLinkExample[];
  recommendations: AuditRecommendation[];
  summary: string;
}

export interface ScoreCategory {
  key:
    | "serviceFit"
    | "observedOpportunity"
    | "businessRelevance"
    | "contactability"
    | "timing"
    | "dataConfidence";
  label: string;
  score: number;
  maxScore: number;
  reasons: string[];
}

export interface LeadScore {
  total: number; // 0-100
  tier: ScoreTier;
  categories: ScoreCategory[];
  summary: string;
  calculatedAt: string;
}

export interface ProspectNote {
  id: string;
  text: string;
  createdAt: string;
  author: string;
}

export interface Prospect {
  id: string;
  businessName: string;
  industry: Industry;
  businessCategory?: string;
  location: string;
  country?: string;
  state?: string;
  city: string;
  locality?: string;
  area?: string;
  website: string;
  websiteDomain?: string;
  websiteDomainType?: "business" | "email_provider" | "missing" | "invalid";
  contactName: string;
  contactRole: string;
  contactEmail: string;
  emailDomain?: string;
  emailDomainType?: "business" | "email_provider" | "missing" | "invalid";
  isDemoEmail: boolean;
  phone: string;
  companySize: string;
  description: string;
  targetService: TargetService;
  status: LeadStatus;
  campaignId?: string;
  confidenceScore?: number;
  sourceDatasetId?: string;
  sourceDatasetName?: string;
  isUploadedLead?: boolean;
  addedAt: string;
  lastUpdatedAt: string;
  signals: string[]; // grounded factual signals (demo) for scoring & AI email
  audit?: WebsiteAudit;
  score: LeadScore;
  notes: ProspectNote[];
  hasDirectEmail: boolean;
  hasPhone: boolean;
  hasLinkedIn: boolean;
  timingSignal: "high" | "medium" | "low";
  dataCompleteness: number; // 0-100
  source?: "manual" | "csv" | "osm";
  sourceMetadata?: DiscoverySourceMetadata;
  dataConfidence?: DataConfidenceScore;
  salesOpportunityScore?: number;
}

export type EnrichmentEmailStatus =
  | "not_found"
  | "discovered"
  | "syntax_valid"
  | "verification_inconclusive"
  | "independently_verified"
  | "invalid";

export interface DataConfidenceScore {
  total: number;
  components: {
    businessIdentity: number;
    phoneValidity: number;
    websiteValidity: number;
    businessEmailValidity: number;
    addressAccuracy: number;
    sourceConsistency: number;
  };
  reasons: string[];
  emailStatus: EnrichmentEmailStatus;
  calculatedAt: string;
}

export interface DiscoverySourceMetadata {
  osmId: string;
  osmElementType: "node" | "way" | "relation";
  sourceUrl: string;
  originalTags: Record<string, string>;
  coordinates: { lat: number; lon: number };
  enrichment?: {
    sourceUrls: string[];
    socialLinks: string[];
    extractedEmail?: string;
    extractedPhone?: string;
    emailStatus: EnrichmentEmailStatus;
  };
}

export interface DiscoveryRegion {
  displayName: string;
  lat: number;
  lon: number;
  south: number;
  west: number;
  north: number;
  east: number;
  radiusKm?: number;
  boundaryGeoJson?: unknown;
}

export interface DiscoveredBusiness {
  id: string;
  businessName: string;
  businessCategory: string;
  industry: Industry;
  location: string;
  country?: string;
  state?: string;
  city: string;
  locality?: string;
  postalCode?: string;
  address?: string;
  website: string;
  phone: string;
  email: string;
  openingHours?: string;
  cuisine?: string;
  latitude: number;
  longitude: number;
  confidence: DataConfidenceScore;
  salesOpportunityScore: number;
  sourceMetadata: DiscoverySourceMetadata;
  discoveredAt: string;
}

export interface DiscoveryJob {
  id: string;
  status: "running" | "completed" | "partial" | "cancelled" | "failed";
  region: DiscoveryRegion;
  categories: string[];
  total: number;
  completed: number;
  error?: string;
  startedAt: string;
  completedAt?: string;
}

export type EmailDraftStatus =
  | "Pending Approval"
  | "Draft"
  | "Approved"
  | "Rejected"
  | "Scheduled"
  | "Failed"
  | "Sent (Demo)"
  | "Sent (Real)";

export type EmailTone = "Consultative" | "Direct & Concise" | "Warm & Friendly";

export type MasterEmailTone =
  | "Professional"
  | "Friendly"
  | "Conversational"
  | "Premium Business"
  | "Direct and Concise";

export type CampaignEmailStage =
  | "Not Generated"
  | "Generated"
  | "Draft"
  | "Approved"
  | "Sent"
  | "Replied";

export interface EmailDraft {
  id: string;
  prospectId: string;
  campaignId?: string;
  prospectName: string;
  senderEmail?: string;
  recipientEmail: string;
  subject: string;
  body: string;
  identifiedOpportunity: string;
  suggestedService: TargetService;
  callToAction: string;
  tone: EmailTone;
  masterTone?: MasterEmailTone;
  subjectSuggestions?: string[];
  generatedFromMasterPrompt?: boolean;
  isSavedDraft?: boolean;
  status: EmailDraftStatus;
  source: "ollama" | "fallback";
  model?: string;
  warning?: string;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
  scheduledFor?: string;
  sentAt?: string;
  failedAt?: string;
  failureReason?: string;
  messageId?: string;
  version: number;
}

export type CampaignStatus = "Active" | "Paused" | "Completed";

export interface Campaign {
  id: string;
  name: string;
  leadId?: string;
  leadName?: string;
  businessCategory?: string;
  contactEmail?: string;
  website?: string;
  websiteDomain?: string;
  emailDomain?: string;
  industry: Industry | "All Industries";
  location: string;
  country?: string;
  state?: string;
  city?: string;
  locality?: string;
  area?: string;
  targetService: TargetService;
  dailyLeadLimit: number;
  leadsDiscovered: number;
  leadsGoal: number;
  emailsSentDemo: number;
  emailsSentReal?: number;
  repliesDemo: number;
  conversionsDemo: number;
  status: CampaignStatus;
  createdAt: string;
}

export type ActivityType =
  | "lead_added"
  | "audit_completed"
  | "score_updated"
  | "email_generated"
  | "email_approved"
  | "email_rejected"
  | "email_sent"
  | "status_changed"
  | "note_added"
  | "campaign_created"
  | "demo_reset";

export interface ActivityItem {
  id: string;
  type: ActivityType;
  title: string;
  description: string;
  timestamp: string;
  prospectId?: string;
  campaignId?: string;
}

export interface DemoSettings {
  senderName: string;
  senderRole: string;
  senderCompany: string;
  senderEmail: string;
  defaultDailyLimit: number;
  defaultTone: EmailTone;
  showDemoBanner: boolean;
}

export interface DemoState {
  version: number;
  prospects: Prospect[];
  drafts: EmailDraft[];
  campaigns: Campaign[];
  activities: ActivityItem[];
  settings: DemoSettings;
  discoveredBusinesses: DiscoveredBusiness[];
  discoveryJobs: DiscoveryJob[];
  lastSavedAt: string;
}
