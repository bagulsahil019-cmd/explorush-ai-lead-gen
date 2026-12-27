"use client";

import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckSquare,
  Check,
  X,
  Edit3,
  RefreshCw,
  Send,
  Trash2,
  Eye,
  Sparkles,
  Loader2,
  ShieldAlert,
  CalendarClock,
  AlertCircle,
  Clock,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { cn, formatRelativeTime, formatShortDate } from "@/lib/utils";
import type { EmailDraft, TargetService } from "@/types";
import {
  AiSourceBadge,
  DemoBadge,
  DraftStatusBadge,
} from "@/components/ui/Badge";
import { EmailPreviewCard } from "@/components/emails/EmailPreviewCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";

type QueueFilter =
  | "All"
  | "Pending Approval"
  | "Approved"
  | "Rejected"
  | "Scheduled"
  | "Sent"
  | "Failed";

function matchesQueueFilter(draft: EmailDraft, filter: QueueFilter): boolean {
  if (filter === "All") return true;
  if (filter === "Pending Approval") {
    return draft.status === "Pending Approval" || draft.status === "Draft";
  }
  if (filter === "Sent") {
    return draft.status === "Sent (Real)" || draft.status === "Sent (Demo)";
  }
  return draft.status === filter;
}

export default function ApprovalQueuePage() {
  const router = useRouter();
  const {
    state,
    aiStatus,
    updateEmailDraft,
    approveDraft,
    rejectDraft,
    scheduleDraft,
    simulateSendDraft,
    sendRealEmailDraft,
    deleteDraft,
    pushToast,
  } = useApp();

  const [filter, setFilter] = useState<QueueFilter>("All");
  const [selectedId, setSelectedId] = useState<string>(
    () => state.drafts[0]?.id ?? ""
  );
  const [editing, setEditing] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [sendingReal, setSendingReal] = useState(false);
  const [confirmRealOpen, setConfirmRealOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleValue, setScheduleValue] = useState(() => {
    const d = new Date(Date.now() + 2 * 3600 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [realSendResult, setRealSendResult] = useState<{
    ok: boolean;
    error?: string;
    messageId?: string;
    response?: string;
    to?: string;
  } | null>(null);
  const sendingRef = useRef(false);

  const [editForm, setEditForm] = useState({
    senderEmail: "",
    recipientEmail: "",
    subject: "",
    body: "",
    identifiedOpportunity: "",
    suggestedService: "Website Redesign" as TargetService,
    callToAction: "",
  });

  const campaignNameMap = useMemo(() => {
    const map = new Map<string, string>();
    state.campaigns.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [state.campaigns]);

  const getCampaignName = (draft: EmailDraft): string => {
    if (draft.campaignId && campaignNameMap.has(draft.campaignId)) {
      return campaignNameMap.get(draft.campaignId) ?? "Unassigned";
    }
    const lead = state.prospects.find((p) => p.id === draft.prospectId);
    if (lead?.campaignId && campaignNameMap.has(lead.campaignId)) {
      return campaignNameMap.get(lead.campaignId) ?? "Unassigned";
    }
    return "Unassigned";
  };

  const filteredDrafts = useMemo(() => {
    return state.drafts.filter((d) => matchesQueueFilter(d, filter));
  }, [state.drafts, filter]);

  const activeDraft: EmailDraft | undefined = useMemo(() => {
    return (
      filteredDrafts.find((d) => d.id === selectedId) ?? filteredDrafts[0]
    );
  }, [filteredDrafts, selectedId]);

  const counts = useMemo<Record<QueueFilter, number>>(() => {
    return {
      All: state.drafts.length,
      "Pending Approval": state.drafts.filter((d) =>
        matchesQueueFilter(d, "Pending Approval")
      ).length,
      Approved: state.drafts.filter((d) => d.status === "Approved").length,
      Rejected: state.drafts.filter((d) => d.status === "Rejected").length,
      Scheduled: state.drafts.filter((d) => d.status === "Scheduled").length,
      Sent: state.drafts.filter((d) => matchesQueueFilter(d, "Sent")).length,
      Failed: state.drafts.filter((d) => d.status === "Failed").length,
    };
  }, [state.drafts]);

  const startEdit = (draft: EmailDraft) => {
    setEditForm({
      senderEmail: draft.senderEmail || state.settings.senderEmail,
      recipientEmail: draft.recipientEmail,
      subject: draft.subject,
      body: draft.body,
      identifiedOpportunity: draft.identifiedOpportunity,
      suggestedService: draft.suggestedService,
      callToAction: draft.callToAction,
    });
    setEditing(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDraft) return;
    updateEmailDraft(activeDraft.id, editForm, true);
    setEditing(false);
  };

  const handleRegenerate = async () => {
    if (!activeDraft) return;
    const prospect = state.prospects.find(
      (p) => p.id === activeDraft.prospectId
    );
    if (!prospect) {
      pushToast("Prospect not found", "Cannot regenerate draft.", "error");
      return;
    }
    setRegenerating(true);
    try {
      const res = await fetch("/api/generate-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prospect,
          tone: activeDraft.tone,
          senderName: state.settings.senderName,
          senderRole: state.settings.senderRole,
          senderCompany: state.settings.senderCompany,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to regenerate.");
      updateEmailDraft(
        activeDraft.id,
        {
          subject: data.subject,
          body: data.body,
          identifiedOpportunity: data.identifiedOpportunity,
          suggestedService: data.suggestedService,
          callToAction: data.callToAction,
          source: data.source,
          model: data.model,
          warning: data.warning,
        },
        true
      );
      setEditing(false);
    } catch (err) {
      pushToast(
        "Regeneration failed",
        err instanceof Error ? err.message : "Error calling API.",
        "error"
      );
    } finally {
      setRegenerating(false);
    }
  };

  const canEnterSending = (draft: EmailDraft) =>
    draft.status === "Approved" ||
    draft.status === "Scheduled" ||
    draft.status === "Failed";

  const isAlreadySent = (draft: EmailDraft) =>
    draft.status === "Sent (Real)" || draft.status === "Sent (Demo)";

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Email Approval Queue
            </h1>
            {aiStatus.smtpConfigured ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 whitespace-nowrap">
                SMTP Real Send Ready
              </span>
            ) : (
              <DemoBadge label="Simulate Only (SMTP Unset)" />
            )}
          </div>
          <p className="text-sm text-slate-500">
            Emails stay <strong>Pending Approval</strong> until reviewed. Only approved emails can be scheduled or sent. Synchronized with Campaigns &amp; Prospects.
          </p>
        </div>
        <button
          onClick={() => router.push("/email-generator")}
          className="btn-primary"
        >
          <Sparkles className="h-4 w-4" />
          New AI Draft
        </button>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            "All",
            "Pending Approval",
            "Approved",
            "Rejected",
            "Scheduled",
            "Sent",
            "Failed",
          ] as QueueFilter[]
        ).map((tab) => {
          const active = filter === tab;
          return (
            <button
              key={tab}
              onClick={() => {
                setFilter(tab);
                setEditing(false);
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium border transition-all",
                active
                  ? "bg-navy-900 text-white border-navy-900 shadow-sm"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              )}
            >
              <span>{tab}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                  active
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-500"
                )}
              >
                {counts[tab]}
              </span>
            </button>
          );
        })}
      </div>

      {filteredDrafts.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={`No ${filter === "All" ? "" : filter.toLowerCase() + " "}emails in queue`}
          description="Generate a personalised outreach email in the AI Email Generator and click Add to Queue to review it here."
          action={
            <button
              onClick={() => router.push("/email-generator")}
              className="btn-primary"
            >
              <Sparkles className="h-4 w-4" />
              Open AI Email Generator
            </button>
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Synchronized Queue Summary Table */}
          <div className="card overflow-hidden">
            <div className="max-h-[280px] overflow-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-sm text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 whitespace-nowrap">Business Name</th>
                    <th className="px-4 py-3 whitespace-nowrap">Recipient</th>
                    <th className="px-4 py-3 whitespace-nowrap">Campaign</th>
                    <th className="px-4 py-3 whitespace-nowrap">Subject</th>
                    <th className="px-4 py-3 whitespace-nowrap">Created</th>
                    <th className="px-4 py-3 whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredDrafts.map((d) => {
                    const isSelected = activeDraft?.id === d.id;
                    return (
                      <tr
                        key={d.id}
                        onClick={() => {
                          setSelectedId(d.id);
                          setEditing(false);
                        }}
                        className={cn(
                          "cursor-pointer transition-colors",
                          isSelected
                            ? "bg-blue-50/80"
                            : "hover:bg-slate-50/80"
                        )}
                      >
                        <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                          {d.prospectName}
                        </td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                          {d.recipientEmail || (
                            <span className="italic text-slate-400">
                              Not provided
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-violet-700 font-medium whitespace-nowrap max-w-[200px] truncate">
                          {getCampaignName(d)}
                        </td>
                        <td className="px-4 py-3 text-slate-700 max-w-[260px] truncate">
                          {d.subject}
                        </td>
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                          {formatShortDate(d.createdAt)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <DraftStatusBadge status={d.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Active Draft Detail, Review & Sending Panel */}
          {activeDraft && (
            <div className="space-y-4">
              {/* Action Toolbar */}
              <div className="card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {activeDraft.prospectName}
                    </span>
                    <DraftStatusBadge status={activeDraft.status} />
                    <AiSourceBadge source={activeDraft.source} />
                    <span className="text-[11px] text-slate-400">
                      v{activeDraft.version}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Created {formatRelativeTime(activeDraft.createdAt)}
                    </span>
                    {activeDraft.approvedAt && (
                      <span>
                        · Approved {formatShortDate(activeDraft.approvedAt)}
                      </span>
                    )}
                    {activeDraft.scheduledFor && (
                      <span className="text-indigo-700 font-medium">
                        · Scheduled:{" "}
                        {new Date(activeDraft.scheduledFor).toLocaleString()}
                      </span>
                    )}
                    {activeDraft.sentAt && (
                      <span className="text-emerald-700 font-medium">
                        · Sent {new Date(activeDraft.sentAt).toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() =>
                      editing ? setEditing(false) : startEdit(activeDraft)
                    }
                    disabled={isAlreadySent(activeDraft)}
                    className="btn-secondary !py-1.5 !px-3 !text-xs"
                  >
                    {editing ? (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        View Email
                      </>
                    ) : (
                      <>
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit Email
                      </>
                    )}
                  </button>

                  <button
                    onClick={handleRegenerate}
                    disabled={regenerating || isAlreadySent(activeDraft)}
                    className="btn-secondary !py-1.5 !px-3 !text-xs"
                  >
                    {regenerating ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    Regenerate
                  </button>

                  {!isAlreadySent(activeDraft) &&
                    activeDraft.status !== "Approved" && (
                      <button
                        onClick={() => approveDraft(activeDraft.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                    )}

                  {!isAlreadySent(activeDraft) &&
                    activeDraft.status !== "Rejected" && (
                      <button
                        onClick={() => rejectDraft(activeDraft.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    )}

                  {canEnterSending(activeDraft) && (
                    <>
                      <button
                        onClick={() => setScheduleOpen(true)}
                        className="btn-secondary !py-1.5 !px-3 !text-xs"
                      >
                        <CalendarClock className="h-3.5 w-3.5 text-indigo-600" />
                        {activeDraft.status === "Scheduled"
                          ? "Reschedule"
                          : "Schedule"}
                      </button>
                      <button
                        onClick={() => simulateSendDraft(activeDraft.id)}
                        className="btn-secondary !py-1.5 !px-3 !text-xs"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Simulate Send
                      </button>
                      <button
                        onClick={() => {
                          setRealSendResult(null);
                          setConfirmRealOpen(true);
                        }}
                        className="btn-primary !py-1.5 !px-3.5 !text-xs"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {activeDraft.status === "Failed"
                          ? "Retry Real Send"
                          : "Send Real Email"}
                      </button>
                    </>
                  )}

                  <button
                    onClick={() => deleteDraft(activeDraft.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                    title="Delete draft"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Status-Specific Contextual Banner */}
              {activeDraft.status === "Failed" && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      SMTP Delivery Failed{" "}
                      {activeDraft.failedAt
                        ? `(${new Date(activeDraft.failedAt).toLocaleString()})`
                        : ""}
                    </p>
                    <p className="mt-0.5">
                      {activeDraft.failureReason ||
                        "The SMTP server rejected this email. Fix the recipient or SMTP credentials and retry."}
                    </p>
                  </div>
                </div>
              )}

              {(activeDraft.status === "Pending Approval" ||
                activeDraft.status === "Draft") && (
                <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    This email is awaiting human review. Only{" "}
                    <strong>Approved</strong> emails can enter the scheduling or
                    sending workflow.
                  </span>
                </div>
              )}

              {activeDraft.status === "Approved" && (
                <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-blue-600 mt-0.5" />
                  <span>
                    {aiStatus.smtpConfigured ? (
                      <>
                        Approved and ready! Use{" "}
                        <strong>Send Real Email</strong> to deliver via SMTP (
                        {aiStatus.smtpUserMasked}) to{" "}
                        <strong>{activeDraft.recipientEmail}</strong>,{" "}
                        <strong>Schedule</strong> for later, or{" "}
                        <strong>Simulate Send</strong> for a demo.
                      </>
                    ) : (
                      <>
                        Approved and ready. Configure SMTP in{" "}
                        <button
                          onClick={() => router.push("/settings")}
                          className="underline font-semibold"
                        >
                          Settings
                        </button>{" "}
                        to enable real sending, or click{" "}
                        <strong>Simulate Send</strong> /{" "}
                        <strong>Schedule</strong>.
                      </>
                    )}
                  </span>
                </div>
              )}

              {activeDraft.status === "Sent (Real)" && activeDraft.messageId && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
                  <strong>Delivered via SMTP.</strong> Message ID:{" "}
                  <span className="font-mono text-[11px]">
                    {activeDraft.messageId}
                  </span>
                </div>
              )}

              {editing ? (
                <form onSubmit={handleSaveEdit} className="card p-5 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                      <label className="label-text">From (Sender Email)</label>
                      <input
                        required
                        type="email"
                        value={editForm.senderEmail}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            senderEmail: e.target.value,
                          })
                        }
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="label-text">To (Recipient Email)</label>
                      <input
                        required
                        type="email"
                        value={editForm.recipientEmail}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            recipientEmail: e.target.value,
                          })
                        }
                        className="input-field"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="label-text">Subject Line</label>
                    <input
                      required
                      value={editForm.subject}
                      onChange={(e) =>
                        setEditForm({ ...editForm, subject: e.target.value })
                      }
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-text">Email Body</label>
                    <textarea
                      required
                      rows={10}
                      value={editForm.body}
                      onChange={(e) =>
                        setEditForm({ ...editForm, body: e.target.value })
                      }
                      className="input-field font-sans leading-relaxed"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                      <label className="label-text">
                        Identified Opportunity
                      </label>
                      <input
                        value={editForm.identifiedOpportunity}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            identifiedOpportunity: e.target.value,
                          })
                        }
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="label-text">Call to Action</label>
                      <input
                        value={editForm.callToAction}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            callToAction: e.target.value,
                          })
                        }
                        className="input-field"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="btn-secondary"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary">
                      Save Changes
                    </button>
                  </div>
                </form>
              ) : (
                <EmailPreviewCard
                  subject={activeDraft.subject}
                  body={activeDraft.body}
                  recipientEmail={activeDraft.recipientEmail}
                  senderEmail={
                    activeDraft.senderEmail || state.settings.senderEmail
                  }
                  identifiedOpportunity={activeDraft.identifiedOpportunity}
                  suggestedService={activeDraft.suggestedService}
                  callToAction={activeDraft.callToAction}
                  source={activeDraft.source}
                  status={activeDraft.status}
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* Schedule Modal */}
      {activeDraft && (
        <Modal
          open={scheduleOpen}
          onClose={() => setScheduleOpen(false)}
          title="Schedule Approved Email"
          description={`Select a target send time for ${activeDraft.prospectName}. Stored locally in the queue.`}
          maxWidth="max-w-sm"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!scheduleValue) return;
              scheduleDraft(activeDraft.id, new Date(scheduleValue).toISOString());
              setScheduleOpen(false);
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <label className="label-text">Date &amp; Time</label>
              <input
                type="datetime-local"
                required
                value={scheduleValue}
                onChange={(e) => setScheduleValue(e.target.value)}
                className="input-field"
              />
            </div>
            <p className="text-[11px] text-slate-500">
              No background cron daemon runs in this local browser demo — scheduling marks the email as <strong>Scheduled</strong> until you send it manually via SMTP.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setScheduleOpen(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                <CalendarClock className="h-3.5 w-3.5" />
                Save Schedule
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Confirm Real Send Modal */}
      {activeDraft && (
        <Modal
          open={confirmRealOpen}
          onClose={() => {
            if (!sendingReal) {
              setConfirmRealOpen(false);
              setRealSendResult(null);
            }
          }}
          title="Confirm Real Email Send"
          description="Double-check the recipient and subject before transmitting via SMTP."
          maxWidth="max-w-md"
        >
          <div className="space-y-4 text-xs">
            {!aiStatus.smtpConfigured && !realSendResult?.ok && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 space-y-1">
                <p>
                  <strong>SMTP credentials are not configured yet.</strong>{" "}
                  {aiStatus.smtpMissing.length > 0 && (
                    <>
                      Missing:{" "}
                      <code className="font-mono">
                        {aiStatus.smtpMissing.join(", ")}
                      </code>
                      .{" "}
                    </>
                  )}
                  Fill them in <code className="font-mono">.env.local</code> and
                  restart <code className="font-mono">pnpm dev</code>.
                </p>
                {aiStatus.smtpIssues.length > 0 && (
                  <p className="text-[11px]">{aiStatus.smtpIssues.join(" ")}</p>
                )}
              </div>
            )}

            {realSendResult?.ok && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900 space-y-1">
                <p className="font-semibold">
                  Email accepted by SMTP server!
                </p>
                <p>
                  Recipient: <strong>{realSendResult.to}</strong>
                </p>
                {realSendResult.messageId && (
                  <p className="break-all font-mono text-[11px] text-emerald-800">
                    Message ID: {realSendResult.messageId}
                  </p>
                )}
                {realSendResult.response && (
                  <p className="text-[11px] text-emerald-800">
                    Server response: {realSendResult.response}
                  </p>
                )}
              </div>
            )}

            {realSendResult && !realSendResult.ok && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-900 space-y-1">
                <p className="font-semibold">
                  SMTP send failed (status updated to Failed)
                </p>
                <p>{realSendResult.error}</p>
              </div>
            )}

            {!realSendResult?.ok &&
              (activeDraft.recipientEmail.toLowerCase().endsWith(".demo") ||
                activeDraft.recipientEmail.toLowerCase().endsWith(".example")) && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-900">
                  <strong>Blocked for safety:</strong>{" "}
                  {activeDraft.recipientEmail} is a fictional demo address. Edit
                  the <strong>To</strong> field to a real inbox before sending.
                </div>
              )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
              <div className="break-all">
                <span className="font-semibold text-slate-600">From:</span>{" "}
                <span className="text-slate-900">
                  {aiStatus.smtpFromMasked ||
                    aiStatus.smtpUserMasked ||
                    activeDraft.senderEmail ||
                    state.settings.senderEmail}
                </span>
              </div>
              <div className="break-all">
                <span className="font-semibold text-slate-600">To:</span>{" "}
                <span className="text-slate-900">
                  {activeDraft.recipientEmail}
                </span>
              </div>
              <div>
                <span className="font-semibold text-slate-600">Subject:</span>{" "}
                <span className="text-slate-900">{activeDraft.subject}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
              {realSendResult?.ok ? (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmRealOpen(false);
                    setRealSendResult(null);
                  }}
                  className="btn-primary"
                >
                  <Check className="h-4 w-4" />
                  Done
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmRealOpen(false);
                      setRealSendResult(null);
                    }}
                    disabled={sendingReal}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={
                      sendingReal ||
                      !aiStatus.smtpConfigured ||
                      isAlreadySent(activeDraft) ||
                      !canEnterSending(activeDraft) ||
                      activeDraft.recipientEmail.toLowerCase().endsWith(".demo") ||
                      activeDraft.recipientEmail
                        .toLowerCase()
                        .endsWith(".example")
                    }
                    onClick={async () => {
                      if (sendingRef.current) return;
                      sendingRef.current = true;
                      setSendingReal(true);
                      setRealSendResult(null);
                      try {
                        const res = await sendRealEmailDraft(activeDraft.id);
                        setRealSendResult(res);
                      } finally {
                        sendingRef.current = false;
                        setSendingReal(false);
                      }
                    }}
                    className="btn-primary"
                  >
                    {sendingReal ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Verifying &amp; Sending...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Send Now via SMTP
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
