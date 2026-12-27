"use client";

import type { EmailDraft } from "@/types";
import { Sparkles, Target, ArrowRight } from "lucide-react";
import { AiSourceBadge, DemoBadge, DraftStatusBadge } from "@/components/ui/Badge";

export function EmailPreviewCard({
  subject,
  body,
  recipientEmail,
  senderEmail,
  identifiedOpportunity,
  suggestedService,
  callToAction,
  source,
  status,
}: {
  subject: string;
  body: string;
  recipientEmail: string;
  senderEmail: string;
  identifiedOpportunity: string;
  suggestedService: string;
  callToAction: string;
  source: "gemini" | "fallback";
  status?: EmailDraft["status"];
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-card">
      {/* Mock Email Chrome */}
      <div className="border-b border-slate-200 bg-slate-50/90 px-5 py-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#faf8f3] p-0.5 ring-1 ring-slate-200 overflow-hidden">
              <img
                src="/images/explorush-logo.png"
                alt="Explorush logo"
                width={30}
                height={30}
                className="h-full w-full rounded-full object-cover"
              />
            </div>
            <span className="text-xs font-semibold text-slate-700">
              Email Preview
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {status && <DraftStatusBadge status={status} />}
            <AiSourceBadge source={source} />
            {status === "Sent (Real)" ? (
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200 whitespace-nowrap">
                Sent via SMTP
              </span>
            ) : (
              <DemoBadge label="No Real Send" />
            )}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs pt-1">
          <div className="text-slate-500 break-all">
            <span className="font-semibold text-slate-700">From:</span>{" "}
            {senderEmail}
          </div>
          <div className="text-slate-500 break-all">
            <span className="font-semibold text-slate-700">To:</span>{" "}
            {recipientEmail}{" "}
            {recipientEmail.toLowerCase().includes(".demo") && (
              <span className="text-amber-700 font-medium">(demo)</span>
            )}
          </div>
        </div>
        <div className="text-sm font-semibold text-slate-900 pt-1">
          Subject: {subject}
        </div>
      </div>

      {/* Email Body */}
      <div className="px-5 py-5 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
        {body}
      </div>

      {/* Structured AI Rationale */}
      <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl bg-white border border-slate-200/80 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Target className="h-3.5 w-3.5 text-blue-600" />
            Identified Opportunity
          </div>
          <p className="mt-1.5 text-xs text-slate-700 leading-snug">
            {identifiedOpportunity}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200/80 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-violet-600" />
            Suggested Service
          </div>
          <p className="mt-1.5 text-xs font-semibold text-violet-700 leading-snug">
            {suggestedService}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200/80 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <ArrowRight className="h-3.5 w-3.5 text-emerald-600" />
            Call to Action
          </div>
          <p className="mt-1.5 text-xs text-slate-700 leading-snug">
            {callToAction}
          </p>
        </div>
      </div>
    </div>
  );
}
