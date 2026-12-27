"use client";

import type { WebsiteAudit } from "@/types";
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  FlaskConical,
  Link2Off,
  Lightbulb,
  ShieldCheck,
  Smartphone,
  Gauge,
  Search,
  MessageSquare,
  MousePointerClick,
} from "lucide-react";
import { cn, formatShortDate } from "@/lib/utils";
import { ScoreRing } from "@/components/ui/ScoreGauge";

export function AuditReportView({ audit }: { audit: WebsiteAudit }) {
  const passed = audit.checks.filter((c) => c.status === "pass");
  const warnings = audit.checks.filter((c) => c.status === "warning");
  const failed = audit.checks.filter((c) => c.status === "fail");

  const metrics = [
    {
      label: "HTTPS Status",
      value: audit.httpsEnabled ? "Secure" : "Missing",
      ok: audit.httpsEnabled,
      icon: ShieldCheck,
    },
    {
      label: "Mobile Score",
      value: `${audit.mobileFriendlyScore}/100`,
      ok: audit.mobileFriendlyScore >= 75,
      icon: Smartphone,
    },
    {
      label: "Performance",
      value: `${audit.performanceScore}/100`,
      sub: `${audit.loadTimeSeconds}s LCP`,
      ok: audit.performanceScore >= 70,
      icon: Gauge,
    },
    {
      label: "SEO Metadata",
      value: `${audit.seoScore}/100`,
      sub: audit.metaDescriptionPresent ? "Meta OK" : "No meta",
      ok: audit.seoScore >= 70 && audit.metaDescriptionPresent,
      icon: Search,
    },
    {
      label: "Contact Form",
      value: audit.hasContactForm ? "Found" : "Missing",
      ok: audit.hasContactForm,
      icon: MessageSquare,
    },
    {
      label: "Primary CTA",
      value: audit.hasClearCta ? "Clear" : "Weak",
      ok: audit.hasClearCta,
      icon: MousePointerClick,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Simulated Disclaimer Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900">
        <FlaskConical className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
        <div>
          <span className="font-semibold">Simulated Audit (Demo Data):</span>{" "}
          These checks are deterministically generated sample results for demonstration — not a live website crawl. Last generated {formatShortDate(audit.auditedAt)}.
        </div>
      </div>

      {/* Health Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
        <ScoreRing score={audit.overallHealth} size={96} strokeWidth={8} label="Health" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-900">{audit.summary}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {passed.length} Passed
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
              <AlertTriangle className="h-3.5 w-3.5" />
              {warnings.length} Warnings
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
              <XCircle className="h-3.5 w-3.5" />
              {failed.length} Failed
            </span>
          </div>
        </div>
      </div>

      {/* Quick Metric Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.label}
              className="rounded-xl border border-slate-200/80 bg-white p-3.5"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[11px] font-medium text-slate-500">
                  {m.label}
                </span>
                <Icon
                  className={cn(
                    "h-4 w-4",
                    m.ok ? "text-emerald-500" : "text-rose-500"
                  )}
                />
              </div>
              <div className="text-sm font-bold text-slate-900">{m.value}</div>
              {m.sub && (
                <div className="text-[11px] text-slate-400 mt-0.5">{m.sub}</div>
              )}
            </div>
          );
        })}
      </div>

      {/* Grouped Check Lists (Fix First -> Review -> Passed) */}
      <div className="space-y-4">
        {[
          {
            title: "Critical Issues — Fix First",
            items: failed,
            icon: XCircle,
            headerColor: "text-rose-700",
            iconColor: "text-rose-500",
            borderColor: "border-rose-200/80",
            pillClass: "bg-rose-50 text-rose-700",
          },
          {
            title: "Warnings — Worth Reviewing",
            items: warnings,
            icon: AlertTriangle,
            headerColor: "text-amber-700",
            iconColor: "text-amber-500",
            borderColor: "border-amber-200/80",
            pillClass: "bg-amber-50 text-amber-700",
          },
          {
            title: "Passed Checks",
            items: passed,
            icon: CheckCircle2,
            headerColor: "text-emerald-700",
            iconColor: "text-emerald-500",
            borderColor: "border-emerald-200/70",
            pillClass: "bg-emerald-50 text-emerald-700",
          },
        ]
          .filter((group) => group.items.length > 0)
          .map((group) => {
            const Icon = group.icon;
            return (
              <div key={group.title} className="space-y-2">
                <h4
                  className={cn(
                    "flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider",
                    group.headerColor
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {group.title} ({group.items.length})
                </h4>
                <div
                  className={cn(
                    "divide-y divide-slate-100 rounded-xl border bg-white overflow-hidden",
                    group.borderColor
                  )}
                >
                  {group.items.map((check) => (
                    <div
                      key={check.id}
                      className="flex items-start gap-3 p-3.5 hover:bg-slate-50/70 transition-colors"
                    >
                      <Icon
                        className={cn(
                          "h-[18px] w-[18px] shrink-0 mt-0.5",
                          group.iconColor
                        )}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {check.label}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                              group.pillClass
                            )}
                          >
                            {check.value}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                          {check.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
      </div>

      {/* Broken Link Examples */}
      {audit.brokenLinks.length > 0 && (
        <div className="space-y-2.5">
          <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Link2Off className="h-3.5 w-3.5 text-rose-500" />
            Broken Link Examples (Simulated)
          </h4>
          <div className="rounded-xl border border-rose-200/70 bg-rose-50/50 divide-y divide-rose-100">
            {audit.brokenLinks.map((bl, idx) => (
              <div
                key={idx}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
              >
                <span className="font-mono text-rose-900 break-all">
                  {bl.url}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-slate-500">Found on {bl.foundOn}</span>
                  <span className="rounded bg-rose-100 px-1.5 py-0.5 font-semibold text-rose-700">
                    HTTP {bl.statusCode}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actionable Recommendations */}
      <div className="space-y-2.5">
        <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <Lightbulb className="h-3.5 w-3.5 text-violet-600" />
          Actionable Recommendations
        </h4>
        <div className="grid gap-2.5">
          {audit.recommendations.map((rec) => (
            <div
              key={rec.id}
              className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {rec.title}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      rec.priority === "High" && "bg-rose-50 text-rose-700",
                      rec.priority === "Medium" && "bg-amber-50 text-amber-700",
                      rec.priority === "Low" && "bg-slate-100 text-slate-600"
                    )}
                  >
                    {rec.priority} Priority
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{rec.impact}</p>
              </div>
              <div className="shrink-0 flex flex-row sm:flex-col items-end gap-1">
                <span className="rounded-lg bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 ring-1 ring-inset ring-violet-200/70">
                  {rec.suggestedService}
                </span>
                <span className="text-[10px] text-slate-400">
                  Effort: {rec.effort}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
