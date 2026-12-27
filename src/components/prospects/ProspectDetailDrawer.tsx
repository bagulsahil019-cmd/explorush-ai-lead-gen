"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Globe,
  Mail,
  Phone,
  MapPin,
  Building2,
  Megaphone,
  RefreshCw,
  Send,
  StickyNote,
  ExternalLink,
  CheckCircle2,
  Clock,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  ALL_LEAD_STATUSES,
  cn,
  formatRelativeTime,
} from "@/lib/utils";
import {
  domainClassificationLabel,
  resolveDomainInfo,
  resolveLocationParts,
} from "@/lib/segregation";
import type { LeadStatus } from "@/types";
import {
  DemoBadge,
  DraftStatusBadge,
  LeadStatusBadge,
  ScoreTierBadge,
} from "@/components/ui/Badge";
import { ScoreBreakdown } from "@/components/ui/ScoreGauge";
import { AuditReportView } from "@/components/audits/AuditReportView";

type DrawerTab = "overview" | "emails" | "timeline" | "score" | "audit" | "notes";

export function ProspectDetailDrawer() {
  const router = useRouter();
  const {
    state,
    selectedProspectId,
    setSelectedProspectId,
    updateProspectStatus,
    addProspectNote,
    runAuditForProspect,
    createCampaignForLead,
  } = useApp();

  const [tab, setTab] = useState<DrawerTab>("overview");
  const [noteInput, setNoteInput] = useState("");
  const [auditing, setAuditing] = useState(false);

  const prospect = state.prospects.find((p) => p.id === selectedProspectId);
  const prospectLoc = useMemo(
    () =>
      prospect
        ? resolveLocationParts({
            location: prospect.location,
            country: prospect.country,
            state: prospect.state,
            city: prospect.city,
            locality: prospect.locality,
            area: prospect.area,
          })
        : null,
    [prospect]
  );
  const prospectDom = useMemo(
    () =>
      prospect
        ? resolveDomainInfo(prospect.website || "", prospect.contactEmail || "")
        : null,
    [prospect]
  );

  const prospectDrafts = useMemo(() => {
    if (!prospect) return [];
    return state.drafts
      .filter((d) => d.prospectId === prospect.id)
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
  }, [state.drafts, prospect]);

  const linkedCampaigns = useMemo(() => {
    if (!prospect) return [];
    const ids = new Set<string>();
    if (prospect.campaignId) ids.add(prospect.campaignId);
    state.campaigns.forEach((c) => {
      if (c.leadId === prospect.id) ids.add(c.id);
    });
    prospectDrafts.forEach((d) => {
      if (d.campaignId) ids.add(d.campaignId);
    });
    return state.campaigns.filter((c) => ids.has(c.id));
  }, [state.campaigns, prospect, prospectDrafts]);

  const campaignNameMap = useMemo(() => {
    const map = new Map<string, string>();
    state.campaigns.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [state.campaigns]);

  const timelineEvents = useMemo(() => {
    if (!prospect) return [];
    const events: Array<{
      id: string;
      kind: "lead" | "campaign" | "audit" | "email" | "note" | "activity";
      title: string;
      detail: string;
      timestamp: string;
    }> = [];

    events.push({
      id: `lead_${prospect.id}`,
      kind: "lead",
      title: prospect.isUploadedLead
        ? "Lead created from uploaded dataset"
        : "Lead added to workspace",
      detail: prospect.sourceDatasetName
        ? `Source: ${prospect.sourceDatasetName}`
        : `${prospect.businessCategory || prospect.industry} · ${prospect.location || "No locality"}`,
      timestamp: prospect.addedAt,
    });

    linkedCampaigns.forEach((c) => {
      events.push({
        id: `cmp_${c.id}`,
        kind: "campaign",
        title: `Campaign linked: ${c.name}`,
        detail: `${c.targetService} · Status: ${c.status}`,
        timestamp: c.createdAt,
      });
    });

    if (prospect.audit) {
      events.push({
        id: `aud_${prospect.audit.id}`,
        kind: "audit",
        title: `Simulated website audit (${prospect.audit.overallHealth}/100 health)`,
        detail: prospect.audit.summary,
        timestamp: prospect.audit.auditedAt,
      });
    }

    prospectDrafts.forEach((d) => {
      const cmpName = d.campaignId ? campaignNameMap.get(d.campaignId) : undefined;
      events.push({
        id: `drf_create_${d.id}`,
        kind: "email",
        title: `Email generated — ${d.status}`,
        detail: `Subject: "${d.subject}"${cmpName ? ` · Campaign: ${cmpName}` : ""}`,
        timestamp: d.createdAt,
      });
      if (d.approvedAt) {
        events.push({
          id: `drf_app_${d.id}`,
          kind: "email",
          title: "Email approved",
          detail: `Approved "${d.subject}" for sending.`,
          timestamp: d.approvedAt,
        });
      }
      if (d.sentAt) {
        events.push({
          id: `drf_sent_${d.id}`,
          kind: "email",
          title: d.status === "Sent (Real)" ? "Real email sent (SMTP)" : "Email sent (Demo)",
          detail: `To: ${d.recipientEmail} · "${d.subject}"`,
          timestamp: d.sentAt,
        });
      }
      if (d.failedAt) {
        events.push({
          id: `drf_fail_${d.id}`,
          kind: "email",
          title: "Email send failed",
          detail: d.failureReason || "SMTP delivery failed.",
          timestamp: d.failedAt,
        });
      }
    });

    prospect.notes.forEach((n) => {
      events.push({
        id: `note_${n.id}`,
        kind: "note",
        title: `Note by ${n.author}`,
        detail: n.text,
        timestamp: n.createdAt,
      });
    });

    state.activities
      .filter((a) => a.prospectId === prospect.id)
      .forEach((a) => {
        if (
          a.type === "status_changed" ||
          a.type === "score_updated"
        ) {
          events.push({
            id: `act_${a.id}`,
            kind: "activity",
            title: a.title,
            detail: a.description,
            timestamp: a.timestamp,
          });
        }
      });

    return events.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [prospect, linkedCampaigns, prospectDrafts, campaignNameMap, state.activities]);

  useEffect(() => {
    setTab("overview");
    setNoteInput("");
  }, [selectedProspectId]);

  useEffect(() => {
    if (!selectedProspectId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedProspectId(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selectedProspectId, setSelectedProspectId]);

  if (!prospect) return null;

  const handleAudit = async () => {
    setAuditing(true);
    await runAuditForProspect(prospect.id);
    setAuditing(false);
    setTab("audit");
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    addProspectNote(prospect.id, noteInput);
    setNoteInput("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`${prospect.businessName} details`}
    >
      <div
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
        onClick={() => setSelectedProspectId(null)}
      />
      <div className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl animate-slide-in-right">
        {/* Header */}
        <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <LeadStatusBadge status={prospect.status} />
                <ScoreTierBadge
                  tier={prospect.score.tier}
                  score={prospect.score.total}
                />
                <DemoBadge label="Demo Record" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 truncate">
                {prospect.businessName}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>{prospect.industry}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {prospect.location}
                </span>
              </p>
            </div>
            <button
              onClick={() => setSelectedProspectId(null)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              aria-label="Close details drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Quick Actions */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              onClick={handleAudit}
              disabled={auditing}
              className="btn-secondary !py-2 !px-3 !text-xs"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", auditing && "animate-spin")}
              />
              {auditing
                ? "Running Audit..."
                : prospect.audit
                ? "Re-run Simulated Audit"
                : "Audit Website"}
            </button>
            <button
              onClick={() => {
                const cmp = createCampaignForLead(prospect.id);
                setSelectedProspectId(null);
                if (cmp) {
                  router.push(
                    `/email-generator?campaignId=${encodeURIComponent(
                      cmp.id
                    )}&prospectId=${encodeURIComponent(prospect.id)}`
                  );
                }
              }}
              className="btn-primary !py-2 !px-3 !text-xs"
            >
              <Megaphone className="h-3.5 w-3.5" />
              Create Campaign
            </button>
          </div>

          {/* Tabs */}
          <div className="mt-4 flex gap-1 border-b border-slate-200 -mb-5 overflow-x-auto">
            {(
              [
                { id: "overview", label: "Overview" },
                { id: "emails", label: `Email History (${prospectDrafts.length})` },
                { id: "timeline", label: `Timeline (${timelineEvents.length})` },
                { id: "score", label: `Score (${prospect.score.total})` },
                {
                  id: "audit",
                  label: prospect.audit ? "Audit" : "Audit (Pending)",
                },
                { id: "notes", label: `Notes (${prospect.notes.length})` },
              ] as Array<{ id: DrawerTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap",
                  tab === t.id
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {tab === "overview" && (
            <>
              {/* Status Selector */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <label className="label-text">Pipeline Status</label>
                <select
                  value={prospect.status}
                  onChange={(e) =>
                    updateProspectStatus(prospect.id, e.target.value as LeadStatus)
                  }
                  className="input-field"
                >
                  {ALL_LEAD_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div>
                <h4 className="label-text">Business Summary</h4>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {prospect.description}
                </p>
              </div>

              {/* Contact Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Location Hierarchy
                  </div>
                  <div className="text-xs font-medium text-slate-800">
                    {prospectLoc
                      ? [
                          prospectLoc.country,
                          prospectLoc.state,
                          prospectLoc.city,
                          prospectLoc.locality,
                          prospectLoc.area,
                        ]
                          .filter(Boolean)
                          .join(" → ") || prospect.location || "Not provided"
                      : prospect.location || "Not provided"}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Domain Classification
                  </div>
                  {prospectDom && (
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Web:</span>
                        <span className="font-medium text-slate-800 truncate">
                          {prospectDom.websiteDomain ||
                            domainClassificationLabel(
                              prospectDom.websiteClassification
                            )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Email:</span>
                        <span className="font-medium text-slate-800 truncate">
                          {prospectDom.emailDomain
                            ? `${prospectDom.emailDomain} (${domainClassificationLabel(
                                prospectDom.emailClassification
                              )})`
                            : domainClassificationLabel(
                                prospectDom.emailClassification
                              )}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Primary Contact
                  </div>
                  <div className="text-sm font-semibold text-slate-900">
                    {prospect.contactName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {prospect.contactRole}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Contact Email
                    </span>
                    <DemoBadge label="Demo" />
                  </div>
                  <div className="flex items-center gap-1.5 text-sm font-medium text-slate-800 break-all">
                    <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    {prospect.contactEmail}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Website
                  </div>
                  <div className="flex items-center gap-1.5 text-sm font-medium text-blue-600 break-all">
                    <Globe className="h-3.5 w-3.5 shrink-0" />
                    <span>{prospect.website}</span>
                    <ExternalLink className="h-3 w-3 opacity-60 shrink-0" />
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Phone &amp; Size
                  </div>
                  <div className="flex items-center gap-1.5 text-sm text-slate-800">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {prospect.phone}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                    <Building2 className="h-3 w-3 text-slate-400" />
                    {prospect.companySize}
                  </div>
                </div>
              </div>

              {/* Signals */}
              <div>
                <h4 className="label-text">Observed Demo Signals</h4>
                <div className="space-y-2">
                  {prospect.signals.map((sig, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 rounded-xl bg-blue-50/60 border border-blue-100 px-3.5 py-2.5 text-xs text-slate-700"
                    >
                      <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                      <span>{sig}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-violet-200/70 bg-violet-50/50 p-4 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-violet-700">
                  Associated Campaigns ({linkedCampaigns.length})
                </div>
                {linkedCampaigns.length === 0 ? (
                  <p className="text-xs text-slate-600">
                    No campaign connected yet. Click <strong>Create Campaign</strong> above to link Explorush and draft outreach.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {linkedCampaigns.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white border border-violet-100 px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            {c.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {c.businessCategory || c.industry} · {c.location} ·{" "}
                            {c.status}
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setSelectedProspectId(null);
                            router.push(
                              `/email-generator?campaignId=${encodeURIComponent(
                                c.id
                              )}&prospectId=${encodeURIComponent(prospect.id)}`
                            );
                          }}
                          className="text-violet-700 font-semibold hover:text-violet-900 inline-flex items-center gap-1"
                        >
                          Open Generator
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "emails" && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-500">
                  All email activity pulled live from the unified queue (no duplicates).
                </span>
                <button
                  onClick={() => {
                    setSelectedProspectId(null);
                    router.push("/approvals");
                  }}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                >
                  Open Approval Queue
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              {prospectDrafts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                  <Mail className="mx-auto h-7 w-7 text-slate-300 mb-2" />
                  No emails generated or queued for {prospect.businessName} yet.
                </div>
              ) : (
                prospectDrafts.map((d) => {
                  const cmpName = d.campaignId
                    ? campaignNameMap.get(d.campaignId)
                    : undefined;
                  return (
                    <div
                      key={d.id}
                      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                    >
                      <div className="border-b border-slate-100 bg-slate-50/75 px-4 py-3 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {d.subject}
                          </span>
                          <DraftStatusBadge status={d.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                          <span>
                            To:{" "}
                            <strong className="text-slate-700">
                              {d.recipientEmail || "Not provided"}
                            </strong>
                          </span>
                          {cmpName && (
                            <span className="text-violet-700 font-medium">
                              Campaign: {cmpName}
                            </span>
                          )}
                          <span>{new Date(d.updatedAt).toLocaleString()}</span>
                        </div>
                      </div>
                      <div className="px-4 py-3 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap max-h-56 overflow-y-auto">
                        {d.body}
                      </div>
                      {d.status === "Failed" && d.failureReason && (
                        <div className="flex items-start gap-2 border-t border-rose-100 bg-rose-50 px-4 py-2 text-[11px] text-rose-800">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span>{d.failureReason}</span>
                        </div>
                      )}
                      {d.messageId && (
                        <div className="border-t border-emerald-100 bg-emerald-50/70 px-4 py-2 text-[11px] font-mono text-emerald-800 break-all">
                          Message ID: {d.messageId}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === "timeline" && (
            <div className="space-y-3">
              {timelineEvents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                  No timeline events recorded yet.
                </div>
              ) : (
                <div className="relative pl-5 space-y-4 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                  {timelineEvents.map((ev) => {
                    const dotColor =
                      ev.kind === "email"
                        ? "bg-violet-600"
                        : ev.kind === "campaign"
                        ? "bg-blue-600"
                        : ev.kind === "audit"
                        ? "bg-sky-500"
                        : ev.kind === "note"
                        ? "bg-amber-500"
                        : "bg-slate-400";
                    return (
                      <div key={ev.id} className="relative">
                        <span
                          className={cn(
                            "absolute -left-5 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white shadow-sm",
                            dotColor
                          )}
                        />
                        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900">
                              {ev.title}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                              <Clock className="h-3 w-3" />
                              {new Date(ev.timestamp).toLocaleString()}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600 leading-snug whitespace-pre-wrap">
                            {ev.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === "score" && <ScoreBreakdown score={prospect.score} />}

          {tab === "audit" &&
            (prospect.audit ? (
              <AuditReportView audit={prospect.audit} />
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                <Globe className="mx-auto h-9 w-9 text-slate-400 mb-3" />
                <h4 className="text-sm font-semibold text-slate-900">
                  No website audit run yet
                </h4>
                <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
                  Run a simulated website audit to check HTTPS, mobile friendliness, performance, SEO metadata, contact forms, CTAs, and broken link examples.
                </p>
                <button
                  onClick={handleAudit}
                  disabled={auditing}
                  className="btn-primary mt-4"
                >
                  <RefreshCw
                    className={cn("h-4 w-4", auditing && "animate-spin")}
                  />
                  {auditing ? "Running Audit..." : "Audit Website (Simulated)"}
                </button>
              </div>
            ))}

          {tab === "notes" && (
            <div className="space-y-4">
              <form onSubmit={handleAddNote} className="space-y-2.5">
                <label className="label-text">Add Internal Note</label>
                <textarea
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  rows={3}
                  placeholder="Record call insights, follow-up context, or objection notes..."
                  className="input-field resize-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!noteInput.trim()}
                    className="btn-primary !py-2 !text-xs"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Save Note
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                {prospect.notes.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                    <StickyNote className="mx-auto h-6 w-6 text-slate-300 mb-2" />
                    No notes recorded for {prospect.businessName} yet.
                  </div>
                ) : (
                  prospect.notes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                    >
                      <p className="text-sm text-slate-800 whitespace-pre-wrap">
                        {n.text}
                      </p>
                      <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
                        <span className="font-medium text-slate-600">
                          {n.author}
                        </span>
                        <span>·</span>
                        <span>{formatRelativeTime(n.createdAt)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
