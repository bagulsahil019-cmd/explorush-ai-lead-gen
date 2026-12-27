"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Megaphone,
  Plus,
  Pause,
  Play,
  Trash2,
  MapPin,
  Gauge,
  Send,
  MessageSquareReply,
  Trophy,
  Mail,
  Sparkles,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { useApp } from "@/context/AppContext";
import {
  INDUSTRIES,
  TARGET_SERVICES,
  cn,
  formatShortDate,
} from "@/lib/utils";
import type { Industry, TargetService } from "@/types";
import { DemoBadge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";

export default function CampaignsPage() {
  const {
    state,
    createCampaign,
    updateCampaignStatus,
    deleteCampaign,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    industry: "Dental Clinic" as Industry | "All Industries",
    location: "Bengaluru, IN",
    targetService: "Local SEO & Google Ranking" as TargetService,
    dailyLeadLimit: state.settings.defaultDailyLimit,
    leadsGoal: 50,
  });

  const totals = useMemo(() => {
    const active = state.campaigns.filter((c) => c.status === "Active").length;
    const discovered = state.campaigns.reduce(
      (s, c) => s + c.leadsDiscovered,
      0
    );
    const sent = state.campaigns.reduce(
      (s, c) => s + c.emailsSentDemo + (c.emailsSentReal ?? 0),
      0
    );
    const replies = state.campaigns.reduce((s, c) => s + c.repliesDemo, 0);
    return { active, discovered, sent, replies };
  }, [state.campaigns]);

  const chartData = useMemo(
    () =>
      state.campaigns.map((c) => ({
        name: c.name.split("–")[0].trim().slice(0, 18),
        sent: c.emailsSentDemo + (c.emailsSentReal ?? 0),
        replies: c.repliesDemo,
        conversions: c.conversionsDemo,
      })),
    [state.campaigns]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    createCampaign({
      name: form.name,
      industry: form.industry,
      location: form.location,
      targetService: form.targetService,
      dailyLeadLimit: Number(form.dailyLeadLimit) || 20,
      leadsGoal: Number(form.leadsGoal) || 50,
    });
    setModalOpen(false);
    setForm({
      name: "",
      industry: "Dental Clinic",
      location: "Bengaluru, IN",
      targetService: "Local SEO & Google Ranking",
      dailyLeadLimit: state.settings.defaultDailyLimit,
      leadsGoal: 50,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Campaigns
            </h1>
            <DemoBadge label="Simulated Outreach" />
          </div>
          <p className="text-sm text-slate-500">
            Organise lead discovery targets, daily limits, service angles, and simulated campaign progress.
          </p>
        </div>
        <button
          onClick={() => {
            setForm((prev) => ({
              ...prev,
              dailyLeadLimit: state.settings.defaultDailyLimit,
            }));
            setModalOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" />
          Create Campaign
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-4">
          <div className="text-xs font-medium text-slate-500">
            Active Campaigns
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {totals.active}
            <span className="text-sm font-medium text-slate-400">
              {" "}
              / {state.campaigns.length}
            </span>
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-medium text-slate-500">
            Leads Discovered (Sim)
          </div>
          <div className="mt-1 text-2xl font-bold text-blue-600 tabular-nums">
            {totals.discovered}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-medium text-slate-500">
            Emails Sent (Demo)
          </div>
          <div className="mt-1 text-2xl font-bold text-violet-600 tabular-nums">
            {totals.sent}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-medium text-slate-500">
            Replies (Demo)
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-600 tabular-nums">
            {totals.replies}
          </div>
        </div>
      </div>

      {/* Campaign List */}
      {state.campaigns.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No campaigns yet"
          description="Create your first outreach campaign with industry, location, target service, and daily lead limits."
          action={
            <button onClick={() => setModalOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" />
              Create Campaign
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {state.campaigns.map((c) => {
            const pct = Math.min(
              100,
              Math.round((c.leadsDiscovered / Math.max(1, c.leadsGoal)) * 100)
            );
            const replyRate =
              c.emailsSentDemo > 0
                ? ((c.repliesDemo / c.emailsSentDemo) * 100).toFixed(1)
                : "0.0";
            return (
              <div key={c.id} className="card-hover p-5 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                          c.status === "Active" &&
                            "bg-emerald-50 text-emerald-700 ring-emerald-200",
                          c.status === "Paused" &&
                            "bg-amber-50 text-amber-700 ring-amber-200",
                          c.status === "Completed" &&
                            "bg-slate-100 text-slate-600 ring-slate-200"
                        )}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            c.status === "Active" && "bg-emerald-500",
                            c.status === "Paused" && "bg-amber-500",
                            c.status === "Completed" && "bg-slate-400"
                          )}
                        />
                        {c.status}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Created {formatShortDate(c.createdAt)}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      {c.name}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>{c.industry}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {c.location}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Gauge className="h-3 w-3" />
                        {c.dailyLeadLimit} leads/day
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() =>
                        updateCampaignStatus(
                          c.id,
                          c.status === "Active" ? "Paused" : "Active"
                        )
                      }
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 transition-colors"
                      title={c.status === "Active" ? "Pause campaign" : "Resume campaign"}
                    >
                      {c.status === "Active" ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      onClick={() => deleteCampaign(c.id)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors"
                      title="Delete campaign"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Associated Lead Details (when created from a lead) */}
                {c.leadId && (
                  <div className="rounded-xl border border-blue-100 bg-blue-50/50 px-3.5 py-2.5 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        Lead: {c.leadName || "Linked Prospect"}
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-blue-700 ring-1 ring-inset ring-blue-200">
                        {c.businessCategory || c.industry}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                      {c.contactEmail && (
                        <span className="break-all">{c.contactEmail}</span>
                      )}
                      {c.website && (
                        <span className="text-blue-600 break-all">
                          {c.website}
                        </span>
                      )}
                    </div>
                    {(c.country || c.state || c.city || c.websiteDomain || c.emailDomain) && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px]">
                        {[c.locality, c.city, c.state, c.country].filter(Boolean).length > 0 && (
                          <span className="rounded bg-white px-1.5 py-0.5 text-slate-600 ring-1 ring-inset ring-slate-200">
                            {[c.locality, c.city, c.state, c.country]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        )}
                        {c.websiteDomain && (
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
                            Web: {c.websiteDomain}
                          </span>
                        )}
                        {c.emailDomain && (
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-700 ring-1 ring-inset ring-indigo-200">
                            Email: {c.emailDomain}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Progress Bar */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-600">
                      Discovery progress
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {c.leadsDiscovered} / {c.leadsGoal} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-600 transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Mini Metrics */}
                <div className="grid grid-cols-3 gap-2.5 pt-1 border-t border-slate-100 text-center">
                  <div className="rounded-xl bg-slate-50 py-2.5 px-2">
                    <div className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
                      <Send className="h-3 w-3" />
                      {(c.emailsSentReal ?? 0) > 0 ? "Sent (R/D)" : "Sent (Demo)"}
                    </div>
                    <div className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                      {(c.emailsSentReal ?? 0) > 0
                        ? `${c.emailsSentReal} / ${c.emailsSentDemo}`
                        : c.emailsSentDemo}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 py-2.5 px-2">
                    <div className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
                      <MessageSquareReply className="h-3 w-3" />
                      Reply Rate
                    </div>
                    <div className="mt-0.5 text-base font-bold text-emerald-600 tabular-nums">
                      {replyRate}%
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 py-2.5 px-2">
                    <div className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
                      <Trophy className="h-3 w-3" />
                      Wins (Sim)
                    </div>
                    <div className="mt-0.5 text-base font-bold text-violet-600 tabular-nums">
                      {c.conversionsDemo}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] font-medium text-violet-700 bg-violet-50 rounded-lg px-2.5 py-1.5 self-start sm:self-center">
                    Service pitch: {c.targetService}
                  </span>
                  <Link
                    href={
                      c.leadId
                        ? `/email-generator?campaignId=${encodeURIComponent(
                            c.id
                          )}&prospectId=${encodeURIComponent(c.leadId)}`
                        : `/email-generator?campaignId=${encodeURIComponent(c.id)}`
                    }
                    className="group inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:from-violet-700 hover:to-blue-700 hover:shadow-[0_6px_22px_-4px_rgba(124,58,237,0.55)] hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Generate Mail (Master Prompt)</span>
                    <Sparkles className="h-3.5 w-3.5 transition-transform duration-200 group-hover:rotate-12 group-hover:scale-110" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Performance Comparison Chart */}
      {chartData.length > 0 && (
        <div className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Outreach Comparison by Campaign
              </h2>
              <p className="text-xs text-slate-500">
                Simulated sends, replies, and client conversions
              </p>
            </div>
            <DemoBadge label="Demo Data" />
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: "12px", border: "1px solid #e2e8f0", fontSize: "12px" }} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="sent" name="Emails Sent (Demo)" fill="#2563eb" radius={[6, 6, 0, 0]} />
                <Bar dataKey="replies" name="Replies (Demo)" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                <Bar dataKey="conversions" name="Conversions (Demo)" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Create Campaign Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create New Outreach Campaign"
        description="Configure targeting and daily lead discovery limits for a simulated Explorush campaign."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label-text">Campaign Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Dental Clinics Q1 – Website & SEO"
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="label-text">Target Industry</label>
              <select
                value={form.industry}
                onChange={(e) =>
                  setForm({
                    ...form,
                    industry: e.target.value as Industry | "All Industries",
                  })
                }
                className="input-field"
              >
                <option value="All Industries">All Industries</option>
                {INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Location *</label>
              <input
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g. Bengaluru, IN"
                className="input-field"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label-text">Target Service</label>
              <select
                value={form.targetService}
                onChange={(e) =>
                  setForm({
                    ...form,
                    targetService: e.target.value as TargetService,
                  })
                }
                className="input-field"
              >
                {TARGET_SERVICES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Daily Lead Limit</label>
              <input
                type="number"
                min={1}
                max={200}
                value={form.dailyLeadLimit}
                onChange={(e) =>
                  setForm({
                    ...form,
                    dailyLeadLimit: Number(e.target.value),
                  })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Campaign Lead Goal</label>
              <input
                type="number"
                min={5}
                max={1000}
                value={form.leadsGoal}
                onChange={(e) =>
                  setForm({ ...form, leadsGoal: Number(e.target.value) })
                }
                className="input-field"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Launch Campaign
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
