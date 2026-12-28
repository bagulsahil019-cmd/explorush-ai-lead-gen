"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  ActivityItem,
  ActivityType,
  Campaign,
  CampaignStatus,
  DemoSettings,
  DemoState,
  EmailDraft,
  EmailDraftStatus,
  EmailTone,
  Industry,
  LeadStatus,
  MasterEmailTone,
  Prospect,
  TargetService,
  WebsiteAudit,
  DiscoveredBusiness,
  DataConfidenceScore,
  DiscoverySourceMetadata,
} from "@/types";
import {
  createInitialDemoState,
  EXTRA_DISCOVERABLE_PROSPECTS,
} from "@/lib/demo-data";
import { loadDemoState, saveDemoState, clearDemoState, DEMO_SCHEMA_VERSION } from "@/lib/storage";
import { calculateLeadScore, rescoreProspect } from "@/lib/scoring";
import { runSimulatedAudit } from "@/lib/auditor";
import { generateId } from "@/lib/utils";
import {
  buildLocationSummary,
  resolveDomainInfo,
  resolveLocationParts,
} from "@/lib/segregation";

function enrichProspectSegregation(p: Prospect): Prospect {
  const loc = resolveLocationParts({
    location: p.location,
    country: p.country,
    state: p.state,
    city: p.city,
    locality: p.locality,
    area: p.area,
  });
  const dom = resolveDomainInfo(p.website || "", p.contactEmail || "");
  return {
    ...p,
    country: loc.country || undefined,
    state: loc.state || undefined,
    city: loc.city || p.city || "",
    locality: loc.locality || undefined,
    area: loc.area || undefined,
    websiteDomain: dom.websiteDomain || undefined,
    websiteDomainType: dom.websiteClassification,
    emailDomain: dom.emailDomain || undefined,
    emailDomainType: dom.emailClassification,
  };
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: "success" | "info" | "warning" | "error";
}

export interface AiStatus {
  ollamaConfigured: boolean;
  ollamaReachable: boolean;
  ollamaError?: string | null;
  model: string;
  mode: "live-ollama" | "mock-fallback";
  smtpConfigured: boolean;
  smtpMissing: string[];
  smtpIssues: string[];
  smtpHost: string | null;
  smtpPort: string | null;
  smtpUserMasked: string | null;
  smtpFromMasked: string | null;
  checked: boolean;
}

interface AppContextValue {
  hydrated: boolean;
  state: DemoState;
  toasts: ToastMessage[];
  aiStatus: AiStatus;
  selectedProspectId: string | null;
  setSelectedProspectId: (id: string | null) => void;
  pushToast: (
    title: string,
    description?: string,
    variant?: ToastMessage["variant"]
  ) => void;
  dismissToast: (id: string) => void;
  updateProspectStatus: (id: string, status: LeadStatus) => void;
  addProspectNote: (id: string, text: string) => void;
  runAuditForProspect: (id: string) => Promise<WebsiteAudit | null>;
  addProspect: (input: {
    businessName: string;
    industry: Industry;
    businessCategory?: string;
    location: string;
    country?: string;
    state?: string;
    city?: string;
    locality?: string;
    area?: string;
    website: string;
    contactName: string;
    contactRole: string;
    contactEmail: string;
    phone: string;
    companySize: string;
    description: string;
    targetService: TargetService;
    campaignId?: string;
    confidenceScore?: number;
    sourceDatasetId?: string;
    sourceDatasetName?: string;
    source?: "manual" | "csv" | "osm";
    sourceMetadata?: DiscoverySourceMetadata;
    dataConfidence?: DataConfidenceScore;
    salesOpportunityScore?: number;
    isUploadedLead?: boolean;
  }) => Prospect;
  addProspectsBatch: (
    inputs: Array<{
      businessName: string;
      industry: Industry;
      businessCategory?: string;
      location: string;
      country?: string;
      state?: string;
      city?: string;
      locality?: string;
      area?: string;
      website: string;
      contactName: string;
      contactRole: string;
      contactEmail: string;
      phone: string;
      companySize: string;
      description: string;
      targetService: TargetService;
      campaignId?: string;
      confidenceScore?: number;
      sourceDatasetId?: string;
      sourceDatasetName?: string;
      source?: "manual" | "csv" | "osm";
      sourceMetadata?: DiscoverySourceMetadata;
      dataConfidence?: DataConfidenceScore;
      salesOpportunityScore?: number;
    }>
  ) => { created: number; skipped: number; failed: number };
  discoverMoreDemoLeads: () => number;
  remainingDiscoverableCount: number;
  saveEmailDraft: (input: {
    prospectId: string;
    campaignId?: string;
    senderEmail?: string;
    recipientEmail?: string;
    subject: string;
    body: string;
    identifiedOpportunity: string;
    suggestedService: TargetService;
    callToAction: string;
    tone: EmailTone;
    status?: EmailDraftStatus;
    source: "ollama" | "fallback";
    model?: string;
    warning?: string;
  }) => EmailDraft;
  upsertCampaignEmailDraft: (input: {
    campaignId: string;
    prospectId: string;
    subject: string;
    body: string;
    suggestedService: TargetService;
    masterTone: MasterEmailTone;
    subjectSuggestions?: string[];
    source: "ollama" | "fallback";
    model?: string;
    warning?: string;
    isSavedDraft: boolean;
    silent?: boolean;
  }) => EmailDraft;
  updateEmailDraft: (
    draftId: string,
    updates: Partial<
      Pick<
        EmailDraft,
        | "senderEmail"
        | "recipientEmail"
        | "subject"
        | "body"
        | "identifiedOpportunity"
        | "suggestedService"
        | "callToAction"
        | "tone"
        | "source"
        | "model"
        | "warning"
      >
    >,
    incrementVersion?: boolean
  ) => void;
  approveDraft: (draftId: string) => void;
  rejectDraft: (draftId: string) => void;
  scheduleDraft: (draftId: string, scheduledForIso: string) => void;
  simulateSendDraft: (draftId: string) => void;
  sendRealEmailDraft: (draftId: string) => Promise<{
    ok: boolean;
    error?: string;
    messageId?: string;
    response?: string;
    to?: string;
  }>;
  deleteDraft: (draftId: string) => void;
  createCampaign: (input: {
    name: string;
    industry: Industry | "All Industries";
    location: string;
    targetService: TargetService;
    dailyLeadLimit: number;
    leadsGoal?: number;
  }) => Campaign;
  createCampaignForLead: (leadId: string) => Campaign | null;
  updateCampaignStatus: (id: string, status: CampaignStatus) => void;
  deleteCampaign: (id: string) => void;
  updateSettings: (updates: Partial<DemoSettings>) => void;
  loadFreshDemoData: () => void;
  clearAllData: () => void;
  exportDemoSnapshot: () => string;
  saveDiscoveredBusinesses: (businesses: DiscoveredBusiness[]) => void;
  clearDiscoveredBusinesses: () => void;
  createQualifiedLeadsFromDiscovery: (businessIds: string[], threshold: number) => { created: number; skipped: number; failed: number };
}

