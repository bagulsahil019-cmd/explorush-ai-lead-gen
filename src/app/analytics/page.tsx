"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  UploadCloud,
  Users,
  CheckCircle2,
  Copy,
  Megaphone,
  Mail,
  Clock,
  XCircle,
  Send,
  AlertTriangle,
  Info,
  ArrowRight,
  Calendar,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  loadUploadedDataset,
  type ParsedDataset,
} from "@/lib/spreadsheet-parser";
import {
  resolveDomainInfo,
  resolveLocationParts,
} from "@/lib/segregation";
import { StatCard } from "@/components/ui/StatCard";
import { DemoBadge } from "@/components/ui/Badge";

type DateRange = "all" | "today" | "7d" | "30d";

function isWithinRange(iso: string | undefined, range: DateRange): boolean {
  if (range === "all" || !iso) return true;
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return true;
  const now = Date.now();
  if (range === "today") {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return ts >= startOfToday.getTime();
  }
  const days = range === "7d" ? 7 : 30;
  return ts >= now - days * 24 * 3600 * 1000;
}

export default function AnalyticsPage() {
  const { state } = useApp();
  const [dateRange, setDateRange] = useState<DateRange>("all");
  const [campaignFilter, setCampaignFilter] = useState<string>("all");
  const [uploadedDataset, setUploadedDataset] = useState<ParsedDataset | null>(
    null
  );

  useEffect(() => {
    setUploadedDataset(loadUploadedDataset());
  }, [state.lastSavedAt]);

  // Filtered actual records from app state
  const filteredCampaigns = useMemo(() => {
    return state.campaigns.filter((c) => {
      if (campaignFilter !== "all" && c.id !== campaignFilter) return false;
      return isWithinRange(c.createdAt, dateRange);
    });
  }, [state.campaigns, campaignFilter, dateRange]);

  const filteredProspects = useMemo(() => {
    return state.prospects.filter((p) => {
      if (campaignFilter !== "all") {
        const cmp = state.campaigns.find((c) => c.id === campaignFilter);
        const matchesDirect = p.campaignId === campaignFilter;
        const matchesLeadId = cmp?.leadId === p.id;
        if (!matchesDirect && !matchesLeadId) return false;
      }
      return isWithinRange(p.addedAt, dateRange);
    });
  }, [state.prospects, state.campaigns, campaignFilter, dateRange]);

  const filteredDrafts = useMemo(() => {
    return state.drafts.filter((d) => {
      if (campaignFilter !== "all") {
        const lead = state.prospects.find((p) => p.id === d.prospectId);
        const resolvedCampaignId = d.campaignId || lead?.campaignId;
        if (resolvedCampaignId !== campaignFilter) return false;
      }
      return isWithinRange(d.createdAt, dateRange);
    });
  }, [state.drafts, state.prospects, campaignFilter, dateRange]);

  // Lead Analytics (combining actual uploaded dataset + actual CRM prospects)
  const leadStats = useMemo(() => {
    const datasetInRange =
      uploadedDataset && isWithinRange(uploadedDataset.uploadedAt, dateRange)
        ? uploadedDataset
        : null;

    const totalUploadedRecords = datasetInRange?.stats.totalRows ?? 0;
    const totalExtractedBusinesses = datasetInRange
      ? datasetInRange.rows.filter((r) => Boolean(r.mapped.businessName.trim()))
          .length
      : 0;
    const totalEligibleLeads = datasetInRange?.stats.validRows ?? 0;
    const duplicateRecords = datasetInRange?.stats.duplicateRows ?? 0;
    const totalCreatedLeads = filteredProspects.length;
    const createdFromUpload = filteredProspects.filter(
      (p) => p.isUploadedLead
    ).length;

    return {
      totalUploadedRecords,
      totalExtractedBusinesses,
      totalEligibleLeads,
      duplicateRecords,
      totalCreatedLeads,
      createdFromUpload,
      hasDataset: Boolean(datasetInRange),
    };
  }, [uploadedDataset, dateRange, filteredProspects]);

  // Campaign & Email Analytics
  const emailStats = useMemo(() => {
    const totalCampaigns = filteredCampaigns.length;
    const campaignLinkedLeads = filteredProspects.filter((p) =>
      Boolean(p.campaignId)
    ).length;
    const totalGenerated = filteredDrafts.length;
    const pendingApproval = filteredDrafts.filter(
      (d) => d.status === "Pending Approval" || d.status === "Draft"
    ).length;
    const approved = filteredDrafts.filter(
      (d) => d.status === "Approved" || d.status === "Scheduled"
    ).length;
    const scheduled = filteredDrafts.filter(
      (d) => d.status === "Scheduled"
    ).length;
    const rejected = filteredDrafts.filter(
      (d) => d.status === "Rejected"
    ).length;
    const sentReal = filteredDrafts.filter(
      (d) => d.status === "Sent (Real)"
    ).length;
    const sentDemo = filteredDrafts.filter(
      (d) => d.status === "Sent (Demo)"
    ).length;
    const failed = filteredDrafts.filter((d) => d.status === "Failed").length;

    const realAttempts = sentReal + failed;
    const deliveryRate =
      realAttempts > 0 ? ((sentReal / realAttempts) * 100).toFixed(1) : null;

    const manualReplied = filteredProspects.filter(
      (p) => p.status === "Replied"
    ).length;
    const manualConverted = filteredProspects.filter(
      (p) => p.status === "Converted"
    ).length;

    return {
      totalCampaigns,
      campaignLinkedLeads,
      totalGenerated,
      pendingApproval,
      approved,
      scheduled,
      rejected,
      sentTotal: sentReal + sentDemo,
      sentReal,
      sentDemo,
      failed,
      deliveryRate,
      realAttempts,
      manualReplied,
      manualConverted,
    };
  }, [filteredCampaigns, filteredProspects, filteredDrafts]);

  // Leads by Locality (actual prospects)
  const localityChart = useMemo(() => {
    const counts = new Map<string, number>();
    filteredProspects.forEach((p) => {
      const key = (p.city || p.location || "Unspecified").trim() || "Unspecified";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([locality, count]) => ({
        locality: locality.length > 16 ? `${locality.slice(0, 15)}…` : locality,
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [filteredProspects]);

  // Leads by Business Category (actual prospects)
  const categoryChart = useMemo(() => {
    const counts = new Map<string, number>();
    filteredProspects.forEach((p) => {
      const key = (p.businessCategory || p.industry || "Other").trim();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([category, count]) => ({
        category: category.length > 18 ? `${category.slice(0, 17)}…` : category,
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [filteredProspects]);

  // Confidence Score Distribution (actual confidenceScore from uploaded records + dataset rows)
  const confidenceChart = useMemo(() => {
    const buckets = [
      { range: "0–44 (Low)", count: 0 },
      { range: "45–74 (Medium)", count: 0 },
      { range: "75–100 (High)", count: 0 },
    ];

    const prospectsWithConf = filteredProspects.filter(
      (p) => typeof p.confidenceScore === "number"
    );

    if (prospectsWithConf.length > 0) {
      prospectsWithConf.forEach((p) => {
        const s = p.confidenceScore ?? 0;
        if (s < 45) buckets[0].count++;
        else if (s < 75) buckets[1].count++;
        else buckets[2].count++;
      });
    } else if (uploadedDataset && campaignFilter === "all") {
      uploadedDataset.rows.forEach((r) => {
        const s = r.confidence?.total ?? 0;
        if (s < 45) buckets[0].count++;
        else if (s < 75) buckets[1].count++;
        else buckets[2].count++;
      });
    } else {
      // Fallback strictly to actual lead scores when no dataset confidence exists
      filteredProspects.forEach((p) => {
        const s = p.score.total;
        if (s < 45) buckets[0].count++;
        else if (s < 75) buckets[1].count++;
        else buckets[2].count++;
      });
    }

    return {
      buckets,
      sourceLabel:
        prospectsWithConf.length > 0
          ? "Created Leads Confidence Score"
          : uploadedDataset && campaignFilter === "all"
          ? `Uploaded Dataset (${uploadedDataset.fileName})`
          : "CRM Lead Score (No Uploaded Confidence Yet)",
    };
  }, [filteredProspects, uploadedDataset, campaignFilter]);

  // Domain Segregation Analytics (strictly live workspace records)
  const domainAnalytics = useMemo(() => {
    let businessWeb = 0;
    let missingWeb = 0;
    let invalidWeb = 0;
    let businessEmail = 0;
    let freeProviderEmail = 0;
    let missingEmail = 0;
    let invalidEmail = 0;
    const domainCounts = new Map<string, number>();

    filteredProspects.forEach((p) => {
      const dom = resolveDomainInfo(p.website || "", p.contactEmail || "");
      if (dom.websiteClassification === "business") businessWeb++;
      else if (dom.websiteClassification === "missing") missingWeb++;
      else if (dom.websiteClassification === "invalid") invalidWeb++;

      if (dom.emailClassification === "business") businessEmail++;
      else if (dom.emailClassification === "email_provider") freeProviderEmail++;
      else if (dom.emailClassification === "missing") missingEmail++;
      else if (dom.emailClassification === "invalid") invalidEmail++;

      if (dom.primaryDomain) {
        domainCounts.set(dom.primaryDomain, (domainCounts.get(dom.primaryDomain) ?? 0) + 1);
      }
    });

    let sharedDomainCount = 0;
    domainCounts.forEach((cnt) => {
      if (cnt > 1) sharedDomainCount++;
    });

    return {
      businessWeb,
      missingWeb,
      invalidWeb,
      businessEmail,
      freeProviderEmail,
      missingEmail,
      invalidEmail,
      sharedDomainCount,
      chart: [
        { category: "Business Web", count: businessWeb },
        { category: "Business Email", count: businessEmail },
        { category: "Free Provider", count: freeProviderEmail },
        { category: "Missing Web", count: missingWeb },
        { category: "Missing Email", count: missingEmail },
        { category: "Invalid", count: invalidWeb + invalidEmail },
      ],
    };
  }, [filteredProspects]);

  // Location Hierarchy Analytics (State breakdown)
  const stateBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    filteredProspects.forEach((p) => {
      const loc = resolveLocationParts({
        location: p.location,
        country: p.country,
        state: p.state,
        city: p.city,
        locality: p.locality,
        area: p.area,
      });
      const key = loc.state || loc.country || "Unspecified";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([state, count]) => ({ state, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [filteredProspects]);

  // Campaign-wise performance comparison (actual records)
  const campaignPerformanceChart = useMemo(() => {
    return filteredCampaigns.slice(0, 8).map((c) => {
      const linked = state.prospects.filter(
        (p) => p.campaignId === c.id || c.leadId === p.id
      ).length;
      const cmpDrafts = state.drafts.filter((d) => {
        const lead = state.prospects.find((p) => p.id === d.prospectId);
        return (d.campaignId || lead?.campaignId) === c.id;
      });
      return {
        name: c.name.length > 18 ? `${c.name.slice(0, 17)}…` : c.name,
        leads: linked,
        generated: cmpDrafts.length,
        approved: cmpDrafts.filter(
          (d) => d.status === "Approved" || d.status === "Scheduled"
        ).length,
        sent: cmpDrafts.filter(
          (d) => d.status === "Sent (Real)" || d.status === "Sent (Demo)"
        ).length,
        failed: cmpDrafts.filter((d) => d.status === "Failed").length,
      };
    });
  }, [filteredCampaigns, state.prospects, state.drafts]);

  // Queue Funnel Chart (actual records)
  const queueFunnel = useMemo(
    () => [
      { stage: "Leads", count: filteredProspects.length },
      { stage: "Generated", count: emailStats.totalGenerated },
      { stage: "Pending", count: emailStats.pendingApproval },
      { stage: "Approved", count: emailStats.approved },
      { stage: "Sent", count: emailStats.sentTotal },
      { stage: "Failed", count: emailStats.failed },
    ],
    [filteredProspects.length, emailStats]
  );

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Analytics
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
              Live Workspace Records
            </span>
          </div>
          <p className="text-sm text-slate-500">
            Real metrics derived directly from your uploaded datasets, created leads, campaigns, and email queue. Unconfigured tracking metrics are never fabricated.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRange)}
              className="input-field !py-2 !pl-8 !text-xs w-auto"
              aria-label="Date range filter"
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>
          </div>
          <select
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
            className="input-field !py-2 !text-xs w-auto max-w-[240px]"
            aria-label="Campaign filter"
          >
            <option value="all">All Campaigns ({state.campaigns.length})</option>
            {state.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* SECTION 1: Lead Analytics */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Lead &amp; Dataset Analytics
          </h2>
          {!leadStats.hasDataset && (
            <Link
              href="/find-leads"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Upload a CSV / Excel file to populate dataset metrics
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard
            title="Uploaded Records"
            value={leadStats.totalUploadedRecords}
            subtitle={
              uploadedDataset ? uploadedDataset.fileName : "No file uploaded"
            }
            icon={UploadCloud}
            accent="blue"
          />
          <StatCard
            title="Extracted Businesses"
            value={leadStats.totalExtractedBusinesses}
            subtitle="Rows with business name"
            icon={Users}
            accent="cyan"
          />
          <StatCard
            title="Eligible Leads"
            value={leadStats.totalEligibleLeads}
            subtitle="Valid & unique rows"
            icon={CheckCircle2}
            accent="emerald"
          />
          <StatCard
            title="Created Leads"
            value={leadStats.totalCreatedLeads}
            subtitle={`${leadStats.createdFromUpload} from CSV/Excel`}
            icon={Users}
            accent="violet"
          />
          <StatCard
            title="Duplicate Records"
            value={leadStats.duplicateRecords}
            subtitle="Flagged in upload"
            icon={Copy}
            accent="amber"
          />
        </div>
      </div>

      {/* SECTION 2: Campaign & Email Queue Analytics */}
      <div className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Campaign &amp; Email Queue Analytics
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Campaigns"
            value={emailStats.totalCampaigns}
            subtitle="In selected range"
            icon={Megaphone}
            accent="blue"
          />
          <StatCard
            title="Campaign-Linked Leads"
            value={emailStats.campaignLinkedLeads}
            subtitle="Associated prospects"
            icon={Users}
            accent="indigo"
          />
          <StatCard
            title="Emails Generated"
            value={emailStats.totalGenerated}
            subtitle="Saved in unified queue"
            icon={Mail}
            accent="violet"
          />
          <StatCard
            title="Pending Approval"
            value={emailStats.pendingApproval}
            subtitle="Awaiting review"
            icon={Clock}
            accent="amber"
          />
          <StatCard
            title="Emails Approved"
            value={emailStats.approved}
            subtitle={
              emailStats.scheduled > 0
                ? `${emailStats.scheduled} scheduled`
                : "Ready to send"
            }
            icon={CheckCircle2}
            accent="cyan"
          />
          <StatCard
            title="Emails Rejected"
            value={emailStats.rejected}
            subtitle="Blocked from sending"
            icon={XCircle}
            accent="indigo"
          />
          <StatCard
            title="Emails Sent"
            value={emailStats.sentTotal}
            subtitle={`${emailStats.sentReal} real · ${emailStats.sentDemo} demo`}
            icon={Send}
            accent="emerald"
          />
          <StatCard
            title="Emails Failed"
            value={emailStats.failed}
            subtitle="SMTP errors recorded"
            icon={AlertTriangle}
            accent="amber"
          />
        </div>
      </div>

      {/* SECTION 3: Honest Performance Analytics */}
      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Performance Analytics (Tracking Transparency)
            </h2>
            <p className="text-xs text-slate-500">
              Calculated strictly from real tracking events. Unconfigured tracking metrics display <strong>Tracking N/A</strong> instead of fabricated values.
            </p>
          </div>
          <DemoBadge label="Zero Fabricated Metrics" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Delivery Rate (SMTP)
            </div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums">
              {emailStats.deliveryRate !== null
                ? `${emailStats.deliveryRate}%`
                : "N/A"}
            </div>
            <p className="text-[11px] text-slate-500">
              {emailStats.realAttempts > 0
                ? `${emailStats.sentReal} accepted of ${emailStats.realAttempts} real attempt(s).`
                : "No real SMTP send attempts yet."}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Open Rate
            </div>
            <div className="text-2xl font-bold text-slate-400">
              Tracking N/A
            </div>
            <p className="text-[11px] text-slate-500 flex items-start gap-1">
              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-slate-400" />
              No open-tracking pixel configured.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Reply Rate
            </div>
            <div className="text-2xl font-bold text-slate-400">
              Tracking N/A
            </div>
            <p className="text-[11px] text-slate-500">
              Manual CRM status count: <strong>{emailStats.manualReplied}</strong> replied.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Email Conversion Rate
            </div>
            <div className="text-2xl font-bold text-slate-400">
              Tracking N/A
            </div>
            <p className="text-[11px] text-slate-500">
              Manual CRM status count: <strong>{emailStats.manualConverted}</strong> converted.
            </p>
          </div>
        </div>
      </div>

      {/* CHARTS ROW 1: Leads by Locality + Leads by Business Category */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="card p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Leads by Locality
            </h2>
            <p className="text-xs text-slate-500">
              Top localities across {filteredProspects.length} actual prospect(s)
            </p>
          </div>
          <div className="h-[270px] w-full">
            {localityChart.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No prospects in the selected filter range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={localityChart}
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="locality" tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }} />
                  <Bar dataKey="count" name="Leads" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Leads by Business Category
            </h2>
            <p className="text-xs text-slate-500">
              Uses preserved uploaded category names when available
            </p>
          </div>
          <div className="h-[270px] w-full">
            {categoryChart.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No prospects in the selected filter range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryChart}
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="category" tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }} />
                  <Bar dataKey="count" name="Leads" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* CHARTS ROW 2: Confidence Distribution + Email Workflow Funnel */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="card p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Confidence Score Distribution
            </h2>
            <p className="text-xs text-slate-500">
              Source: {confidenceChart.sourceLabel}
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={confidenceChart.buckets}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="range" tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }} />
                <Bar dataKey="count" name="Records" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Email Queue Workflow Funnel
            </h2>
            <p className="text-xs text-slate-500">
              Actual counts from leads through approval and sending
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={queueFunnel}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="stage" width={78} tick={{ fill: "#334155", fontSize: 12, fontWeight: 500 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }} />
                <Bar dataKey="count" name="Count" fill="#4f46e5" radius={[0, 8, 8, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* CHARTS ROW 3: Location Hierarchy (State) + Domain Segregation */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="card p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Location Segregation (by State / Region)
            </h2>
            <p className="text-xs text-slate-500">
              Derived from saved Country → State → City → Locality hierarchy
            </p>
          </div>
          <div className="h-[250px] w-full">
            {stateBreakdown.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No location data in selected range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stateBreakdown}
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="state" tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }} />
                  <Bar dataKey="count" name="Leads" fill="#0284c7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Domain Segregation Breakdown
              </h2>
              <p className="text-xs text-slate-500">
                Business domains vs. free email providers, missing &amp; invalid records
              </p>
            </div>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
              {domainAnalytics.sharedDomainCount} shared domain(s)
            </span>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={domainAnalytics.chart}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="category" tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }} />
                <Bar dataKey="count" name="Count" fill="#7c3aed" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Campaign-wise Performance Comparison */}
      <div className="card p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Campaign-Wise Performance (Actual Records)
          </h2>
          <p className="text-xs text-slate-500">
            Compares linked leads, generated emails, approvals, sends, and failures per campaign
          </p>
        </div>
        <div className="h-[290px] w-full">
          {campaignPerformanceChart.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              No campaigns match the selected filters.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={campaignPerformanceChart}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="leads" name="Linked Leads" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="generated" name="Generated" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                <Bar dataKey="approved" name="Approved" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                <Bar dataKey="sent" name="Sent" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="failed" name="Failed" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
