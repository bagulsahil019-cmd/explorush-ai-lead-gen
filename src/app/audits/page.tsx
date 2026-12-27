"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Globe,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Sparkles,
  Award,
  Search,
  Info,
  ChevronDown,
  ChevronUp,
  Zap,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { cn } from "@/lib/utils";
import {
  DemoBadge,
  ScoreTierBadge,
} from "@/components/ui/Badge";
import { AuditReportView } from "@/components/audits/AuditReportView";
import { ScoreBreakdown } from "@/components/ui/ScoreGauge";
import { EmptyState } from "@/components/ui/EmptyState";

export default function WebsiteAuditsPage() {
  const router = useRouter();
  const { state, runAuditForProspect } = useApp();

  const [selectedId, setSelectedId] = useState<string>(
    () => state.prospects[0]?.id ?? ""
  );
  const [auditingId, setAuditingId] = useState<string | null>(null);
  const [auditingAll, setAuditingAll] = useState(false);
  const [viewMode, setViewMode] = useState<"audit" | "score">("audit");
  const [searchQuery, setSearchQuery] = useState("");
  const [listFilter, setListFilter] = useState<"all" | "pending" | "issues">("all");
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  const filteredProspects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.prospects.filter((p) => {
      if (listFilter === "pending" && p.audit) return false;
      if (
        listFilter === "issues" &&
        (!p.audit ||
          !p.audit.checks.some((c) => c.status === "fail"))
      ) {
        return false;
      }
      if (q) {
        const hay = `${p.businessName} ${p.website} ${p.industry}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.prospects, searchQuery, listFilter]);

  const activeProspect = useMemo(() => {
    return (
      state.prospects.find((p) => p.id === selectedId) ?? state.prospects[0]
    );
  }, [state.prospects, selectedId]);

  const stats = useMemo(() => {
    const audited = state.prospects.filter((p) => p.audit);
    const totalFails = audited.reduce(
      (s, p) =>
        s + (p.audit?.checks.filter((c) => c.status === "fail").length ?? 0),
      0
    );
    const totalWarnings = audited.reduce(
      (s, p) =>
        s + (p.audit?.checks.filter((c) => c.status === "warning").length ?? 0),
      0
    );
    const avgHealth =
      audited.length > 0
        ? Math.round(
            audited.reduce((s, p) => s + (p.audit?.overallHealth ?? 0), 0) /
              audited.length
          )
        : 0;
    return {
      auditedCount: audited.length,
      pendingCount: state.prospects.length - audited.length,
      totalFails,
      totalWarnings,
      avgHealth,
    };
  }, [state.prospects]);

  const handleRunAudit = async (id: string) => {
    setAuditingId(id);
    setSelectedId(id);
    await runAuditForProspect(id);
    setAuditingId(null);
    setViewMode("audit");
  };

  const handleAuditAllPending = async () => {
    const pending = state.prospects.filter((p) => !p.audit);
    if (pending.length === 0) return;
    setAuditingAll(true);
    for (const p of pending) {
      await runAuditForProspect(p.id);
    }
    setAuditingAll(false);
    if (pending[0]) setSelectedId(pending[0].id);
  };

  if (state.prospects.length === 0) {
    return (
      <EmptyState
        icon={Globe}
        title="No prospects available to audit"
        description="Load demo data in Settings or add a prospect in Find Leads to run simulated website audits."
        action={
          <button
            onClick={() => router.push("/settings")}
            className="btn-primary"
          >
            Go to Settings
          </button>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Website Audits &amp; Lead Scoring
            </h1>
            <DemoBadge label="Simulated Checks" />
          </div>
          <p className="text-sm text-slate-500">
            Pick a business on the left to inspect failed checks, recommendations, and its 100-point lead score.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowHowItWorks((v) => !v)}
            className="btn-secondary"
          >
            <Info className="h-4 w-4 text-blue-600" />
            How Audits Work
            {showHowItWorks ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
          {stats.pendingCount > 0 && (
            <button
              type="button"
              onClick={handleAuditAllPending}
              disabled={auditingAll}
              className="btn-primary"
            >
              <Zap className={cn("h-4 w-4", auditingAll && "animate-pulse")} />
              {auditingAll
                ? "Auditing Pending..."
                : `Audit All Pending (${stats.pendingCount})`}
            </button>
          )}
        </div>
      </div>

      {/* Collapsible How Website Audits Work Explainer */}
      {showHowItWorks && (
        <div className="card border-blue-200/80 bg-blue-50/40 p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
            <div className="rounded-xl bg-white border border-slate-200/80 p-4 space-y-2">
              <div className="font-semibold text-slate-900 text-sm">
                How It Works in This Demo (Simulated)
              </div>
              <p className="text-slate-600">
                When you click <strong>Audit Website</strong>, the client calls{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                  POST /api/audit
                </code>{" "}
                which runs our deterministic engine (<code className="font-mono text-[11px]">src/lib/auditor.ts</code>). It hashes the business ID &amp; website to produce consistent sample results across <strong>7 checks</strong>: HTTPS, Mobile Usability, Performance/LCP, SEO Metadata, Contact Form, Primary CTA, and Broken Link examples — plus actionable recommendations.
              </p>
              <p className="text-slate-500">
                No external websites are crawled in demo mode, so it works instantly and safely offline.
              </p>
            </div>
            <div className="rounded-xl bg-white border border-slate-200/80 p-4 space-y-2">
              <div className="font-semibold text-slate-900 text-sm">
                How Live Audits Work in Production
              </div>
              <ul className="space-y-1 text-slate-600 list-disc pl-4">
                <li><strong>HTTPS:</strong> Real TLS handshake &amp; redirect check.</li>
                <li><strong>Mobile &amp; Speed:</strong> Google PageSpeed Insights / Lighthouse API.</li>
                <li><strong>SEO, Form &amp; CTA:</strong> HTML parse (meta tags, H1, forms, above-the-fold buttons).</li>
                <li><strong>Broken Links:</strong> Sampling internal links for HTTP 404/500 responses.</li>
              </ul>
              <p className="text-slate-500">
                After every audit, the 100-point lead score recalculates automatically so your highest-opportunity prospects float to the top.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Summary Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-4">
          <div className="text-xs font-medium text-slate-500">
            Audited Sites
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {stats.auditedCount}
            <span className="text-sm font-medium text-slate-400">
              {" "}
              / {state.prospects.length}
            </span>
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-medium text-slate-500">
            Avg Site Health
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {stats.avgHealth}
            <span className="text-sm font-medium text-slate-400">/100</span>
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700">
            <AlertTriangle className="h-3.5 w-3.5" />
            Warnings Flagged
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
            {stats.totalWarnings}
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-rose-700">
            <XCircle className="h-3.5 w-3.5" />
            Critical Failures
          </div>
          <div className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
            {stats.totalFails}
          </div>
        </div>
      </div>

      {/* Master-Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Prospect List */}
        <div className="card lg:col-span-4 overflow-hidden">
          <div className="border-b border-slate-100 bg-slate-50/80 p-3.5 space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search businesses..."
                className="input-field !py-2 !pl-9 !text-xs"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: `All (${state.prospects.length})` },
                  { id: "pending", label: `Pending (${stats.pendingCount})` },
                  {
                    id: "issues",
                    label: `Issues (${
                      state.prospects.filter((p) =>
                        p.audit?.checks.some((c) => c.status === "fail")
                      ).length
                    })`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setListFilter(tab.id)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    listFilter === tab.id
                      ? "bg-navy-900 text-white"
                      : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
            {filteredProspects.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No businesses match this filter.
              </div>
            ) : (
              filteredProspects.map((p) => {
              const isSelected = activeProspect?.id === p.id;
              const failCount =
                p.audit?.checks.filter((c) => c.status === "fail").length ?? 0;
              return (
                <button
                  key={p.id}
                  onClick={() => setSelectedId(p.id)}
                  className={cn(
                    "w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-2",
                    isSelected
                      ? "bg-blue-50/80 border-l-2 border-l-blue-600"
                      : "hover:bg-slate-50"
                  )}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {p.businessName}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {p.website}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {p.audit ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 bg-slate-100 rounded px-1.5 py-0.5">
                          <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                          Health {p.audit.overallHealth}
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium text-amber-700 bg-amber-50 rounded px-1.5 py-0.5">
                          Pending audit
                        </span>
                      )}
                      {failCount > 0 && (
                        <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 rounded px-1.5 py-0.5">
                          {failCount} fail
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-xs font-bold text-slate-900 tabular-nums">
                      {p.score.total}
                    </div>
                    <div className="text-[10px] text-slate-400">score</div>
                  </div>
                </button>
              );
              })
            )}
          </div>
        </div>

        {/* Active Report Panel */}
        <div className="card lg:col-span-8 p-6 space-y-5">
          {activeProspect && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h2 className="text-lg font-bold text-slate-900">
                      {activeProspect.businessName}
                    </h2>
                    <ScoreTierBadge
                      tier={activeProspect.score.tier}
                      score={activeProspect.score.total}
                    />
                  </div>
                  <p className="text-xs text-slate-500">
                    {activeProspect.industry} · {activeProspect.location} ·{" "}
                    <span className="text-blue-600">{activeProspect.website}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => handleRunAudit(activeProspect.id)}
                    disabled={auditingId === activeProspect.id}
                    className="btn-secondary !py-2 !text-xs"
                  >
                    <RefreshCw
                      className={cn(
                        "h-3.5 w-3.5",
                        auditingId === activeProspect.id && "animate-spin"
                      )}
                    />
                    {auditingId === activeProspect.id
                      ? "Running..."
                      : activeProspect.audit
                      ? "Re-run Audit"
                      : "Audit Website"}
                  </button>
                  <button
                    onClick={() =>
                      router.push(
                        `/email-generator?prospectId=${activeProspect.id}`
                      )
                    }
                    className="btn-primary !py-2 !text-xs"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Draft Email
                  </button>
                </div>
              </div>

              {/* View Toggle */}
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                <button
                  onClick={() => setViewMode("audit")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-all",
                    viewMode === "audit"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <Globe className="h-3.5 w-3.5" />
                  Website Audit Report
                </button>
                <button
                  onClick={() => setViewMode("score")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-all",
                    viewMode === "score"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <Award className="h-3.5 w-3.5" />
                  AI Lead Score ({activeProspect.score.total}/100)
                </button>
              </div>

              {viewMode === "audit" ? (
                activeProspect.audit ? (
                  <AuditReportView audit={activeProspect.audit} />
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-10 text-center">
                    <Globe className="mx-auto h-10 w-10 text-slate-400 mb-3" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Ready to audit {activeProspect.businessName}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                      Click &ldquo;Audit Website&rdquo; to generate a simulated diagnostic report covering HTTPS, mobile friendliness, performance, SEO metadata, contact form, CTAs, and broken links.
                    </p>
                    <button
                      onClick={() => handleRunAudit(activeProspect.id)}
                      disabled={auditingId === activeProspect.id}
                      className="btn-primary mt-4"
                    >
                      <RefreshCw
                        className={cn(
                          "h-4 w-4",
                          auditingId === activeProspect.id && "animate-spin"
                        )}
                      />
                      Audit Website (Simulated)
                    </button>
                  </div>
                )
              ) : (
                <ScoreBreakdown score={activeProspect.score} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
