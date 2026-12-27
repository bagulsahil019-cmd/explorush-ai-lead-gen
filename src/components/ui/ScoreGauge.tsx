"use client";

import type { LeadScore } from "@/types";
import { cn, SCORE_TIER_STYLES } from "@/lib/utils";
import { ScoreTierBadge } from "./Badge";

export function ScoreRing({
  score,
  size = 96,
  strokeWidth = 9,
  label,
}: {
  score: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(100, score));
  const dashOffset = circumference - (pct / 100) * circumference;

  const strokeColor =
    pct >= 75 ? "#10b981" : pct >= 50 ? "#f59e0b" : "#f43f5e";

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg className="-rotate-90" width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold text-slate-900 leading-none">
          {pct}
        </span>
        <span className="text-[10px] font-medium text-slate-400 mt-0.5">
          {label ?? "/ 100"}
        </span>
      </div>
    </div>
  );
}

export function ScoreBreakdown({ score }: { score: LeadScore }) {
  const tierStyle = SCORE_TIER_STYLES[score.tier];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl bg-slate-50/90 border border-slate-200/70 p-4">
        <ScoreRing score={score.total} size={92} strokeWidth={8} />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <h4 className="text-sm font-semibold text-slate-900">
              Overall Lead Score
            </h4>
            <ScoreTierBadge tier={score.tier} />
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {score.summary}
          </p>
          <div className="mt-2.5 flex items-center gap-3 text-[11px] text-slate-500">
            <span>Priority: 75–100</span>
            <span>·</span>
            <span>Review: 50–74</span>
            <span>·</span>
            <span>Deprioritise: &lt;50</span>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {score.categories.map((cat) => {
          const pct = Math.round((cat.score / cat.maxScore) * 100);
          return (
            <div
              key={cat.key}
              className="rounded-xl border border-slate-200/70 bg-white p-3.5"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-slate-800">
                  {cat.label}
                </span>
                <span className="text-xs font-bold text-slate-900 tabular-nums">
                  {cat.score}{" "}
                  <span className="text-slate-400 font-medium">
                    / {cat.maxScore}
                  </span>
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-full bg-gradient-to-r transition-all duration-500",
                    tierStyle.bar
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <ul className="mt-2 space-y-1">
                {cat.reasons.map((r, i) => (
                  <li
                    key={i}
                    className="text-[11px] text-slate-500 leading-snug flex gap-1.5"
                  >
                    <span className="text-slate-300 mt-0.5">•</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
