import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  title,
  value,
  subtitle,
  delta,
  deltaType = "positive",
  icon: Icon,
  accent = "blue",
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  delta?: string;
  deltaType?: "positive" | "neutral" | "negative";
  icon: LucideIcon;
  accent?: "blue" | "violet" | "emerald" | "cyan" | "amber" | "indigo";
}) {
  const accentStyles = {
    blue: "bg-blue-50 text-blue-600 ring-blue-100",
    violet: "bg-violet-50 text-violet-600 ring-violet-100",
    emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    cyan: "bg-cyan-50 text-cyan-600 ring-cyan-100",
    amber: "bg-amber-50 text-amber-600 ring-amber-100",
    indigo: "bg-indigo-50 text-indigo-600 ring-indigo-100",
  };

  return (
    <div className="card-hover p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {title}
        </span>
        <div
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1",
            accentStyles[accent]
          )}
        >
          <Icon className="h-[18px] w-[18px]" />
        </div>
      </div>
      <div>
        <div className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {value}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
          {delta && (
            <span
              className={cn(
                "font-semibold rounded-md px-1.5 py-0.5",
                deltaType === "positive" && "bg-emerald-50 text-emerald-700",
                deltaType === "neutral" && "bg-slate-100 text-slate-600",
                deltaType === "negative" && "bg-rose-50 text-rose-700"
              )}
            >
              {delta}
            </span>
          )}
          {subtitle && <span className="text-slate-500">{subtitle}</span>}
        </div>
      </div>
    </div>
  );
}
