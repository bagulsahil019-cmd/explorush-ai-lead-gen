"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  Save,
  Search,
  Layers,
  Loader2,
  AlertCircle,
  Globe,
  Mail,
  Phone,
  MapPin,
  Gauge,
  CheckCircle2,
  Wand2,
  Minimize2,
  TrendingUp,
  Briefcase,
  RotateCcw,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { cn } from "@/lib/utils";
import type {
  CampaignEmailStage,
  EmailDraft,
  MasterEmailTone,
  Prospect,
} from "@/types";
import type { MasterPromptAction } from "@/lib/master-email-prompt-ollama";
import { AiSourceBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";

const MASTER_TONES: MasterEmailTone[] = [
  "Professional",
  "Friendly",
  "Conversational",
  "Premium Business",
  "Direct and Concise",
];

const STAGE_TABS: Array<"All" | CampaignEmailStage> = [
  "All",
  "Not Generated",
  "Generated",
  "Draft",
  "Approved",
  "Sent",
  "Replied",
];

const STAGE_BADGE_STYLES: Record<CampaignEmailStage, string> = {
  "Not Generated": "bg-slate-100 text-slate-600 ring-slate-200",
  Generated: "bg-sky-50 text-sky-700 ring-sky-200",
  Draft: "bg-violet-50 text-violet-700 ring-violet-200",
  Approved: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  Sent: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  Replied: "bg-amber-50 text-amber-700 ring-amber-200",
};

function getLeadEmailStage(
  lead: Prospect,
  draft?: EmailDraft
): CampaignEmailStage {
  if (lead.status === "Replied" || lead.status === "Converted") return "Replied";
  if (
    draft?.status === "Sent (Real)" ||
    draft?.status === "Sent (Demo)" ||
    lead.status === "Email Sent (Real)" ||
    lead.status === "Email Sent (Demo)"
  ) {
    return "Sent";
  }
  if (draft?.status === "Approved" || lead.status === "Approved") {
    return "Approved";
  }
  if (draft) {
    return draft.isSavedDraft ? "Draft" : "Generated";
  }
  return "Not Generated";
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

interface BulkProgress {
  running: boolean;
  total: number;
  completed: number;
  succeeded: number;
  failed: number;
  failedIds: string[];
  skipped: number;
}

export default function CampaignMasterEmailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    state,
    aiStatus,
    upsertCampaignEmailDraft,
    approveDraft,
    pushToast,
  } = useApp();

  const campaign = useMemo(
    () => state.campaigns.find((c) => c.id === params.id),
    [state.campaigns, params.id]
  );

  const campaignLeads = useMemo(() => {
    if (!campaign) return [];
    return state.prospects.filter((p) => {
      if (p.campaignId === campaign.id) return true;
      if (campaign.industry === "All Industries") return true;
      return p.industry === campaign.industry;
    });
  }, [campaign, state.prospects]);

  const draftByLeadId = useMemo(() => {
    const map = new Map<string, EmailDraft>();
    if (!campaign) return map;
    for (const d of state.drafts) {
      if (d.campaignId === campaign.id || !map.has(d.prospectId)) {
        const existing = map.get(d.prospectId);
        if (!existing || d.campaignId === campaign.id) {
          map.set(d.prospectId, d);
        }
      }
    }
    return map;
  }, [state.drafts, campaign]);

  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<"All" | CampaignEmailStage>(
    "All"
  );
  const [selectedLeadId, setSelectedLeadId] = useState<string>("");
  const [tone, setTone] = useState<MasterEmailTone>("Professional");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [subjectSuggestions, setSubjectSuggestions] = useState<string[]>([]);
  const [activeSource, setActiveSource] = useState<"ollama" | "fallback">(
    aiStatus.ollamaConfigured ? "ollama" : "fallback"
  );
  const [lastWarning, setLastWarning] = useState<string | null>(null);
  const [loadingAction, setLoadingAction] = useState<MasterPromptAction | null>(
    null
  );
  const [copied, setCopied] = useState(false);
  const [allowBulkRegen, setAllowBulkRegen] = useState(false);
  const [bulk, setBulk] = useState<BulkProgress>({
    running: false,
    total: 0,
    completed: 0,
    succeeded: 0,
    failed: 0,
    failedIds: [],
    skipped: 0,
  });

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return campaignLeads.filter((lead) => {
      const stage = getLeadEmailStage(lead, draftByLeadId.get(lead.id));
      if (stageFilter !== "All" && stage !== stageFilter) return false;
      if (q) {
        const hay = `${lead.businessName} ${lead.location} ${lead.contactEmail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [campaignLeads, draftByLeadId, searchQuery, stageFilter]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { All: campaignLeads.length };
    STAGE_TABS.forEach((t) => {
      if (t !== "All") counts[t] = 0;
    });
    campaignLeads.forEach((lead) => {
      const st = getLeadEmailStage(lead, draftByLeadId.get(lead.id));
      counts[st] = (counts[st] ?? 0) + 1;
    });
    return counts;
  }, [campaignLeads, draftByLeadId]);

  const selectedLead = useMemo(() => {
    return (
      campaignLeads.find((l) => l.id === selectedLeadId) ??
      filteredLeads[0] ??
      campaignLeads[0]
    );
  }, [campaignLeads, filteredLeads, selectedLeadId]);

  const selectedDraft = selectedLead
    ? draftByLeadId.get(selectedLead.id)
    : undefined;

  useEffect(() => {
    if (!selectedLead) return;
    if (!selectedLeadId) setSelectedLeadId(selectedLead.id);
    const draft = draftByLeadId.get(selectedLead.id);
    if (draft) {
      setSubject(draft.subject);
      setBody(draft.body);
      setSubjectSuggestions(draft.subjectSuggestions ?? []);
      setTone(draft.masterTone ?? "Professional");
      setActiveSource(draft.source);
      setLastWarning(draft.warning ?? null);
    } else {
      setSubject("");
      setBody("");
      setSubjectSuggestions([]);
      setLastWarning(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLead?.id]);

  if (!campaign) {
    return (
      <EmptyState
        icon={Mail}
        title="Campaign not found"
        description="This campaign may have been deleted or demo data was reset."
        action={
          <Link href="/campaigns" className="btn-primary">
            <ArrowLeft className="h-4 w-4" />
            Back to Campaigns
          </Link>
        }
      />
    );
  }

  const callMasterApi = async (
    lead: Prospect,
    action: MasterPromptAction,
    opts?: { tone?: MasterEmailTone; subject?: string; body?: string }
  ) => {
    const res = await fetch("/api/generate-master-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        campaign: {
          id: campaign.id,
          name: campaign.name,
          industry: campaign.industry,
          location: campaign.location,
          dailyLeadLimit: campaign.dailyLeadLimit,
          targetService: campaign.targetService,
          leadsDiscovered: campaign.leadsDiscovered,
        },
        lead: {
          id: lead.id,
          businessName: lead.businessName,
          industry: lead.industry,
          location: lead.location,
          city: lead.city,
          website: lead.website,
          contactName: lead.contactName,
          contactRole: lead.contactRole,
          contactEmail: lead.contactEmail,
          phone: lead.phone,
          description: lead.description,
          signals: lead.signals,
          targetService: lead.targetService,
        },
        tone: opts?.tone ?? tone,
        currentSubject: opts?.subject ?? subject,
        currentBody: opts?.body ?? body,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Master Prompt API error.");
    }
    return data as {
      subject: string;
      body: string;
      subjectSuggestions?: string[];
      source: "ollama" | "fallback";
      model?: string;
      warning?: string;
    };
  };

  const handleSingleAction = async (
    action: MasterPromptAction,
    overrideTone?: MasterEmailTone
  ) => {
    if (!selectedLead) return;
    if (
      action !== "generate" &&
      action !== "subjects" &&
      !body.trim()
    ) {
      pushToast(
        "Generate an email first",
        "Click Generate Email before refining or changing tone.",
        "warning"
      );
      return;
    }

    const useTone = overrideTone ?? tone;
    if (overrideTone) setTone(overrideTone);

    setLoadingAction(action);
    setLastWarning(null);
    try {
      const data = await callMasterApi(selectedLead, action, {
        tone: useTone,
        subject,
        body,
      });
      if (action === "subjects") {
        setSubjectSuggestions(data.subjectSuggestions ?? []);
        setActiveSource(data.source);
        setLastWarning(data.warning ?? null);
        pushToast("Generated 3 subject lines", "Click any suggestion to apply it.");
      } else {
        setSubject(data.subject);
        setBody(data.body);
        if (data.subjectSuggestions?.length) {
          setSubjectSuggestions(data.subjectSuggestions);
        }
        setActiveSource(data.source);
        setLastWarning(data.warning ?? null);
        upsertCampaignEmailDraft({
          campaignId: campaign.id,
          prospectId: selectedLead.id,
          subject: data.subject,
          body: data.body,
          suggestedService: campaign.targetService,
          masterTone: useTone,
          subjectSuggestions: data.subjectSuggestions,
          source: data.source,
          model: data.model,
          warning: data.warning,
          isSavedDraft: false,
          silent: true,
        });
        pushToast(
          action === "generate" ? "Email generated" : "Email updated",
          `${selectedLead.businessName} (${data.source === "ollama" ? "Ollama AI" : "Fallback"}).`
        );
      }
    } catch (err) {
      pushToast(
        "Generation failed",
        err instanceof Error ? err.message : "Could not reach AI API.",
        "error"
      );
    } finally {
      setLoadingAction(null);
    }
  };

  const handleSaveDraft = () => {
    if (!selectedLead || !subject.trim() || !body.trim()) {
      pushToast("Missing content", "Subject and body are required to save.", "warning");
      return;
    }
    upsertCampaignEmailDraft({
      campaignId: campaign.id,
      prospectId: selectedLead.id,
      subject: subject.trim(),
      body: body.trim(),
      suggestedService: campaign.targetService,
      masterTone: tone,
      subjectSuggestions,
      source: activeSource,
      warning: lastWarning ?? undefined,
      isSavedDraft: true,
    });
  };

  const handleApproveCurrent = () => {
    if (!selectedLead || !subject.trim() || !body.trim()) {
      pushToast("Save or generate first", "Generate an email before approving.", "warning");
      return;
    }
    const saved = upsertCampaignEmailDraft({
      campaignId: campaign.id,
      prospectId: selectedLead.id,
      subject: subject.trim(),
      body: body.trim(),
      suggestedService: campaign.targetService,
      masterTone: tone,
      subjectSuggestions,
      source: activeSource,
      warning: lastWarning ?? undefined,
      isSavedDraft: true,
      silent: true,
    });
    approveDraft(saved.id);
  };

  const handleCopy = async () => {
    if (!subject && !body) return;
    const text = `Subject: ${subject}\n\n${body}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      pushToast("Copied email", "Subject and body copied to clipboard.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast("Copy failed", "Select the text manually to copy.", "warning");
    }
  };

  const runBulkGeneration = async (targetLeads: Prospect[], skippedCount = 0) => {
    if (targetLeads.length === 0) {
      pushToast(
        "No leads to generate",
        "Every lead already has an email. Check 'Regenerate existing' to overwrite.",
        "info"
      );
      return;
    }

    setBulk({
      running: true,
      total: targetLeads.length,
      completed: 0,
      succeeded: 0,
      failed: 0,
      failedIds: [],
      skipped: skippedCount,
    });

    let completed = 0;
    let succeeded = 0;
    let failed = 0;
    const failedIds: string[] = [];

    // Controlled batching: process 2 leads at a time to respect API rate limits
    const batchSize = 2;
    for (let i = 0; i < targetLeads.length; i += batchSize) {
      const batch = targetLeads.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (lead) => {
          try {
            const data = await callMasterApi(lead, "generate", {
              tone,
              subject: "",
              body: "",
            });
            upsertCampaignEmailDraft({
              campaignId: campaign.id,
              prospectId: lead.id,
              subject: data.subject,
              body: data.body,
              suggestedService: campaign.targetService,
              masterTone: tone,
              subjectSuggestions: data.subjectSuggestions,
              source: data.source,
              model: data.model,
              warning: data.warning,
              isSavedDraft: false,
              silent: true,
            });
            if (selectedLead?.id === lead.id) {
              setSubject(data.subject);
              setBody(data.body);
              setSubjectSuggestions(data.subjectSuggestions ?? []);
              setActiveSource(data.source);
            }
            succeeded++;
          } catch {
            failed++;
            failedIds.push(lead.id);
          } finally {
            completed++;
            setBulk({
              running: true,
              total: targetLeads.length,
              completed,
              succeeded,
              failed,
              failedIds: [...failedIds],
              skipped: skippedCount,
            });
          }
        })
      );
    }

    setBulk({
      running: false,
      total: targetLeads.length,
      completed,
      succeeded,
      failed,
      failedIds,
      skipped: skippedCount,
    });

    pushToast(
      "Bulk generation complete",
      `Succeeded: ${succeeded}, Failed: ${failed}${skippedCount ? `, Skipped existing: ${skippedCount}` : ""}. No emails were sent.`,
      failed > 0 ? "warning" : "success"
    );
  };

  const handleBulkAll = () => {
    if (bulk.running) return;
    const toProcess = allowBulkRegen
      ? campaignLeads
      : campaignLeads.filter((l) => !draftByLeadId.has(l.id));
    const skipped = campaignLeads.length - toProcess.length;
    void runBulkGeneration(toProcess, skipped);
  };

  const handleRetryFailed = () => {
    const retryLeads = campaignLeads.filter((l) =>
      bulk.failedIds.includes(l.id)
    );
    void runBulkGeneration(retryLeads, 0);
  };

  const words = countWords(body);
  const wordCountGood = words >= 100 && words <= 160;
  const bulkPct =
    bulk.total > 0 ? Math.round((bulk.completed / bulk.total) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Top Header & Campaign Summary */}
      <div className="card p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <Link
              href="/campaigns"
              className="mt-1 rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 transition-colors"
              aria-label="Back to campaigns"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  {campaign.name}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-violet-50 to-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 ring-1 ring-inset ring-violet-200">
                  <Sparkles className="h-3 w-3" />
                  Master Prompt Studio
                </span>
                <AiSourceBadge
                  source={aiStatus.ollamaConfigured ? "ollama" : "fallback"}
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                  {campaign.industry}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {campaign.location}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Gauge className="h-3.5 w-3.5 text-slate-400" />
                  {campaign.dailyLeadLimit} leads/day
                </span>
                <span>·</span>
                <span className="font-semibold text-violet-700">
                  Pitch: {campaign.targetService}
                </span>
                <span>·</span>
                <span>
                  <strong className="text-slate-900">{campaignLeads.length}</strong>{" "}
                  matching leads ({campaign.leadsDiscovered} total campaign count)
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allowBulkRegen}
                onChange={(e) => setAllowBulkRegen(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
              />
              Regenerate existing
            </label>
            <button
              onClick={handleBulkAll}
              disabled={bulk.running || campaignLeads.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:from-violet-700 hover:to-blue-700 hover:shadow-[0_6px_20px_-4px_rgba(124,58,237,0.5)] disabled:opacity-50"
            >
              {bulk.running ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Layers className="h-3.5 w-3.5" />
              )}
              {bulk.running ? "Generating..." : "Generate for All Leads"}
            </button>
            <button
              onClick={() => router.push("/approvals")}
              className="btn-secondary !py-2 !text-xs"
            >
              Open Approval Queue
            </button>
          </div>
        </div>

        {/* Real-time Bulk Generation Progress */}
        {bulk.total > 0 && (
          <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-900">
                Generating emails: {bulk.completed}/{bulk.total}
              </span>
              <div className="flex flex-wrap items-center gap-3 font-medium">
                <span className="text-emerald-700">
                  Successful: {bulk.succeeded}
                </span>
                <span className="text-rose-700">Failed: {bulk.failed}</span>
                <span className="text-slate-600">
                  Remaining: {bulk.total - bulk.completed}
                </span>
                {bulk.skipped > 0 && (
                  <span className="text-slate-500">
                    Skipped existing: {bulk.skipped}
                  </span>
                )}
              </div>
            </div>
            <div className="h-2 w-full rounded-full bg-white overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-600 to-blue-600 transition-all duration-300"
                style={{ width: `${bulkPct}%` }}
              />
            </div>
            {!bulk.running && bulk.failedIds.length > 0 && (
              <div className="flex justify-end">
                <button
                  onClick={handleRetryFailed}
                  className="btn-secondary !py-1.5 !px-3 !text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry Failed ({bulk.failedIds.length})
                </button>
              </div>
            )}
            <p className="text-[11px] text-slate-500">
              Bulk generation saves emails for review only — no emails are sent automatically.
            </p>
          </div>
        )}
      </div>

      {/* Email Management Status Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {STAGE_TABS.map((tab) => {
          const active = stageFilter === tab;
          return (
            <button
              key={tab}
              onClick={() => setStageFilter(tab)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border whitespace-nowrap transition-all",
                active
                  ? "bg-navy-900 text-white border-navy-900"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              )}
            >
              <span>{tab}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                  active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                )}
              >
                {stageCounts[tab] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {campaignLeads.length === 0 ? (
        <EmptyState
          icon={Mail}
          title="No matching leads in this campaign yet"
          description={`Add leads under "${campaign.industry}" in Find Leads to generate personalized outreach emails here.`}
          action={
            <Link href="/find-leads" className="btn-primary">
              Go to Find Leads
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Lead List */}
          <div className="card lg:col-span-4 overflow-hidden">
            <div className="border-b border-slate-100 bg-slate-50/80 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search business name..."
                  className="input-field !py-2 !pl-9 !text-xs"
                />
              </div>
            </div>
            <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
              {filteredLeads.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No leads match this filter.
                </div>
              ) : (
                filteredLeads.map((lead) => {
                  const d = draftByLeadId.get(lead.id);
                  const stage = getLeadEmailStage(lead, d);
                  const isSelected = selectedLead?.id === lead.id;
                  return (
                    <button
                      key={lead.id}
                      onClick={() => setSelectedLeadId(lead.id)}
                      className={cn(
                        "w-full text-left px-4 py-3.5 transition-colors space-y-1.5",
                        isSelected
                          ? "bg-blue-50/80 border-l-2 border-l-violet-600"
                          : "hover:bg-slate-50"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {lead.businessName}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset whitespace-nowrap",
                            STAGE_BADGE_STYLES[stage]
                          )}
                        >
                          {stage}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {lead.location}
                      </p>
                      {d && (
                        <p className="text-[11px] text-slate-600 truncate">
                          {d.subject}
                        </p>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Email Generation Studio */}
          <div className="card lg:col-span-8 p-5 sm:p-6 space-y-5">
            {selectedLead && (
              <>
                {/* Selected Lead Context (Never Fabricated) */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/75 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <img
                        src="/images/explorush-logo.png"
                        alt="Explorush"
                        width={28}
                        height={28}
                        className="h-7 w-7 rounded-full object-cover ring-1 ring-slate-200"
                      />
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          {selectedLead.businessName}
                        </h2>
                        <p className="text-[11px] text-slate-500">
                          {selectedLead.industry} · {selectedLead.location}
                        </p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                        STAGE_BADGE_STYLES[
                          getLeadEmailStage(selectedLead, selectedDraft)
                        ]
                      )}
                    >
                      {getLeadEmailStage(selectedLead, selectedDraft)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5 truncate">
                      <Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {selectedLead.website || "Website not provided"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 truncate">
                      <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {selectedLead.contactEmail || "Email not provided"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 truncate">
                      <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {selectedLead.phone || "Phone not provided"}
                      </span>
                    </div>
                  </div>
                  {selectedLead.description && (
                    <p className="text-xs text-slate-600 leading-relaxed pt-1 border-t border-slate-200/70">
                      {selectedLead.description}
                    </p>
                  )}
                </div>

                {/* Tone Selector */}
                <div className="space-y-2">
                  <label className="label-text">Tone</label>
                  <div className="flex flex-wrap gap-2">
                    {MASTER_TONES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        disabled={Boolean(loadingAction)}
                        onClick={() =>
                          body.trim()
                            ? void handleSingleAction("change_tone", t)
                            : setTone(t)
                        }
                        className={cn(
                          "rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all",
                          tone === t
                            ? "border-violet-600 bg-violet-50 text-violet-700 ring-1 ring-violet-600/20"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        )}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Primary & Refinement Controls */}
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => void handleSingleAction("generate")}
                    disabled={Boolean(loadingAction)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:from-violet-700 hover:to-blue-700 disabled:opacity-50"
                  >
                    {loadingAction === "generate" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {body.trim() ? "Regenerate Email" : "Generate Email"}
                  </button>

                  <button
                    onClick={() => void handleSingleAction("subjects")}
                    disabled={Boolean(loadingAction)}
                    className="btn-secondary !py-2 !px-3 !text-xs"
                  >
                    {loadingAction === "subjects" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="h-3.5 w-3.5" />
                    )}
                    Generate 3 Subject Lines
                  </button>

                  <button
                    onClick={() =>
                      void handleSingleAction("refine_professional")
                    }
                    disabled={Boolean(loadingAction) || !body.trim()}
                    className="btn-secondary !py-2 !px-3 !text-xs"
                  >
                    {loadingAction === "refine_professional" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Briefcase className="h-3.5 w-3.5" />
                    )}
                    More Professional
                  </button>

                  <button
                    onClick={() => void handleSingleAction("refine_shorter")}
                    disabled={Boolean(loadingAction) || !body.trim()}
                    className="btn-secondary !py-2 !px-3 !text-xs"
                  >
                    {loadingAction === "refine_shorter" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Minimize2 className="h-3.5 w-3.5" />
                    )}
                    Make Shorter
                  </button>

                  <button
                    onClick={() => void handleSingleAction("refine_persuasive")}
                    disabled={Boolean(loadingAction) || !body.trim()}
                    className="btn-secondary !py-2 !px-3 !text-xs"
                  >
                    {loadingAction === "refine_persuasive" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <TrendingUp className="h-3.5 w-3.5" />
                    )}
                    More Persuasive
                  </button>
                </div>

                {lastWarning && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                    <span>{lastWarning}</span>
                  </div>
                )}

                {/* Clickable Subject Suggestions */}
                {subjectSuggestions.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Subject Line Suggestions (click to apply)
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {subjectSuggestions.map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSubject(s)}
                          className={cn(
                            "rounded-lg border px-2.5 py-1.5 text-xs text-left transition-colors",
                            subject === s
                              ? "border-blue-500 bg-blue-50 text-blue-800 font-medium"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          )}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Editable Subject & Body */}
                <div className="space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="label-text !mb-0">Subject Line</label>
                      <AiSourceBadge source={activeSource} />
                    </div>
                    <input
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Click Generate Email or write your own subject..."
                      className="input-field"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="label-text !mb-0">Email Body</label>
                      <span
                        className={cn(
                          "text-[11px] font-semibold tabular-nums",
                          words === 0
                            ? "text-slate-400"
                            : wordCountGood
                            ? "text-emerald-600"
                            : "text-amber-600"
                        )}
                      >
                        {words} words (target: 100–160)
                      </span>
                    </div>
                    <textarea
                      rows={11}
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder="Click Generate Email to create a grounded cold email signed by Team Dimensity Labs..."
                      className="input-field font-sans leading-relaxed"
                    />
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={handleCopy}
                      disabled={!subject && !body}
                      className="btn-secondary !py-2 !text-xs"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copied ? "Copied!" : "Copy Email"}
                    </button>
                    <button
                      onClick={() => void handleSingleAction("generate")}
                      disabled={Boolean(loadingAction)}
                      className="btn-secondary !py-2 !text-xs"
                    >
                      <RefreshCw
                        className={cn(
                          "h-3.5 w-3.5",
                          loadingAction === "generate" && "animate-spin"
                        )}
                      />
                      Regenerate
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={handleSaveDraft}
                      disabled={!subject.trim() || !body.trim()}
                      className="btn-secondary !py-2 !text-xs"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Draft
                    </button>
                    <button
                      onClick={handleApproveCurrent}
                      disabled={!subject.trim() || !body.trim()}
                      className="btn-primary !py-2 !text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve for Queue
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
