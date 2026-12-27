"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Users,
  CheckCircle2,
  Sparkles,
  Send,
  MessageSquareReply,
  TrendingUp,
  ArrowRight,
  Globe,
  FileEdit,
  Activity,
  Search,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { useApp } from "@/context/AppContext";
import { LEAD_ACQUISITION_SERIES } from "@/lib/demo-data";
import { formatRelativeTime } from "@/lib/utils";
import {
  resolveDomainInfo,
  resolveLocationParts,
} from "@/lib/segregation";
import { StatCard } from "@/components/ui/StatCard";
import {
  DemoBadge,
  LeadStatusBadge,
  ScoreTierBadge,
} from "@/components/ui/Badge";

const PIE_COLORS = [
  "#64748b",
  "#0ea5e9",
  "#2563eb",
  "#7c3aed",
  "#4f46e5",
  "#06b6d4",
  "#059669",
  "#f59e0b",
  "#10b981",
  "#f43f5e",
];

export default function OverviewPage() {
  const { state, setSelectedProspectId } = useApp();

  const metrics = useMemo(() => {
    const totalProspects = state.prospects.length;
    const qualifiedLeads = state.prospects.filter(
      (p) =>
        p.score.total >= 75 ||
        [
          "Qualified",
          "Draft Generated",
          "Approved",
          "Email Sent (Demo)",
          "Email Sent (Real)",
          "Replied",
          "Converted",
        ].includes(p.status)
    ).length;
    const emailsGenerated = state.drafts.length;
    const sentFromProspects = state.prospects.filter((p) =>
      ["Email Sent (Demo)", "Email Sent (Real)", "Replied", "Converted"].includes(
        p.status
      )
    ).length;
    const sentFromCampaigns = state.campaigns.reduce(
      (s, c) => s + c.emailsSentDemo + (c.emailsSentReal ?? 0),
      0
    );
    const totalSentDemo = sentFromCampaigns + sentFromProspects;
    const totalReplies =
      state.campaigns.reduce((s, c) => s + c.repliesDemo, 0) +
      state.prospects.filter((p) =>
        ["Replied", "Converted"].includes(p.status)
      ).length;
    const totalConverted =
      state.campaigns.reduce((s, c) => s + c.conversionsDemo, 0) +
      state.prospects.filter((p) => p.status === "Converted").length;

    const responseRate =
      totalSentDemo > 0 ? ((totalReplies / totalSentDemo) * 100).toFixed(1) : "0.0";
    const conversionRate =
      totalSentDemo > 0
        ? ((totalConverted / totalSentDemo) * 100).toFixed(1)
        : "0.0";

    return {
      totalProspects,
      qualifiedLeads,
      emailsGenerated,
      sentProspectsOnly: state.drafts.filter(
        (d) => d.status === "Sent (Demo)" || d.status === "Sent (Real)"
      ).length,
      totalSentDemo,
      responseRate,
      conversionRate,
    };
  }, [state.prospects, state.drafts, state.campaigns]);

  const statusDistribution = useMemo(() => {
    const map = new Map<string, number>();
    state.prospects.forEach((p) => {
      map.set(p.status, (map.get(p.status) ?? 0) + 1);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [state.prospects]);

  const campaignChartData = useMemo(() => {
    return state.campaigns.slice(0, 6).map((c) => ({
      name: c.name.split("–")[0].trim().slice(0, 18),
      discovered: c.leadsDiscovered,
      sent: c.emailsSentDemo,
      replies: c.repliesDemo,
    }));
  }, [state.campaigns]);

  const recentProspects = useMemo(() => {
    return [...state.prospects]
      .sort(
        (a, b) =>
          new Date(b.lastUpdatedAt).getTime() -
          new Date(a.lastUpdatedAt).getTime()
      )
      .slice(0, 6);
  }, [state.prospects]);

  const segregationSnapshot = useMemo(() => {
    const cities = new Set<string>();
    const states = new Set<string>();
    const bizDomains = new Map<string, number>();
    let missingWeb = 0;
    let freeEmail = 0;
    state.prospects.forEach((p) => {
      const loc = resolveLocationParts({
        location: p.location,
        country: p.country,
        state: p.state,
        city: p.city,
        locality: p.locality,
        area: p.area,
      });
      if (loc.city) cities.add(loc.city);
      if (loc.state) states.add(loc.state);
      const dom = resolveDomainInfo(p.website || "", p.contactEmail || "");
      if (dom.websiteClassification === "business") {
        bizDomains.set(dom.websiteDomain, (bizDomains.get(dom.websiteDomain) ?? 0) + 1);
      } else if (dom.websiteClassification === "missing") {
        missingWeb++;
      }
      if (dom.emailClassification === "email_provider") freeEmail++;
    });
    let sharedDomains = 0;
    bizDomains.forEach((cnt) => {
      if (cnt > 1) sharedDomains++;
    });
    return {
      cities: cities.size,
      states: states.size,
      bizDomains: bizDomains.size,
      sharedDomains,
      missingWeb,
      freeEmail,
    };
  }, [state.prospects]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Overview Dashboard
            </h1>
            <DemoBadge label="Simulated Metrics" />
          </div>
          <p className="text-sm text-slate-500">
            Follow the 4-step workflow below to discover leads, audit sites, draft AI emails, and simulate sending.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/find-leads" className="btn-secondary">
            <Search className="h-4 w-4" />
            Find Leads
          </Link>
          <Link href="/email-generator" className="btn-primary">
            <Sparkles className="h-4 w-4" />
            Draft AI Email
          </Link>
        </div>
      </div>

      {/* Quick 4-Step Guided Workflow */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {[
          {
            step: "Step 1",
            title: "Find Leads",
            stat: `${state.prospects.length} businesses`,
            href: "/find-leads",
            icon: Search,
            accent: "text-blue-600 bg-blue-50 border-blue-100",
          },
          {
            step: "Step 2",
            title: "Audit Websites",
            stat: `${state.prospects.filter((p) => Boolean(p.audit)).length} / ${state.prospects.length} audited`,
            href: "/audits",
            icon: Globe,
            accent: "text-sky-600 bg-sky-50 border-sky-100",
          },
          {
            step: "Step 3",
            title: "Generate AI Emails",
            stat: `${state.drafts.length} drafts created`,
            href: "/email-generator",
            icon: Sparkles,
            accent: "text-violet-600 bg-violet-50 border-violet-100",
          },
          {
            step: "Step 4",
            title: "Approve & Send (Demo)",
            stat: `${state.drafts.filter((d) => d.status === "Draft" || d.status === "Approved").length} ready to review`,
            href: "/approvals",
            icon: Send,
            accent: "text-emerald-600 bg-emerald-50 border-emerald-100",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="group card-hover p-4 flex items-center gap-3.5"
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${item.accent}`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {item.step}
                </div>
                <div className="text-sm font-semibold text-slate-900 group-hover:text-blue-600 transition-colors truncate">
                  {item.title}
                </div>
                <div className="text-[11px] text-slate-500">{item.stat}</div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-all shrink-0" />
            </Link>
          );
        })}
      </div>

      {/* KPI Grid (6 metrics) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-4">
        <StatCard
          title="Total Prospects"
          value={metrics.totalProspects}
          delta={`${state.prospects.filter((p) => Boolean(p.audit)).length} audited`}
          subtitle="Active CRM records"
          icon={Users}
          accent="blue"
        />
        <StatCard
          title="Qualified Leads"
          value={metrics.qualifiedLeads}
          delta={
            metrics.totalProspects > 0
              ? `${Math.round(
                  (metrics.qualifiedLeads / metrics.totalProspects) * 100
                )}% share`
              : "0%"
          }
          subtitle="Priority & pipeline"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Emails Generated"
          value={metrics.emailsGenerated}
          delta={`${state.drafts.filter((d) => d.status === "Approved").length} approved`}
          deltaType="neutral"
          subtitle="Saved in queue"
          icon={Sparkles}
          accent="violet"
        />
        <StatCard
          title="Emails Sent (Sim)"
          value={metrics.totalSentDemo}
          delta={`${metrics.sentProspectsOnly} from queue`}
          deltaType="neutral"
          subtitle="Simulated deliveries"
          icon={Send}
          accent="cyan"
        />
        <StatCard
          title="Response Rate"
          value={`${metrics.responseRate}%`}
          delta="Demo benchmark"
          subtitle="Across campaigns"
          icon={MessageSquareReply}
          accent="amber"
        />
        <StatCard
          title="Conversion Rate"
          value={`${metrics.conversionRate}%`}
          delta="Demo benchmark"
          subtitle="Client wins (sim)"
          icon={TrendingUp}
          accent="indigo"
        />
      </div>

      {/* Location & Domain Segregation Snapshot */}
      <div className="card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <span className="font-semibold text-slate-800">
            Segregation Snapshot
          </span>
          <span className="text-slate-600">
            <strong className="text-blue-700">{segregationSnapshot.states}</strong> states ·{" "}
            <strong className="text-blue-700">{segregationSnapshot.cities}</strong> cities
          </span>
          <span className="text-slate-600">
            <strong className="text-emerald-700">{segregationSnapshot.bizDomains}</strong> business domains
          </span>
          <span className="text-slate-600">
            <strong className="text-amber-700">{segregationSnapshot.sharedDomains}</strong> shared domains
          </span>
          <span className="text-slate-600">
            <strong className="text-slate-900">{segregationSnapshot.missingWeb}</strong> missing websites
          </span>
          {segregationSnapshot.freeEmail > 0 && (
            <span className="text-slate-600">
              <strong className="text-indigo-700">{segregationSnapshot.freeEmail}</strong> free email providers
            </span>
          )}
        </div>
        <Link
          href="/find-leads"
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
        >
          Filter leads
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Charts Row 1: Lead Acquisition + Status Distribution */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="card p-5 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Lead Acquisition Trend
              </h2>
              <p className="text-xs text-slate-500">
                Weekly discovered, audited, and qualified prospects (demo dataset)
              </p>
            </div>
            <DemoBadge label="Sample Trend" />
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={LEAD_ACQUISITION_SERIES}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="gradDisc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradQual" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="week"
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    boxShadow: "0 10px 25px -5px rgb(15 23 42 / 0.1)",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Area
                  type="monotone"
                  dataKey="discovered"
                  name="Discovered"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  fill="url(#gradDisc)"
                />
                <Area
                  type="monotone"
                  dataKey="audited"
                  name="Audited"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  fillOpacity={0}
                />
                <Area
                  type="monotone"
                  dataKey="qualified"
                  name="Qualified"
                  stroke="#7c3aed"
                  strokeWidth={2.5}
                  fill="url(#gradQual)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 flex flex-col">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Lead Status Distribution
            </h2>
            <p className="text-xs text-slate-500">
              Live breakdown of your {state.prospects.length} CRM prospects
            </p>
          </div>
          <div className="h-[270px] w-full flex-1">
            {statusDistribution.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No prospects loaded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="44%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {statusDistribution.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={PIE_COLORS[idx % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: "11px" }}
                    iconType="circle"
                    iconSize={8}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row 2: Campaign Performance + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="card p-5 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Campaign Performance (Simulated)
              </h2>
              <p className="text-xs text-slate-500">
                Discovered leads vs. simulated sends &amp; replies per campaign
              </p>
            </div>
            <Link
              href="/campaigns"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Manage campaigns
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={campaignChartData}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  dataKey="discovered"
                  name="Discovered"
                  fill="#2563eb"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="sent"
                  name="Sent (Demo)"
                  fill="#7c3aed"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="replies"
                  name="Replies (Demo)"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Activity Timeline */}
        <div className="card p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Recent Activity
              </h2>
              <p className="text-xs text-slate-500">
                Latest actions in your demo workspace
              </p>
            </div>
            <Activity className="h-4 w-4 text-slate-400" />
          </div>
          <div className="space-y-4 overflow-y-auto max-h-[260px] pr-1">
            {state.activities.slice(0, 8).map((act) => {
              const Icon =
                act.type === "audit_completed"
                  ? Globe
                  : act.type === "email_generated"
                  ? FileEdit
                  : act.type === "email_sent"
                  ? Send
                  : act.type === "email_approved"
                  ? CheckCircle2
                  : Sparkles;
              return (
                <div key={act.id} className="flex gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {act.title}
                      </p>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatRelativeTime(act.timestamp)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                      {act.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Prospects Table */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Prospects
            </h2>
            <p className="text-xs text-slate-500">
              Click any row to inspect full lead score breakdown, website audit, and notes
            </p>
          </div>
          <Link
            href="/prospects"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            View all prospects
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Business</th>
                <th className="px-5 py-3">Industry</th>
                <th className="px-5 py-3">Location</th>
                <th className="px-5 py-3">Lead Score</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentProspects.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => setSelectedProspectId(p.id)}
                  className="cursor-pointer hover:bg-blue-50/40 transition-colors"
                >
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-slate-900">
                      {p.businessName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {p.contactEmail || "No email provided"}
                      {p.isDemoEmail && p.contactEmail && (
                        <>
                          {" "}
                          <span className="text-amber-600">(demo)</span>
                        </>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                    {p.businessCategory || p.industry}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                    {p.location || "Not provided"}
                  </td>
                  <td className="px-5 py-3.5">
                    <ScoreTierBadge tier={p.score.tier} score={p.score.total} />
                  </td>
                  <td className="px-5 py-3.5">
                    <LeadStatusBadge status={p.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right text-xs text-slate-400 whitespace-nowrap">
                    {formatRelativeTime(p.lastUpdatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
