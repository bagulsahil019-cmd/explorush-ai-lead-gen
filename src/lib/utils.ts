import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { LeadStatus, ScoreTier, EmailDraftStatus } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatRelativeTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const diffMs = Date.now() - d.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatShortDate(iso);
}

export const ALL_LEAD_STATUSES: LeadStatus[] = [
  "New",
  "Audited",
  "Qualified",
  "Draft Generated",
  "Approved",
  "Email Sent (Demo)",
  "Email Sent (Real)",
  "Replied",
  "Converted",
  "Rejected",
];

export const LEAD_STATUS_STYLES: Record<
  LeadStatus,
  { bg: string; text: string; dot: string; ring: string }
> = {
  New: {
    bg: "bg-slate-100",
    text: "text-slate-700",
    dot: "bg-slate-500",
    ring: "ring-slate-200",
  },
  Audited: {
    bg: "bg-sky-50",
    text: "text-sky-700",
    dot: "bg-sky-500",
    ring: "ring-sky-200",
  },
  Qualified: {
    bg: "bg-blue-50",
    text: "text-blue-700",
    dot: "bg-blue-600",
    ring: "ring-blue-200",
  },
  "Draft Generated": {
    bg: "bg-violet-50",
    text: "text-violet-700",
    dot: "bg-violet-500",
    ring: "ring-violet-200",
  },
  Approved: {
    bg: "bg-indigo-50",
    text: "text-indigo-700",
    dot: "bg-indigo-600",
    ring: "ring-indigo-200",
  },
  "Email Sent (Demo)": {
    bg: "bg-cyan-50",
    text: "text-cyan-700",
    dot: "bg-cyan-500",
    ring: "ring-cyan-200",
  },
  "Email Sent (Real)": {
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    dot: "bg-emerald-600",
    ring: "ring-emerald-200",
  },
  Replied: {
    bg: "bg-amber-50",
    text: "text-amber-700",
    dot: "bg-amber-500",
    ring: "ring-amber-200",
  },
  Converted: {
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    dot: "bg-emerald-500",
    ring: "ring-emerald-200",
  },
  Rejected: {
    bg: "bg-rose-50",
    text: "text-rose-700",
    dot: "bg-rose-500",
    ring: "ring-rose-200",
  },
};

export const SCORE_TIER_STYLES: Record<
  ScoreTier,
  { bg: string; text: string; ring: string; bar: string }
> = {
  Priority: {
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    ring: "ring-emerald-200",
    bar: "from-blue-600 to-emerald-500",
  },
  Review: {
    bg: "bg-amber-50",
    text: "text-amber-700",
    ring: "ring-amber-200",
    bar: "from-blue-500 to-amber-500",
  },
  Deprioritise: {
    bg: "bg-rose-50",
    text: "text-rose-700",
    ring: "ring-rose-200",
    bar: "from-rose-400 to-rose-600",
  },
};

export const DRAFT_STATUS_STYLES: Record<
  EmailDraftStatus,
  { bg: string; text: string; ring: string }
> = {
  "Pending Approval": {
    bg: "bg-amber-50",
    text: "text-amber-800",
    ring: "ring-amber-200",
  },
  Draft: {
    bg: "bg-violet-50",
    text: "text-violet-700",
    ring: "ring-violet-200",
  },
  Approved: {
    bg: "bg-blue-50",
    text: "text-blue-700",
    ring: "ring-blue-200",
  },
  Scheduled: {
    bg: "bg-indigo-50",
    text: "text-indigo-700",
    ring: "ring-indigo-200",
  },
  Failed: {
    bg: "bg-rose-100",
    text: "text-rose-800",
    ring: "ring-rose-300",
  },
  Rejected: {
    bg: "bg-rose-50",
    text: "text-rose-700",
    ring: "ring-rose-200",
  },
  "Sent (Demo)": {
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    ring: "ring-emerald-200",
  },
  "Sent (Real)": {
    bg: "bg-emerald-600",
    text: "text-white",
    ring: "ring-emerald-700",
  },
};

export const INDUSTRIES = [
  "Local Restaurant",
  "Coaching Institute",
  "Real Estate Agency",
  "Dental Clinic",
  "Small IT Company",
] as const;

export const TARGET_SERVICES = [
  "Website Redesign",
  "Local SEO & Google Ranking",
  "Conversion Rate Optimisation",
  "Performance & Mobile Upgrade",
  "Lead Funnel & Booking System",
] as const;

export const LOCATIONS = [
  "Bengaluru, IN",
  "Mumbai, IN",
  "Pune, IN",
  "Hyderabad, IN",
  "Delhi NCR, IN",
  "Austin, TX",
  "Chicago, IL",
  "Toronto, CA",
] as const;
