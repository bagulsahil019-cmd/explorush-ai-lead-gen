import { cn, DRAFT_STATUS_STYLES, LEAD_STATUS_STYLES, SCORE_TIER_STYLES } from "@/lib/utils";
import type { EmailDraftStatus, LeadStatus, ScoreTier } from "@/types";
import { FlaskConical, Sparkles } from "lucide-react";

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  const s = LEAD_STATUS_STYLES[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset whitespace-nowrap",
        s.bg,
        s.text,
        s.ring
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", s.dot)} />
      {status}
    </span>
  );
}

export function ScoreTierBadge({ tier, score }: { tier: ScoreTier; score?: number }) {
  const s = SCORE_TIER_STYLES[tier];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset whitespace-nowrap",
        s.bg,
        s.text,
        s.ring
      )}
    >
      {typeof score === "number" ? `${score}/100 · ` : ""}
      {tier}
    </span>
  );
}

export function DraftStatusBadge({ status }: { status: EmailDraftStatus }) {
  const s = DRAFT_STATUS_STYLES[status];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset whitespace-nowrap",
        s.bg,
        s.text,
        s.ring
      )}
    >
      {status}
    </span>
  );
}

export function DemoBadge({
  label = "Demo Data",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200/80 whitespace-nowrap",
        className
      )}
    >
      <FlaskConical className="h-3 w-3" />
      {label}
    </span>
  );
}

export function AiSourceBadge({ source }: { source: "gemini" | "fallback" }) {
  if (source === "gemini") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-blue-50 to-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 whitespace-nowrap">
        <Sparkles className="h-3 w-3" />
        Gemini AI
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200 whitespace-nowrap">
      Template Fallback (Demo)
    </span>
  );
}
