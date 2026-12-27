"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Globe,
  ShieldCheck,
  RefreshCw,
  Edit3,
  Eye,
  Building2,
  MapPin,
  Phone,
  Mail,
  ListPlus,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import type { EmailTone, TargetService } from "@/types";
import {
  AiSourceBadge,
  DemoBadge,
  ScoreTierBadge,
} from "@/components/ui/Badge";
import { EmailPreviewCard } from "@/components/emails/EmailPreviewCard";
import { EmptyState } from "@/components/ui/EmptyState";

interface GeneratedResult {
  subject: string;
  body: string;
  identifiedOpportunity: string;
  suggestedService: TargetService;
  callToAction: string;
  source: "gemini" | "fallback";
  model?: string;
  warning?: string;
}

function EmailGeneratorInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, aiStatus, saveEmailDraft, pushToast, runAuditForProspect } =
    useApp();

  const initialProspectId =
    searchParams.get("prospectId") || state.prospects[0]?.id || "";

  const [prospectId, setProspectId] = useState(initialProspectId);
  const [tone, setTone] = useState<EmailTone>(state.settings.defaultTone);
  const [customFocus, setCustomFocus] = useState("");
  const [fromEmail, setFromEmail] = useState(state.settings.senderEmail);
  const [toEmail, setToEmail] = useState(
    () =>
      state.prospects.find((p) => p.id === initialProspectId)?.contactEmail ??
      state.prospects[0]?.contactEmail ??
      ""
  );

  useEffect(() => {
    setTone(state.settings.defaultTone);
  }, [state.settings.defaultTone]);

  useEffect(() => {
    setFromEmail(state.settings.senderEmail);
  }, [state.settings.senderEmail]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedResult | null>(null);
  const [editedSubject, setEditedSubject] = useState("");
  const [editedBody, setEditedBody] = useState("");
  const [previewMode, setPreviewMode] = useState<"edit" | "preview">("edit");
  const [savedDraftId, setSavedDraftId] = useState<string | null>(null);
  const [auditing, setAuditing] = useState(false);

  const campaignIdParam = searchParams.get("campaignId") || "";
  const activeCampaign = useMemo(
    () =>
      campaignIdParam
        ? state.campaigns.find((c) => c.id === campaignIdParam)
        : undefined,
    [campaignIdParam, state.campaigns]
  );

  useEffect(() => {
    const paramId = searchParams.get("prospectId");
    if (activeCampaign) {
      setCustomFocus(
        `Campaign: ${activeCampaign.name} | Service: ${activeCampaign.targetService} | Location: ${activeCampaign.location}`
      );
    }
    if (paramId && state.prospects.some((p) => p.id === paramId)) {
      setProspectId(paramId);
      setResult(null);
      setSavedDraftId(null);
      return;
    }
    if (activeCampaign) {
      const matched =
        (activeCampaign.leadId
          ? state.prospects.find((p) => p.id === activeCampaign.leadId)
          : undefined) ??
        state.prospects.find((p) => p.campaignId === activeCampaign.id) ??
        state.prospects.find(
          (p) =>
            activeCampaign.industry === "All Industries" ||
            p.industry === activeCampaign.industry
        );
      if (matched) {
        setProspectId(matched.id);
        setResult(null);
        setSavedDraftId(null);
      }
    }
  }, [searchParams, state.prospects, activeCampaign]);

  const prospect = useMemo(
    () =>
      state.prospects.find((p) => p.id === prospectId) ?? state.prospects[0],
    [state.prospects, prospectId]
  );

  useEffect(() => {
    if (prospect) {
      setToEmail(prospect.contactEmail);
    }
  }, [prospect?.id]);

  const handleGenerate = async () => {
    if (!prospect) return;
    setLoading(true);
    setError(null);
    setSavedDraftId(null);

    try {
      const res = await fetch("/api/generate-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prospect,
          tone,
          senderName: state.settings.senderName,
          senderRole: state.settings.senderRole,
          senderCompany: state.settings.senderCompany,
          customFocus,
        }),
      });

      const data = (await res.json()) as GeneratedResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate email draft.");
      }

      setResult(data);
      setEditedSubject(data.subject);
      setEditedBody(data.body);
      setPreviewMode("edit");
      pushToast(
        data.source === "gemini"
          ? "Draft generated via Gemini AI"
          : "Draft generated via Template Fallback",
        `Review or edit before clicking Add to Queue for ${prospect.businessName}.`
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unexpected generation error.";
      setError(message);
      pushToast("Generation failed", message, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleAddToQueue = () => {
    if (!prospect || !result) return;
    if (!editedSubject.trim() || !editedBody.trim()) {
      pushToast(
        "Missing email content",
        "Subject line and email body cannot be empty.",
        "warning"
      );
      return;
    }
    const saved = saveEmailDraft({
      prospectId: prospect.id,
      campaignId: activeCampaign?.id ?? prospect.campaignId,
      senderEmail: fromEmail.trim() || state.settings.senderEmail,
      recipientEmail: toEmail.trim() || prospect.contactEmail,
      subject: editedSubject.trim(),
      body: editedBody.trim(),
      identifiedOpportunity: result.identifiedOpportunity,
      suggestedService: result.suggestedService,
      callToAction: result.callToAction,
      tone,
      status: "Pending Approval",
      source: result.source,
      model: result.model,
      warning: result.warning,
    });
    setSavedDraftId(saved.id);
  };

  if (state.prospects.length === 0) {
    return (
      <EmptyState
        icon={Sparkles}
        title="No prospects available"
        description="Load demo data in Settings or add a prospect first to generate personalised outreach emails."
        action={
          <button
            onClick={() => router.push("/settings")}
            className="btn-primary"
          >
            Open Settings
          </button>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#faf8f3] p-0.5 ring-1 ring-slate-200 shadow-sm overflow-hidden">
            <img
              src="/images/explorush-logo.png"
              alt="Explorush logo"
              width={44}
              height={44}
              className="h-full w-full rounded-full object-cover"
            />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                AI Email Generator
              </h1>
              <AiSourceBadge
                source={aiStatus.geminiConfigured ? "gemini" : "fallback"}
              />
            </div>
            <p className="text-sm text-slate-500">
              Generates personalised outreach strictly grounded in the selected prospect profile and simulated audit findings. Never invents business facts.
            </p>
          </div>
        </div>
        <button
          onClick={() => router.push("/approvals")}
          className="btn-secondary"
        >
          Approval Queue ({state.drafts.length})
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Active Campaign Context Banner */}
      {activeCampaign && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50/70 px-4 py-3 text-xs text-violet-950">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 font-semibold text-violet-700 ring-1 ring-inset ring-violet-200">
              <Sparkles className="h-3 w-3" />
              Campaign Context
            </span>
            <span className="font-semibold">{activeCampaign.name}</span>
            <span className="text-violet-700">
              · {activeCampaign.industry} · {activeCampaign.location} · Pitch:{" "}
              {activeCampaign.targetService}
            </span>
          </div>
          <button
            type="button"
            onClick={() => router.push(`/campaigns/${activeCampaign.id}/emails`)}
            className="font-semibold text-violet-700 hover:text-violet-900 underline underline-offset-2 whitespace-nowrap"
          >
            Open Bulk Master Prompt Studio →
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Controls */}
        <div className="card lg:col-span-5 p-6 space-y-5">
          <div>
            <label className="label-text">Select Prospect</label>
            <select
              value={prospect?.id ?? ""}
              onChange={(e) => {
                setProspectId(e.target.value);
                setResult(null);
                setSavedDraftId(null);
                setError(null);
              }}
              className="input-field"
            >
              {state.prospects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.businessName} — {p.industry} (Score {p.score.total})
                </option>
              ))}
            </select>
          </div>

          {prospect && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/75 p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-900">
                  {prospect.businessName}
                </span>
                <ScoreTierBadge
                  tier={prospect.score.tier}
                  score={prospect.score.total}
                />
              </div>

              <div className="grid grid-cols-1 gap-1.5 text-slate-600">
                <div className="flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span>
                    <strong className="text-slate-700">Category:</strong>{" "}
                    {prospect.businessCategory || prospect.industry}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span>
                    <strong className="text-slate-700">Locality:</strong>{" "}
                    {prospect.location || "Not provided"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">
                    <strong className="text-slate-700">Website:</strong>{" "}
                    {prospect.website ? (
                      <span className="text-blue-600">{prospect.website}</span>
                    ) : (
                      <span className="italic text-slate-400">Not provided</span>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">
                    <strong className="text-slate-700">Email:</strong>{" "}
                    {prospect.contactEmail || (
                      <span className="italic text-slate-400">Not provided</span>
                    )}
                  </span>
                  {prospect.isDemoEmail && prospect.contactEmail && (
                    <DemoBadge label="Demo" />
                  )}
                </div>
                {(prospect.contactName || prospect.phone) && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-500">
                    {prospect.contactName && (
                      <span>
                        Contact: <strong className="text-slate-700">{prospect.contactName}</strong>
                        {prospect.contactRole ? ` (${prospect.contactRole})` : ""}
                      </span>
                    )}
                    {prospect.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3 text-slate-400" />
                        {prospect.phone}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-200/70">
                {prospect.audit ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Simulated audit attached ({prospect.audit.overallHealth}/100 health)
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-amber-700 font-medium">
                      No website audit yet — run one for sharper emails.
                    </span>
                    <button
                      onClick={async () => {
                        setAuditing(true);
                        await runAuditForProspect(prospect.id);
                        setAuditing(false);
                      }}
                      disabled={auditing}
                      className="text-blue-600 font-semibold hover:text-blue-700 inline-flex items-center gap-1 shrink-0"
                    >
                      <Globe className="h-3.5 w-3.5" />
                      {auditing ? "Auditing..." : "Audit now"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                From / To (Customizable)
              </span>
              {(fromEmail !== state.settings.senderEmail ||
                (prospect && toEmail !== prospect.contactEmail)) && (
                <button
                  type="button"
                  onClick={() => {
                    setFromEmail(state.settings.senderEmail);
                    if (prospect) setToEmail(prospect.contactEmail);
                  }}
                  className="text-[11px] font-semibold text-blue-600 hover:text-blue-700"
                >
                  Reset defaults
                </button>
              )}
            </div>
            <div>
              <label htmlFor="from-email" className="block text-[11px] font-medium text-slate-600 mb-1">
                From (Sender Email)
              </label>
              <input
                id="from-email"
                type="email"
                value={fromEmail}
                onChange={(e) => {
                  setFromEmail(e.target.value);
                  setSavedDraftId(null);
                }}
                placeholder="you@company.com"
                className="input-field !py-2 !text-xs"
              />
            </div>
            <div>
              <label htmlFor="to-email" className="block text-[11px] font-medium text-slate-600 mb-1">
                To (Recipient Email)
              </label>
              <input
                id="to-email"
                type="email"
                value={toEmail}
                onChange={(e) => {
                  setToEmail(e.target.value);
                  setSavedDraftId(null);
                }}
                placeholder="prospect@business.com"
                className="input-field !py-2 !text-xs"
              />
            </div>
            <p className="text-[10px] text-slate-400">
              Saved with the queued email. Nothing is sent automatically until you approve &amp; send in the queue.
            </p>
          </div>

          <div>
            <label className="label-text">Outreach Tone</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  "Consultative",
                  "Direct & Concise",
                  "Warm & Friendly",
                ] as EmailTone[]
              ).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTone(t)}
                  className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all ${
                    tone === t
                      ? "border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-600/20"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label-text">
              Optional Emphasis Note
            </label>
            <textarea
              rows={2}
              value={customFocus}
              onChange={(e) => setCustomFocus(e.target.value)}
              placeholder="e.g. Highlight quick mobile speed wins before upcoming admissions..."
              className="input-field resize-none"
            />
          </div>

          <button
            onClick={handleGenerate}
            disabled={loading || !prospect}
            className="btn-primary w-full py-3"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Personalised Email...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {result ? "Regenerate Email" : "Generate Email"}
              </>
            )}
          </button>

          <div className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-[11px] text-slate-600 leading-relaxed">
            <ShieldCheck className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
            <span>
              <strong>API Safety:</strong>{" "}
              {aiStatus.geminiConfigured
                ? `Gemini API key is read strictly server-side via GEMINI_API_KEY (${aiStatus.model}).`
                : "No GEMINI_API_KEY detected in environment — using deterministic template fallback automatically. No API key is required for the demo."}
            </span>
          </div>
        </div>

        {/* Right Output Preview */}
        <div className="lg:col-span-7 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {result?.warning && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{result.warning}</span>
            </div>
          )}

          {loading ? (
            <div className="card p-12 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-violet-50 text-violet-600">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">
                Drafting grounded outreach for {prospect?.businessName}...
              </h3>
              <p className="text-xs text-slate-500">
                Checking prospect profile, signals, and simulated audit findings.
              </p>
            </div>
          ) : result && prospect ? (
            <>
              {/* Edit / Branded Preview Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setPreviewMode("edit")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      previewMode === "edit"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode("preview")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      previewMode === "preview"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview Card
                  </button>
                </div>
                <AiSourceBadge source={result.source} />
              </div>

              {savedDraftId && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
                  <div className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>
                      <strong>Added to Queue!</strong> Status set to{" "}
                      <strong>Pending Approval</strong>. No email was sent
                      automatically.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => router.push("/approvals")}
                    className="font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950 whitespace-nowrap"
                  >
                    Open Approval Queue →
                  </button>
                </div>
              )}

              {previewMode === "edit" ? (
                <div className="card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                      <img
                        src="/images/explorush-logo.png"
                        alt="Explorush"
                        width={26}
                        height={26}
                        className="h-[26px] w-[26px] rounded-full object-cover ring-1 ring-slate-200"
                      />
                      <span>
                        <strong className="text-slate-700">From:</strong>{" "}
                        {fromEmail.trim() || state.settings.senderEmail} →{" "}
                        <strong className="text-slate-700">To:</strong>{" "}
                        {toEmail.trim() || prospect.contactEmail || "Not provided"}
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="label-text">Subject Line (Editable)</label>
                    <input
                      value={editedSubject}
                      onChange={(e) => {
                        setEditedSubject(e.target.value);
                        setSavedDraftId(null);
                      }}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-text">Email Body (Editable)</label>
                    <textarea
                      rows={11}
                      value={editedBody}
                      onChange={(e) => {
                        setEditedBody(e.target.value);
                        setSavedDraftId(null);
                      }}
                      className="input-field font-sans leading-relaxed"
                    />
                  </div>
                </div>
              ) : (
                <EmailPreviewCard
                  subject={editedSubject}
                  body={editedBody}
                  recipientEmail={toEmail.trim() || prospect.contactEmail}
                  senderEmail={fromEmail.trim() || state.settings.senderEmail}
                  identifiedOpportunity={result.identifiedOpportunity}
                  suggestedService={result.suggestedService}
                  callToAction={result.callToAction}
                  source={result.source}
                  status={savedDraftId ? "Pending Approval" : undefined}
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  onClick={handleGenerate}
                  disabled={loading}
                  className="btn-secondary"
                >
                  <RefreshCw className="h-4 w-4" />
                  Regenerate
                </button>
                <div className="flex flex-wrap items-center gap-2.5">
                  {savedDraftId ? (
                    <button
                      onClick={() => router.push("/approvals")}
                      className="btn-primary"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Queued (Pending Approval) · View Queue
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      onClick={handleAddToQueue}
                      className="btn-primary"
                    >
                      <ListPlus className="h-4 w-4" />
                      Add to Queue
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="card p-12 text-center border-dashed">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#faf8f3] p-0.5 ring-1 ring-slate-200 shadow-sm mb-3.5 overflow-hidden">
                <img
                  src="/images/explorush-logo.png"
                  alt="Explorush logo"
                  width={44}
                  height={44}
                  className="h-full w-full rounded-full object-cover"
                />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">
                Ready to draft a personalised outreach email
              </h3>
              <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Choose a prospect on the left, pick a tone, and click{" "}
                <strong>Generate Email</strong>. You&apos;ll see the subject line, body, identified opportunity, suggested Explorush service, and call to action before saving it to the Approval Queue.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function EmailGeneratorPage() {
  return (
    <Suspense
      fallback={
        <div className="card p-12 text-center text-sm text-slate-500">
          Loading AI Email Generator...
        </div>
      }
    >
      <EmailGeneratorInner />
    </Suspense>
  );
}