const AppContext = createContext<AppContextValue | null>(null);

function makeActivity(
  type: ActivityType,
  title: string,
  description: string,
  extra?: { prospectId?: string; campaignId?: string }
): ActivityItem {
  return {
    id: generateId("act"),
    type,
    title,
    description,
    timestamp: new Date().toISOString(),
    ...extra,
  };
}

const EMPTY_DEMO_STATE: DemoState = {
  version: DEMO_SCHEMA_VERSION,
  prospects: [],
  drafts: [],
  campaigns: [],
  activities: [],
  settings: {
    senderName: "Aarav Sharma",
    senderRole: "Growth Strategist",
    senderCompany: "Explorush",
    senderEmail: "aarav@explorush.demo",
    defaultDailyLimit: 20,
    defaultTone: "Consultative",
    showDemoBanner: true,
  },
  discoveredBusinesses: [],
  discoveryJobs: [],
  lastSavedAt: "2026-01-01T00:00:00.000Z",
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DemoState>(EMPTY_DEMO_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [selectedProspectId, setSelectedProspectId] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<AiStatus>({
    ollamaConfigured: false,
    ollamaReachable: false,
    model: "template-fallback",
    mode: "mock-fallback",
    smtpConfigured: false,
    smtpMissing: [],
    smtpIssues: [],
    smtpHost: null,
    smtpPort: null,
    smtpUserMasked: null,
    smtpFromMasked: null,
    checked: false,
  });

  useEffect(() => {
    const base = loadDemoState() ?? createInitialDemoState();
    setState({
      ...base,
      prospects: base.prospects.map(enrichProspectSegregation),
      discoveredBusinesses: base.discoveredBusinesses ?? [],
      discoveryJobs: base.discoveryJobs ?? [],
    });
    setHydrated(true);

    fetch("/api/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setAiStatus({
            ollamaConfigured: Boolean(data.ollamaConfigured),
            ollamaReachable: Boolean(data.ollamaReachable),
            ollamaError: data.ollamaError ?? null,
            model: data.model || "template-fallback",
            mode: data.mode || "mock-fallback",
            smtpConfigured: Boolean(data.smtpConfigured),
            smtpMissing: Array.isArray(data.smtpMissing) ? data.smtpMissing : [],
            smtpIssues: Array.isArray(data.smtpIssues) ? data.smtpIssues : [],
            smtpHost: data.smtpHost ?? null,
            smtpPort: data.smtpPort ?? null,
            smtpUserMasked: data.smtpUserMasked ?? null,
            smtpFromMasked: data.smtpFromMasked ?? null,
            checked: true,
          });
        }
      })
      .catch(() => {
        setAiStatus((prev) => ({ ...prev, checked: true }));
      });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveDemoState(state);
  }, [state, hydrated]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (
      title: string,
      description?: string,
      variant: ToastMessage["variant"] = "success"
    ) => {
      const id = generateId("toast");
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const commit = useCallback((updater: (prev: DemoState) => DemoState) => {
    setState((prev) => {
      const next = updater(prev);
      return { ...next, lastSavedAt: new Date().toISOString() };
    });
  }, []);

  const updateProspectStatus = useCallback(
    (id: string, status: LeadStatus) => {
      let targetName = "";
      commit((prev) => {
        const prospects = prev.prospects.map((p) => {
          if (p.id !== id) return p;
          targetName = p.businessName;
          return { ...p, status, lastUpdatedAt: new Date().toISOString() };
        });
        const activity = targetName
          ? makeActivity(
              "status_changed",
              "Lead status updated",
              `${targetName} moved to "${status}".`,
              { prospectId: id }
            )
          : null;
        return {
          ...prev,
          prospects,
          activities: activity
            ? [activity, ...prev.activities].slice(0, 40)
            : prev.activities,
        };
      });
      if (targetName) {
        pushToast("Status updated", `${targetName} is now ${status}.`, "info");
      }
    },
    [commit, pushToast]
  );

  const addProspectNote = useCallback(
    (id: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      commit((prev) => {
        let targetName = "";
        const prospects = prev.prospects.map((p) => {
          if (p.id !== id) return p;
          targetName = p.businessName;
          return {
            ...p,
            notes: [
              {
                id: generateId("note"),
                text: clean,
                createdAt: new Date().toISOString(),
                author: prev.settings.senderName || "Demo User",
              },
              ...p.notes,
            ],
            lastUpdatedAt: new Date().toISOString(),
          };
        });
        return {
          ...prev,
          prospects,
          activities: targetName
            ? [
                makeActivity(
                  "note_added",
                  "Note added",
                  `Added a note on ${targetName}.`,
                  { prospectId: id }
                ),
                ...prev.activities,
              ].slice(0, 40)
            : prev.activities,
        };
      });
      pushToast("Note saved", "Your note has been persisted locally.");
    },
    [commit, pushToast]
  );

  const runAuditForProspect = useCallback(
    async (id: string): Promise<WebsiteAudit | null> => {
      const prospect = state.prospects.find((p) => p.id === id);
      if (!prospect) return null;

      let audit: WebsiteAudit;
      try {
        const res = await fetch("/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: prospect.id,
            businessName: prospect.businessName,
            industry: prospect.industry,
            website: prospect.website,
            targetService: prospect.targetService,
          }),
        });
        if (!res.ok) throw new Error("Audit API error");
        const data = (await res.json()) as { audit: WebsiteAudit };
        audit = data.audit;
      } catch {
        audit = runSimulatedAudit({
          id: prospect.id,
          businessName: prospect.businessName,
          industry: prospect.industry,
          website: prospect.website,
          targetService: prospect.targetService,
        });
      }

      commit((prev) => {
        const prospects = prev.prospects.map((p) => {
          if (p.id !== id) return p;
          const rescored = rescoreProspect(p, audit);
          const nextStatus: LeadStatus =
            p.status === "New"
              ? rescored.score.total >= 75
                ? "Qualified"
                : "Audited"
              : p.status;
          return {
            ...rescored,
            status: nextStatus,
          };
        });
        const fails = audit.checks.filter((c) => c.status === "fail").length;
        return {
          ...prev,
          prospects,
          activities: [
            makeActivity(
              "audit_completed",
              "Simulated audit completed",
              `Audited ${prospect.businessName} — Health ${audit.overallHealth}/100, ${fails} failed check(s). Lead score recalculated.`,
              { prospectId: id }
            ),
            ...prev.activities,
          ].slice(0, 40),
        };
      });

      pushToast(
        "Simulated audit complete",
        `${prospect.businessName} scored ${audit.overallHealth}/100 site health. Lead score updated.`
      );
      return audit;
    },
    [state.prospects, commit, pushToast]
  );

  const addProspect = useCallback(
    (input: {
      businessName: string;
      industry: Industry;
      businessCategory?: string;
      location: string;
      country?: string;
      state?: string;
      city?: string;
      locality?: string;
      area?: string;
      website: string;
      contactName: string;
      contactRole: string;
      contactEmail: string;
      phone: string;
      companySize: string;
      description: string;
      targetService: TargetService;
      campaignId?: string;
      confidenceScore?: number;
      sourceDatasetId?: string;
      sourceDatasetName?: string;
      isUploadedLead?: boolean;
    }): Prospect => {
      const id = generateId("p");
      const locParts = resolveLocationParts({
        location: input.location,
        country: input.country,
        state: input.state,
        city: input.city,
        locality: input.locality,
        area: input.area,
      });
      const city = locParts.city || input.location.split(",")[0].trim() || input.location;
      const combinedLocation =
        input.location.trim() || buildLocationSummary(locParts);
      const signals = ["Added manually via Find Leads demo workspace"];
      const hasDirectEmail = Boolean(input.contactEmail.trim());
      const hasPhone = Boolean(input.phone.trim());
      const rawWebsite = input.website.trim();
      const websiteNorm = !rawWebsite
        ? ""
        : rawWebsite.startsWith("http")
        ? rawWebsite
        : `https://${rawWebsite}`;
      const dom = resolveDomainInfo(websiteNorm, input.contactEmail.trim());

      const score = calculateLeadScore({
        industry: input.industry,
        targetService: input.targetService,
        companySize: input.companySize || "Not specified",
        signals,
        hasDirectEmail,
        hasPhone,
        hasLinkedIn: false,
        timingSignal: "medium",
        dataCompleteness:
          20 +
          (rawWebsite ? 25 : 0) +
          (hasDirectEmail ? 25 : 0) +
          (hasPhone ? 15 : 0) +
          (input.description.trim() ? 15 : 0),
        website: websiteNorm,
      });

      const newProspect: Prospect = {
        id,
        businessName: input.businessName.trim(),
        industry: input.industry,
        businessCategory: input.businessCategory?.trim() || undefined,
        location: combinedLocation,
        country: locParts.country || undefined,
        state: locParts.state || undefined,
        city,
        locality: locParts.locality || undefined,
        area: locParts.area || undefined,
        website: websiteNorm,
        websiteDomain: dom.websiteDomain || undefined,
        websiteDomainType: dom.websiteClassification,
        contactName: input.contactName.trim(),
        contactRole: input.contactRole.trim(),
        contactEmail: input.contactEmail.trim(),
        emailDomain: dom.emailDomain || undefined,
        emailDomainType: dom.emailClassification,
        isDemoEmail: !input.isUploadedLead,
        phone: input.phone.trim(),
        companySize: input.companySize.trim(),
        description: input.description.trim(),
        targetService: input.targetService,
        status: "New",
        campaignId: input.campaignId,
        confidenceScore: input.confidenceScore,
        sourceDatasetId: input.sourceDatasetId,
        sourceDatasetName: input.sourceDatasetName,
        isUploadedLead: input.isUploadedLead,
        source: input.isUploadedLead ? "csv" : "manual",
        addedAt: new Date().toISOString(),
        lastUpdatedAt: new Date().toISOString(),
        signals,
        score,
        notes: [],
        hasDirectEmail,
        hasPhone,
        hasLinkedIn: false,
        timingSignal: "medium",
        dataCompleteness:
          20 +
          (rawWebsite ? 25 : 0) +
          (hasDirectEmail ? 25 : 0) +
          (hasPhone ? 15 : 0) +
          (input.description.trim() ? 15 : 0),
      };

      commit((prev) => ({
        ...prev,
        prospects: [newProspect, ...prev.prospects],
        campaigns: input.campaignId
          ? prev.campaigns.map((c) =>
              c.id === input.campaignId
                ? { ...c, leadsDiscovered: c.leadsDiscovered + 1 }
                : c
            )
          : prev.campaigns,
        activities: [
          makeActivity(
            "lead_added",
            "Prospect added",
            `Added ${newProspect.businessName} (${newProspect.industry}) to pipeline.`,
            { prospectId: newProspect.id, campaignId: input.campaignId }
          ),
          ...prev.activities,
        ].slice(0, 40),
      }));

      pushToast("Prospect added", `${newProspect.businessName} saved to Prospects.`);
      return newProspect;
    },
    [commit, pushToast]
  );

  const addProspectsBatch = useCallback(
    (
      inputs: Array<{
        businessName: string;
        industry: Industry;
        businessCategory?: string;
        location: string;
        country?: string;
        state?: string;
        city?: string;
        locality?: string;
        area?: string;
        website: string;
        contactName: string;
        contactRole: string;
        contactEmail: string;
        phone: string;
        companySize: string;
        description: string;
        targetService: TargetService;
        campaignId?: string;
        confidenceScore?: number;
        sourceDatasetId?: string;
        sourceDatasetName?: string;
        source?: "manual" | "csv" | "osm";
        sourceMetadata?: DiscoverySourceMetadata;
        dataConfidence?: DataConfidenceScore;
        salesOpportunityScore?: number;
      }>
    ): { created: number; skipped: number; failed: number } => {
      const existingNames = new Set(
        state.prospects.map((p) => p.businessName.toLowerCase().trim())
      );
      const existingEmails = new Set(
        state.prospects
          .map((p) => p.contactEmail.toLowerCase().trim())
          .filter(Boolean)
      );

      const newProspects: Prospect[] = [];
      let skipped = 0;
      let failed = 0;
      const now = new Date().toISOString();

      // Prioritise strictly by highest confidence score first
      const ordered = [...inputs].sort(
        (a, b) => (b.confidenceScore ?? 0) - (a.confidenceScore ?? 0)
      );

      for (const input of ordered) {
        try {
          const name = input.businessName.trim();
          const email = input.contactEmail.trim();
          if (!name) {
            failed++;
            continue;
          }
          const nameKey = name.toLowerCase();
          const emailKey = email.toLowerCase();
          if (
            existingNames.has(nameKey) ||
            (emailKey && existingEmails.has(emailKey))
          ) {
            skipped++;
            continue;
          }
          existingNames.add(nameKey);
          if (emailKey) existingEmails.add(emailKey);

          const rawWebsite = input.website.trim();
          const websiteNorm = !rawWebsite
            ? ""
            : /^https?:\/\//i.test(rawWebsite)
            ? rawWebsite
            : `https://${rawWebsite}`;
          const locParts = resolveLocationParts({
            location: input.location,
            country: input.country,
            state: input.state,
            city: input.city,
            locality: input.locality,
            area: input.area,
          });
          const city =
            locParts.city ||
            input.location.split(",")[0].trim() ||
            input.location.trim();
          const combinedLocation =
            input.location.trim() || buildLocationSummary(locParts);
          const dom = resolveDomainInfo(websiteNorm, email);
          const hasDirectEmail = Boolean(email);
          const hasPhone = Boolean(input.phone.trim());
          const dataCompleteness =
            20 +
            (rawWebsite ? 25 : 0) +
            (hasDirectEmail ? 25 : 0) +
            (hasPhone ? 15 : 0) +
            (input.description.trim() ? 15 : 0);
          const signals = input.source === "osm"
            ? ["Discovered from OpenStreetMap via Overpass"]
            : input.sourceDatasetName
            ? [`Imported from uploaded dataset: ${input.sourceDatasetName}`]
            : ["Imported from uploaded CSV/Excel file"];

          const score = calculateLeadScore({
            industry: input.industry,
            targetService: input.targetService,
            companySize: input.companySize || "Not specified",
            signals,
            hasDirectEmail,
            hasPhone,
            hasLinkedIn: false,
            timingSignal:
              (input.confidenceScore ?? 0) >= 75
                ? "high"
                : (input.confidenceScore ?? 0) >= 45
                ? "medium"
                : "low",
            dataCompleteness,
            website: websiteNorm,
          });

          newProspects.push({
            id: generateId("p"),
            businessName: name,
            industry: input.industry,
            businessCategory: input.businessCategory?.trim() || undefined,
            location: combinedLocation,
            country: locParts.country || undefined,
            state: locParts.state || undefined,
            city,
            locality: locParts.locality || undefined,
            area: locParts.area || undefined,
            website: websiteNorm,
            websiteDomain: dom.websiteDomain || undefined,
            websiteDomainType: dom.websiteClassification,
            contactName: input.contactName.trim(),
            contactRole: input.contactRole.trim(),
            contactEmail: email,
            emailDomain: dom.emailDomain || undefined,
            emailDomainType: dom.emailClassification,
            isDemoEmail: false,
            phone: input.phone.trim(),
            companySize: input.companySize.trim(),
            description: input.description.trim(),
            targetService: input.targetService,
            status: "New",
            campaignId: input.campaignId,
            confidenceScore: input.confidenceScore,
            sourceDatasetId: input.sourceDatasetId,
            sourceDatasetName: input.sourceDatasetName,
            isUploadedLead: (input.source ?? "csv") === "csv",
            source: input.source ?? "csv",
            sourceMetadata: input.sourceMetadata,
            dataConfidence: input.dataConfidence,
            salesOpportunityScore: input.salesOpportunityScore,
            addedAt: now,
            lastUpdatedAt: now,
            signals,
            score,
            notes: [],
            hasDirectEmail,
            hasPhone,
            hasLinkedIn: false,
            timingSignal:
              (input.confidenceScore ?? 0) >= 75
                ? "high"
                : (input.confidenceScore ?? 0) >= 45
                ? "medium"
                : "low",
            dataCompleteness,
          });
        } catch {
          failed++;
        }
      }

      if (newProspects.length > 0) {
        const sourceName =
          newProspects[0]?.sourceDatasetName ?? "uploaded dataset";
        commit((prev) => ({
          ...prev,
          prospects: [...newProspects, ...prev.prospects],
          activities: [
            makeActivity(
              "lead_added",
              `Created ${newProspects.length} prioritised lead(s)`,
              `Created from "${sourceName}" (sorted by confidence score). Skipped ${skipped} duplicate(s)${failed > 0 ? `, failed ${failed}` : ""}.`
            ),
            ...prev.activities,
          ].slice(0, 40),
        }));
      }

      pushToast(
        `Created ${newProspects.length} lead(s)`,
        `Skipped ${skipped} duplicate(s), failed ${failed}. Available in Prospects CRM.`,
        failed > 0 ? "warning" : newProspects.length > 0 ? "success" : "info"
      );

      return { created: newProspects.length, skipped, failed };
    },
    [state.prospects, commit, pushToast]
  );

  const remainingDiscoverableCount = useMemo(() => {
    const existingIds = new Set(state.prospects.map((p) => p.id));
    return EXTRA_DISCOVERABLE_PROSPECTS.filter((p) => !existingIds.has(p.id)).length;
  }, [state.prospects]);

  const discoverMoreDemoLeads = useCallback((): number => {
    const existingIds = new Set(state.prospects.map((p) => p.id));
    const toAdd = EXTRA_DISCOVERABLE_PROSPECTS.filter(
      (p) => !existingIds.has(p.id)
    ).slice(0, 3);

    if (toAdd.length === 0) {
      pushToast(
        "All demo leads loaded",
        "Every sample business in the demo catalog is already in your workspace.",
        "info"
      );
      return 0;
    }

    const hydratedLeads: Prospect[] = toAdd.map((raw) => {
      const score = calculateLeadScore({
        industry: raw.industry,
        targetService: raw.targetService,
        companySize: raw.companySize,
        signals: raw.signals,
        hasDirectEmail: raw.hasDirectEmail,
        hasPhone: raw.hasPhone,
        hasLinkedIn: raw.hasLinkedIn,
        timingSignal: raw.timingSignal,
        dataCompleteness: raw.dataCompleteness,
        website: raw.website,
      });
      return enrichProspectSegregation({
        ...raw,
        isDemoEmail: true,
        status: "New",
        addedAt: new Date().toISOString(),
        lastUpdatedAt: new Date().toISOString(),
        score,
        notes: [],
      });
    });

    commit((prev) => ({
      ...prev,
      prospects: [...hydratedLeads, ...prev.prospects],
      activities: [
        makeActivity(
          "lead_added",
          `Discovered ${hydratedLeads.length} demo leads`,
          `Added ${hydratedLeads.map((l) => l.businessName).join(", ")} from simulated discovery.`
        ),
        ...prev.activities,
      ].slice(0, 40),
    }));

    pushToast(
      `Found ${hydratedLeads.length} new demo leads`,
      "Added to Find Leads and Prospects. Run audits to score observed gaps."
    );
    return hydratedLeads.length;
  }, [state.prospects, commit, pushToast]);

  const saveEmailDraft = useCallback(
    (input: {
      prospectId: string;
      campaignId?: string;
      senderEmail?: string;
      recipientEmail?: string;
      subject: string;
      body: string;
      identifiedOpportunity: string;
      suggestedService: TargetService;
      callToAction: string;
      tone: EmailTone;
      status?: EmailDraftStatus;
      source: "ollama" | "fallback";
      model?: string;
      warning?: string;
    }): EmailDraft => {
      const prospect = state.prospects.find((p) => p.id === input.prospectId);
      const now = new Date().toISOString();
      const targetStatus: EmailDraftStatus = input.status ?? "Pending Approval";
      const draft: EmailDraft = {
        id: generateId("drf"),
        prospectId: input.prospectId,
        campaignId: input.campaignId ?? prospect?.campaignId,
        prospectName: prospect?.businessName ?? "Unknown Prospect",
        senderEmail:
          input.senderEmail?.trim() || state.settings.senderEmail,
        recipientEmail:
          input.recipientEmail?.trim() || prospect?.contactEmail || "",
        subject: input.subject,
        body: input.body,
        identifiedOpportunity: input.identifiedOpportunity,
        suggestedService: input.suggestedService,
        callToAction: input.callToAction,
        tone: input.tone,
        status: targetStatus,
        source: input.source,
        model: input.model,
        warning: input.warning,
        createdAt: now,
        updatedAt: now,
        version: 1,
      };

      const nextState: DemoState = {
        ...state,
        drafts: [draft, ...state.drafts],
        prospects: state.prospects.map((p) =>
          p.id === input.prospectId &&
          ["New", "Audited", "Qualified"].includes(p.status)
            ? { ...p, status: "Draft Generated", lastUpdatedAt: now }
            : p
        ),
        activities: [
          makeActivity(
            "email_generated",
            `Email added to queue (${targetStatus})`,
            `${draft.prospectName} (${input.source === "ollama" ? "Ollama AI" : "Template Fallback"}). Never sent automatically.`,
            { prospectId: input.prospectId, campaignId: draft.campaignId }
          ),
          ...state.activities,
        ].slice(0, 40),
        lastSavedAt: now,
      };

      saveDemoState(nextState);
      setState(nextState);

      pushToast(
        "Added to Queue (Pending Approval)",
        `${draft.prospectName} queued for review. No email was sent automatically.`
      );
      return draft;
    },
    [state, pushToast]
  );

  const upsertCampaignEmailDraft = useCallback(
    (input: {
      campaignId: string;
      prospectId: string;
      subject: string;
      body: string;
      suggestedService: TargetService;
      masterTone: MasterEmailTone;
      subjectSuggestions?: string[];
      source: "ollama" | "fallback";
      model?: string;
      warning?: string;
      isSavedDraft: boolean;
      silent?: boolean;
    }): EmailDraft => {
      const prospect = state.prospects.find((p) => p.id === input.prospectId);
      const existing = state.drafts.find(
        (d) =>
          d.prospectId === input.prospectId &&
          (d.campaignId === input.campaignId || d.generatedFromMasterPrompt)
      );
      const now = new Date().toISOString();
      const mappedTone: EmailTone =
        input.masterTone === "Friendly" || input.masterTone === "Conversational"
          ? "Warm & Friendly"
          : input.masterTone === "Direct and Concise"
          ? "Direct & Concise"
          : "Consultative";

      const resultDraft: EmailDraft = existing
        ? {
            ...existing,
            campaignId: input.campaignId,
            subject: input.subject,
            body: input.body,
            suggestedService: input.suggestedService,
            tone: mappedTone,
            masterTone: input.masterTone,
            subjectSuggestions:
              input.subjectSuggestions ?? existing.subjectSuggestions,
            generatedFromMasterPrompt: true,
            isSavedDraft: input.isSavedDraft,
            source: input.source,
            model: input.model,
            warning: input.warning,
            status:
              existing.status === "Sent (Real)" || existing.status === "Sent (Demo)"
                ? existing.status
                : existing.status === "Rejected"
                ? "Draft"
                : existing.status,
            updatedAt: now,
            version: existing.version + 1,
          }
        : {
            id: generateId("drf"),
            prospectId: input.prospectId,
            campaignId: input.campaignId,
            prospectName: prospect?.businessName ?? "Unknown Prospect",
            senderEmail: state.settings.senderEmail,
            recipientEmail: prospect?.contactEmail || "",
            subject: input.subject,
            body: input.body,
            identifiedOpportunity: `Campaign outreach (${input.suggestedService}) generated via Master Prompt.`,
            suggestedService: input.suggestedService,
            callToAction: "Open to a quick, low-pressure conversation?",
            tone: mappedTone,
            masterTone: input.masterTone,
            subjectSuggestions: input.subjectSuggestions,
            generatedFromMasterPrompt: true,
            isSavedDraft: input.isSavedDraft,
            status: "Draft",
            source: input.source,
            model: input.model,
            warning: input.warning,
            createdAt: now,
            updatedAt: now,
            version: 1,
          };

      commit((prev) => {
        const idx = prev.drafts.findIndex((d) => d.id === resultDraft.id);
        const drafts =
          idx >= 0
            ? prev.drafts.map((d) => (d.id === resultDraft.id ? resultDraft : d))
            : [resultDraft, ...prev.drafts];
        return {
          ...prev,
          drafts,
          prospects: prev.prospects.map((p) =>
            p.id === input.prospectId &&
            ["New", "Audited", "Qualified"].includes(p.status)
              ? { ...p, status: "Draft Generated", lastUpdatedAt: now }
              : p
          ),
          activities: input.silent
            ? prev.activities
            : [
                makeActivity(
                  "email_generated",
                  input.isSavedDraft
                    ? "Master Prompt draft saved"
                    : "Master Prompt email generated",
                  `${resultDraft.prospectName} (${input.masterTone}, ${input.source === "ollama" ? "Ollama AI" : "Fallback"}).`,
                  { prospectId: input.prospectId, campaignId: input.campaignId }
                ),
                ...prev.activities,
              ].slice(0, 40),
        };
      });

      if (!input.silent) {
        pushToast(
          input.isSavedDraft ? "Draft saved" : "Email generated",
          `${resultDraft.prospectName} saved against campaign & Approval Queue.`
        );
      }

      return resultDraft;
    },
    [state.prospects, state.drafts, state.settings.senderEmail, commit, pushToast]
  );

  const updateEmailDraft = useCallback(
    (
      draftId: string,
      updates: Partial<
        Pick<
          EmailDraft,
          | "senderEmail"
          | "recipientEmail"
          | "subject"
          | "body"
          | "identifiedOpportunity"
          | "suggestedService"
          | "callToAction"
          | "tone"
          | "source"
          | "model"
          | "warning"
        >
      >,
      incrementVersion = false
    ) => {
      commit((prev) => ({
        ...prev,
        drafts: prev.drafts.map((d) =>
          d.id === draftId
            ? {
                ...d,
                ...updates,
                status: d.status === "Rejected" ? "Draft" : d.status,
                version: incrementVersion ? d.version + 1 : d.version,
                updatedAt: new Date().toISOString(),
              }
            : d
        ),
      }));
      pushToast("Draft updated", "Changes saved locally in the Approval Queue.");
    },
    [commit, pushToast]
  );

  const approveDraft = useCallback(
    (draftId: string) => {
      let targetProspect = "";
      let targetProspectId = "";
      commit((prev) => {
        const now = new Date().toISOString();
        const drafts = prev.drafts.map((d) => {
          if (d.id !== draftId) return d;
          targetProspect = d.prospectName;
          targetProspectId = d.prospectId;
          return {
            ...d,
            status: "Approved" as const,
            approvedAt: now,
            scheduledFor: undefined,
            failedAt: undefined,
            failureReason: undefined,
            updatedAt: now,
          };
        });
        const prospects = prev.prospects.map((p) =>
          p.id === targetProspectId
            ? { ...p, status: "Approved" as const, lastUpdatedAt: now }
            : p
        );
        return {
          ...prev,
          drafts,
          prospects,
          activities: targetProspect
            ? [
                makeActivity(
                  "email_approved",
                  "Email draft approved",
                  `Approved outreach draft for ${targetProspect}.`,
                  { prospectId: targetProspectId }
                ),
                ...prev.activities,
              ].slice(0, 40)
            : prev.activities,
        };
      });
      if (targetProspect) {
        pushToast(
          "Draft approved",
          `${targetProspect} is ready for simulated send.`
        );
      }
    },
    [commit, pushToast]
  );

  const rejectDraft = useCallback(
    (draftId: string) => {
      let targetProspect = "";
      let targetProspectId = "";
      commit((prev) => {
        const now = new Date().toISOString();
        const drafts = prev.drafts.map((d) => {
          if (d.id !== draftId) return d;
          targetProspect = d.prospectName;
          targetProspectId = d.prospectId;
          return { ...d, status: "Rejected" as const, updatedAt: now };
        });
        return {
          ...prev,
          drafts,
          activities: targetProspect
            ? [
                makeActivity(
                  "email_rejected",
                  "Email draft rejected",
                  `Rejected outreach draft for ${targetProspect}. Edit or regenerate to retry.`,
                  { prospectId: targetProspectId }
                ),
                ...prev.activities,
              ].slice(0, 40)
            : prev.activities,
        };
      });
      if (targetProspect) {
        pushToast("Draft rejected", `Marked ${targetProspect} draft as rejected.`, "warning");
      }
    },
    [commit, pushToast]
  );

  const scheduleDraft = useCallback(
    (draftId: string, scheduledForIso: string) => {
      const target = state.drafts.find((d) => d.id === draftId);
      if (!target) return;
      if (target.status !== "Approved" && target.status !== "Scheduled") {
        pushToast(
          "Approval required",
          "Only approved emails can be scheduled for sending.",
          "warning"
        );
        return;
      }
      const now = new Date().toISOString();
      commit((prev) => ({
        ...prev,
        drafts: prev.drafts.map((d) =>
          d.id === draftId
            ? {
                ...d,
                status: "Scheduled" as const,
                scheduledFor: scheduledForIso,
                updatedAt: now,
              }
            : d
        ),
        activities: [
          makeActivity(
            "status_changed",
            "Email scheduled (Queue)",
            `Scheduled outreach for ${target.prospectName} on ${new Date(scheduledForIso).toLocaleString()}.`,
            { prospectId: target.prospectId, campaignId: target.campaignId }
          ),
          ...prev.activities,
        ].slice(0, 40),
      }));
      pushToast(
        "Email scheduled",
        `${target.prospectName} marked Scheduled. Note: local demo schedule only — click Send Real Email anytime to transmit via SMTP.`
      );
    },
    [state.drafts, commit, pushToast]
  );

  const simulateSendDraft = useCallback(
    (draftId: string) => {
      let targetProspect = "";
      let targetProspectId = "";
      let campaignId: string | undefined;
      commit((prev) => {
        const now = new Date().toISOString();
        const drafts = prev.drafts.map((d) => {
          if (d.id !== draftId) return d;
          targetProspect = d.prospectName;
          targetProspectId = d.prospectId;
          return { ...d, status: "Sent (Demo)" as const, sentAt: now, updatedAt: now };
        });
        const prospects = prev.prospects.map((p) => {
          if (p.id !== targetProspectId) return p;
          campaignId = p.campaignId;
          return { ...p, status: "Email Sent (Demo)" as const, lastUpdatedAt: now };
        });
        const campaigns = campaignId
          ? prev.campaigns.map((c) =>
              c.id === campaignId
                ? { ...c, emailsSentDemo: c.emailsSentDemo + 1 }
                : c
            )
          : prev.campaigns;
        return {
          ...prev,
          drafts,
          prospects,
          campaigns,
          activities: targetProspect
            ? [
                makeActivity(
                  "email_sent",
                  "Email sent (Demo simulation)",
                  `Simulated delivery to ${targetProspect}. No real email was sent.`,
                  { prospectId: targetProspectId, campaignId }
                ),
                ...prev.activities,
              ].slice(0, 40)
            : prev.activities,
        };
      });
      if (targetProspect) {
        pushToast(
          "Email Sent (Demo)",
          `Simulated send to ${targetProspect} succeeded. Lead status updated — no real email left your device.`
        );
      }
    },
    [commit, pushToast]
  );

  const sendRealEmailDraft = useCallback(
    async (
      draftId: string
    ): Promise<{
      ok: boolean;
      error?: string;
      messageId?: string;
      response?: string;
      to?: string;
    }> => {
      const draft = state.drafts.find((d) => d.id === draftId);
      if (!draft) {
        return { ok: false, error: "Draft not found." };
      }

      if (draft.status === "Sent (Real)") {
        return {
          ok: false,
          error: "This draft has already been sent via SMTP (duplicate prevented).",
        };
      }

      if (
        draft.status !== "Approved" &&
        draft.status !== "Scheduled" &&
        draft.status !== "Failed"
      ) {
        return {
          ok: false,
          error:
            "Only approved emails can enter the sending workflow. Please approve this draft first.",
        };
      }

      try {
        const res = await fetch("/api/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: draft.recipientEmail,
            from: draft.senderEmail || state.settings.senderEmail,
            senderName: state.settings.senderName,
            subject: draft.subject,
            text: draft.body,
            idempotencyKey: `${draft.id}:v${draft.version}`,
          }),
        });

        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          messageId?: string;
          response?: string;
          accepted?: string[];
          to?: string;
        };

        if (
          !res.ok ||
          !data.ok ||
          !Array.isArray(data.accepted) ||
          data.accepted.length === 0
        ) {
          const msg =
            data.error ||
            "SMTP server did not confirm acceptance of this email.";
          const failNow = new Date().toISOString();
          commit((prev) => ({
            ...prev,
            drafts: prev.drafts.map((d) =>
              d.id === draftId
                ? {
                    ...d,
                    status: "Failed" as const,
                    failedAt: failNow,
                    failureReason: msg,
                    updatedAt: failNow,
                  }
                : d
            ),
            activities: [
              makeActivity(
                "status_changed",
                "Real email send failed",
                `SMTP failed for ${draft.prospectName}: ${msg.slice(0, 120)}`,
                { prospectId: draft.prospectId, campaignId: draft.campaignId }
              ),
              ...prev.activities,
            ].slice(0, 40),
          }));
          pushToast("Real send failed", msg, "error");
          return { ok: false, error: msg };
        }

        const now = new Date().toISOString();
        commit((prev) => {
          let campaignId: string | undefined;
          const prospects = prev.prospects.map((p) => {
            if (p.id !== draft.prospectId) return p;
            campaignId = draft.campaignId || p.campaignId;
            return {
              ...p,
              status: "Email Sent (Real)" as const,
              lastUpdatedAt: now,
            };
          });
          const drafts = prev.drafts.map((d) =>
            d.id === draftId
              ? {
                  ...d,
                  status: "Sent (Real)" as const,
                  sentAt: now,
                  failedAt: undefined,
                  failureReason: undefined,
                  scheduledFor: undefined,
                  updatedAt: now,
                  messageId: data.messageId,
                }
              : d
          );
          const campaigns = campaignId
            ? prev.campaigns.map((c) =>
                c.id === campaignId
                  ? { ...c, emailsSentReal: (c.emailsSentReal ?? 0) + 1 }
                  : c
              )
            : prev.campaigns;
          return {
            ...prev,
            drafts,
            prospects,
            campaigns,
            activities: [
              makeActivity(
                "email_sent",
                "Real email sent",
                `Sent via SMTP to ${draft.recipientEmail} (${draft.prospectName}).`,
                { prospectId: draft.prospectId, campaignId }
              ),
              ...prev.activities,
            ].slice(0, 40),
          };
        });

        pushToast(
          "Real Email Sent",
          `Accepted by SMTP server for ${draft.recipientEmail}.`
        );
        return {
          ok: true,
          messageId: data.messageId,
          response: data.response,
          to: data.to ?? draft.recipientEmail,
        };
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Network error sending email.";
        pushToast("Real send failed", msg, "error");
        return { ok: false, error: msg };
      }
    },
    [state.drafts, state.settings.senderEmail, state.settings.senderName, commit, pushToast]
  );

  const deleteDraft = useCallback(
    (draftId: string) => {
      commit((prev) => ({
        ...prev,
        drafts: prev.drafts.filter((d) => d.id !== draftId),
      }));
      pushToast("Draft removed", "Deleted draft from Approval Queue.", "info");
    },
    [commit, pushToast]
  );

  const createCampaign = useCallback(
    (input: {
      name: string;
      industry: Industry | "All Industries";
      location: string;
      targetService: TargetService;
      dailyLeadLimit: number;
      leadsGoal?: number;
    }): Campaign => {
      const matchingProspects = state.prospects.filter((p) =>
        input.industry === "All Industries" ? true : p.industry === input.industry
      ).length;
      const campaign: Campaign = {
        id: generateId("cmp"),
        name: input.name.trim(),
        industry: input.industry,
        location: input.location.trim(),
        targetService: input.targetService,
        dailyLeadLimit: Math.max(1, input.dailyLeadLimit),
        leadsDiscovered: matchingProspects,
        leadsGoal: input.leadsGoal ?? Math.max(25, input.dailyLeadLimit * 2),
        emailsSentDemo: 0,
        repliesDemo: 0,
        conversionsDemo: 0,
        status: "Active",
        createdAt: new Date().toISOString(),
      };
      commit((prev) => ({
        ...prev,
        campaigns: [campaign, ...prev.campaigns],
        activities: [
          makeActivity(
            "campaign_created",
            "Campaign created",
            `Launched "${campaign.name}" targeting ${campaign.industry} in ${campaign.location} (${campaign.dailyLeadLimit}/day limit).`,
            { campaignId: campaign.id }
          ),
          ...prev.activities,
        ].slice(0, 40),
      }));
      pushToast("Campaign created", `"${campaign.name}" is now active.`);
      return campaign;
    },
    [state.prospects, commit, pushToast]
  );

  const createCampaignForLead = useCallback(
    (leadId: string): Campaign | null => {
      const lead = state.prospects.find((p) => p.id === leadId);
      if (!lead) {
        pushToast("Lead not found", "Could not create campaign.", "error");
        return null;
      }

      const now = new Date().toISOString();
      const locParts = resolveLocationParts({
        location: lead.location,
        country: lead.country,
        state: lead.state,
        city: lead.city,
        locality: lead.locality,
        area: lead.area,
      });
      const dom = resolveDomainInfo(lead.website || "", lead.contactEmail || "");
      const campaign: Campaign = {
        id: generateId("cmp"),
        name: `Explorush / ${lead.businessName}`,
        leadId: lead.id,
        leadName: lead.businessName,
        businessCategory: lead.businessCategory || lead.industry,
        contactEmail: lead.contactEmail || undefined,
        website: lead.website || undefined,
        websiteDomain: dom.websiteDomain || undefined,
        emailDomain: dom.emailDomain || undefined,
        industry: lead.industry,
        location: lead.location || lead.city || "Not specified",
        country: locParts.country || undefined,
        state: locParts.state || undefined,
        city: locParts.city || lead.city || undefined,
        locality: locParts.locality || undefined,
        area: locParts.area || undefined,
        targetService: lead.targetService,
        dailyLeadLimit: Math.max(1, state.settings.defaultDailyLimit),
        leadsDiscovered: 1,
        leadsGoal: 1,
        emailsSentDemo: 0,
        repliesDemo: 0,
        conversionsDemo: 0,
        status: "Active",
        createdAt: now,
      };

      // Synchronously persist BEFORE returning so redirect always sees saved campaign & link
      const nextState: DemoState = {
        ...state,
        campaigns: [campaign, ...state.campaigns],
        prospects: state.prospects.map((p) =>
          p.id === lead.id
            ? { ...p, campaignId: campaign.id, lastUpdatedAt: now }
            : p
        ),
        activities: [
          makeActivity(
            "campaign_created",
            "Campaign created for lead",
            `Linked "${campaign.name}" with ${lead.businessName} (${campaign.businessCategory}).`,
            { prospectId: lead.id, campaignId: campaign.id }
          ),
          ...state.activities,
        ].slice(0, 40),
        lastSavedAt: now,
      };

      saveDemoState(nextState);
      setState(nextState);
      pushToast(
        "Campaign created",
        `Connected Explorush campaign with ${lead.businessName}. Opening AI Email Generator...`
      );
      return campaign;
    },
    [state, pushToast]
  );

  const updateCampaignStatus = useCallback(
    (id: string, status: CampaignStatus) => {
      commit((prev) => ({
        ...prev,
        campaigns: prev.campaigns.map((c) =>
          c.id === id ? { ...c, status } : c
        ),
      }));
      pushToast("Campaign updated", `Campaign marked as ${status}.`, "info");
    },
    [commit, pushToast]
  );

  const deleteCampaign = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        campaigns: prev.campaigns.filter((c) => c.id !== id),
      }));
      pushToast("Campaign deleted", "Removed campaign from workspace.", "info");
    },
    [commit, pushToast]
  );

  const updateSettings = useCallback(
    (updates: Partial<DemoSettings>) => {
      commit((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...updates },
      }));
      pushToast("Settings saved", "Preferences stored locally.");
    },
    [commit, pushToast]
  );

  const saveDiscoveredBusinesses = useCallback(
    (businesses: DiscoveredBusiness[]) => {
      commit((prev) => ({
        ...prev,
        discoveredBusinesses: businesses,
        discoveryJobs: prev.discoveryJobs ?? [],
      }));
    },
    [commit]
  );

  const clearDiscoveredBusinesses = useCallback(() => {
    commit((prev) => ({ ...prev, discoveredBusinesses: [], discoveryJobs: [] }));
  }, [commit]);

  const createQualifiedLeadsFromDiscovery = useCallback(
    (businessIds: string[], threshold: number) => {
      const chosen = (state.discoveredBusinesses ?? []).filter(
        (business) => businessIds.includes(business.id) && business.confidence.total >= threshold
      );
      const inputs = chosen.map((business) => ({
        businessName: business.businessName,
        industry: business.industry,
        businessCategory: business.businessCategory,
        location: business.location,
        country: business.country,
        state: business.state,
        city: business.city,
        locality: business.locality,
        website: business.website,
        contactName: "",
        contactRole: "",
        contactEmail: business.email,
        phone: business.phone,
        companySize: "Not specified",
        description: [business.cuisine, business.openingHours].filter(Boolean).join(" · ") || `${business.businessCategory} discovered from OpenStreetMap`,
        targetService: "Local SEO & Google Ranking" as TargetService,
        confidenceScore: business.confidence.total,
        sourceDatasetName: "OpenStreetMap / Overpass",
        source: "osm" as const,
        sourceMetadata: business.sourceMetadata,
        dataConfidence: business.confidence,
        salesOpportunityScore: business.salesOpportunityScore,
      }));
      const result = addProspectsBatch(inputs);
      if (result.created > 0) pushToast("Qualified leads created", `${result.created} discovered business(es) added to the existing lead dashboard.`);
      return result;
    },
    [state.discoveredBusinesses, addProspectsBatch, pushToast]
  );

  const loadFreshDemoData = useCallback(() => {
    const rawFresh = createInitialDemoState();
    const fresh: DemoState = {
      ...rawFresh,
      prospects: rawFresh.prospects.map(enrichProspectSegregation),
    };
    fresh.activities.unshift(
      makeActivity(
        "demo_reset",
        "Demo dataset reloaded",
        "Restored 14 realistic demo prospects, audits, drafts, and campaigns."
      )
    );
    setState(fresh);
    saveDemoState(fresh);
    pushToast(
      "Demo data loaded",
      "Restored 14 sample businesses, audits, drafts, and campaigns."
    );
  }, [pushToast]);

  const clearAllData = useCallback(() => {
    clearDemoState();
    setState((prev) => ({
      version: DEMO_SCHEMA_VERSION,
      prospects: [],
      drafts: [],
      campaigns: [],
      discoveredBusinesses: [],
      discoveryJobs: [],
      activities: [
        makeActivity(
          "demo_reset",
          "Workspace cleared",
          "Local demo data cleared. Click 'Load Demo Data' anytime to restore sample records."
        ),
      ],
      settings: prev.settings,
      lastSavedAt: new Date().toISOString(),
    }));
    pushToast(
      "Workspace cleared",
      "Use 'Load Demo Data' in Settings to restore the sample dataset.",
      "warning"
    );
  }, [pushToast]);

  const exportDemoSnapshot = useCallback(() => {
    return JSON.stringify(state, null, 2);
  }, [state]);

  return (
    <AppContext.Provider
      value={{
        hydrated,
        state,
        toasts,
        aiStatus,
        selectedProspectId,
        setSelectedProspectId,
        pushToast,
        dismissToast,
        updateProspectStatus,
        addProspectNote,
        runAuditForProspect,
        addProspect,
        addProspectsBatch,
        discoverMoreDemoLeads,
        remainingDiscoverableCount,
        saveEmailDraft,
        upsertCampaignEmailDraft,
        updateEmailDraft,
        approveDraft,
        rejectDraft,
        scheduleDraft,
        simulateSendDraft,
        sendRealEmailDraft,
        deleteDraft,
        createCampaign,
        createCampaignForLead,
        updateCampaignStatus,
        deleteCampaign,
        updateSettings,
        loadFreshDemoData,
        clearAllData,
        exportDemoSnapshot,
        saveDiscoveredBusinesses,
        clearDiscoveredBusinesses,
        createQualifiedLeadsFromDiscovery,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
