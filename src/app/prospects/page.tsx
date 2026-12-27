"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Users,
  Megaphone,
  Globe,
  Eye,
  StickyNote,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  ALL_LEAD_STATUSES,
  INDUSTRIES,
  formatRelativeTime,
} from "@/lib/utils";
import {
  resolveDomainInfo,
  resolveLocationParts,
} from "@/lib/segregation";
import { MultiSelectFilter } from "@/components/leads/MultiSelectFilter";
import type { LeadStatus } from "@/types";
import {
  DemoBadge,
  ScoreTierBadge,
} from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";

export default function ProspectsPage() {
  const router = useRouter();
  const {
    state,
    updateProspectStatus,
    setSelectedProspectId,
    createCampaignForLead,
  } = useApp();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [industryFilter, setIndustryFilter] = useState<string>("All");
  const [tierFilter, setTierFilter] = useState<string>("All");
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [selectedStates, setSelectedStates] = useState<string[]>([]);
  const [selectedCities, setSelectedCities] = useState<string[]>([]);
  const [selectedLocalities, setSelectedLocalities] = useState<string[]>([]);
  const [selectedWebDomains, setSelectedWebDomains] = useState<string[]>([]);
  const [selectedEmailDomains, setSelectedEmailDomains] = useState<string[]>([]);
  const [domainStatus, setDomainStatus] = useState<string>("all");

  const prospectMeta = useMemo(
    () =>
      state.prospects.map((p) => ({
        p,
        loc: resolveLocationParts({
          location: p.location,
          country: p.country,
          state: p.state,
          city: p.city,
          locality: p.locality,
          area: p.area,
        }),
        dom: resolveDomainInfo(p.website || "", p.contactEmail || ""),
      })),
    [state.prospects]
  );

  const sharedDomainSet = useMemo(() => {
    const counts = new Map<string, number>();
    prospectMeta.forEach(({ dom }) => {
      if (dom.primaryDomain) {
        counts.set(dom.primaryDomain, (counts.get(dom.primaryDomain) ?? 0) + 1);
      }
    });
    const shared = new Set<string>();
    counts.forEach((cnt, d) => {
      if (cnt > 1) shared.add(d);
    });
    return shared;
  }, [prospectMeta]);

  const buildCounts = (fn: (m: (typeof prospectMeta)[number]) => string) => {
    const map = new Map<string, number>();
    prospectMeta.forEach((m) => {
      const v = fn(m).trim();
      if (!v) return;
      map.set(v, (map.get(v) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([value, count]) => ({ value, count }));
  };

  const countryOptions = useMemo(() => buildCounts((m) => m.loc.country), [prospectMeta]);
  const stateOptions = useMemo(() => buildCounts((m) => m.loc.state), [prospectMeta]);
  const cityOptions = useMemo(() => buildCounts((m) => m.loc.city), [prospectMeta]);
  const localityOptions = useMemo(() => buildCounts((m) => m.loc.locality), [prospectMeta]);
  const webDomainOptions = useMemo(() => buildCounts((m) => m.dom.websiteDomain), [prospectMeta]);
  const emailDomainOptions = useMemo(() => buildCounts((m) => m.dom.emailDomain), [prospectMeta]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { All: state.prospects.length };
    ALL_LEAD_STATUSES.forEach((st) => {
      counts[st] = state.prospects.filter((p) => p.status === st).length;
    });
    return counts;
  }, [state.prospects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return prospectMeta
      .filter(({ p, loc, dom }) => {
        if (statusFilter !== "All" && p.status !== statusFilter) return false;
        if (industryFilter !== "All" && p.industry !== industryFilter)
          return false;
        if (tierFilter !== "All" && p.score.tier !== tierFilter) return false;
        if (selectedCountries.length > 0 && !selectedCountries.includes(loc.country))
          return false;
        if (selectedStates.length > 0 && !selectedStates.includes(loc.state))
          return false;
        if (selectedCities.length > 0 && !selectedCities.includes(loc.city))
          return false;
        if (selectedLocalities.length > 0 && !selectedLocalities.includes(loc.locality))
          return false;
        if (selectedWebDomains.length > 0 && !selectedWebDomains.includes(dom.websiteDomain))
          return false;
        if (selectedEmailDomains.length > 0 && !selectedEmailDomains.includes(dom.emailDomain))
          return false;
        if (domainStatus === "missing_website" && dom.websiteClassification !== "missing")
          return false;
        if (domainStatus === "missing_email" && dom.emailClassification !== "missing")
          return false;
        if (
          domainStatus === "email_provider" &&
          dom.emailClassification !== "email_provider"
        )
          return false;
        if (
          domainStatus === "invalid" &&
          dom.websiteClassification !== "invalid" &&
          dom.emailClassification !== "invalid"
        )
          return false;
        if (
          domainStatus === "shared" &&
          (!dom.primaryDomain || !sharedDomainSet.has(dom.primaryDomain))
        )
          return false;
        if (q) {
          const hay = `${p.businessName} ${p.contactName} ${p.contactEmail} ${p.location} ${loc.country} ${loc.state} ${loc.city} ${loc.locality} ${dom.websiteDomain} ${dom.emailDomain} ${p.industry}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.p.score.total - a.p.score.total)
      .map((m) => m.p);
  }, [
    prospectMeta,
    query,
    statusFilter,
    industryFilter,
    tierFilter,
    selectedCountries,
    selectedStates,
    selectedCities,
    selectedLocalities,
    selectedWebDomains,
    selectedEmailDomains,
    domainStatus,
    sharedDomainSet,
  ]);

  const hasSegFilters =
    selectedCountries.length > 0 ||
    selectedStates.length > 0 ||
    selectedCities.length > 0 ||
    selectedLocalities.length > 0 ||
    selectedWebDomains.length > 0 ||
    selectedEmailDomains.length > 0 ||
    domainStatus !== "all";

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Prospects CRM
            </h1>
            <DemoBadge label="LocalStorage Persisted" />
          </div>
          <p className="text-sm text-slate-500">
            Track leads across all 9 pipeline stages, update statuses inline, inspect scores, and log notes.
          </p>
        </div>
        <button
          onClick={() => router.push("/find-leads")}
          className="btn-primary"
        >
          <Search className="h-4 w-4" />
          Find More Leads
        </button>
      </div>

      {/* Status Pipeline Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(["All", ...ALL_LEAD_STATUSES] as string[]).map((st) => {
          const active = statusFilter === st;
          return (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all border ${
                active
                  ? "bg-navy-900 text-white border-navy-900 shadow-sm"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <span>{st}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                  active
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {statusCounts[st] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="card p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by business, contact, email, domain, city, or locality..."
              className="input-field pl-10"
            />
          </div>
          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            className="input-field md:w-48"
          >
            <option value="All">All Industries</option>
            {INDUSTRIES.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="input-field md:w-44"
          >
            <option value="All">All Score Tiers</option>
            <option value="Priority">Priority (75–100)</option>
            <option value="Review">Review (50–74)</option>
            <option value="Deprioritise">Deprioritise (&lt;50)</option>
          </select>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-100">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border border-blue-100 bg-blue-50/35 p-2">
            <MultiSelectFilter
              label="Country"
              placeholder="All"
              options={countryOptions}
              selected={selectedCountries}
              onChange={setSelectedCountries}
            />
            <MultiSelectFilter
              label="State"
              placeholder="All"
              options={stateOptions}
              selected={selectedStates}
              onChange={setSelectedStates}
            />
            <MultiSelectFilter
              label="City"
              placeholder="All"
              options={cityOptions}
              selected={selectedCities}
              onChange={setSelectedCities}
            />
            <MultiSelectFilter
              label="Locality"
              placeholder="All"
              options={localityOptions}
              selected={selectedLocalities}
              onChange={setSelectedLocalities}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl border border-violet-100 bg-violet-50/35 p-2">
            <MultiSelectFilter
              label="Website Domain"
              placeholder="All Web"
              options={webDomainOptions}
              selected={selectedWebDomains}
              onChange={setSelectedWebDomains}
            />
            <MultiSelectFilter
              label="Email Domain"
              placeholder="All Email"
              options={emailDomainOptions}
              selected={selectedEmailDomains}
              onChange={setSelectedEmailDomains}
            />
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Missing / Type
              </label>
              <select
                value={domainStatus}
                onChange={(e) => setDomainStatus(e.target.value)}
                className="input-field !py-1.5 !text-xs bg-white"
              >
                <option value="all">All Domains</option>
                <option value="missing_website">Missing Website</option>
                <option value="missing_email">Missing Email</option>
                <option value="email_provider">Email Provider</option>
                <option value="invalid">Invalid Domain</option>
                <option value="shared">Shared Domain</option>
              </select>
            </div>
          </div>
        </div>

        {(hasSegFilters || query || statusFilter !== "All" || industryFilter !== "All" || tierFilter !== "All") && (
          <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
            <span>
              Matching <strong className="text-slate-900">{filtered.length}</strong> of{" "}
              <strong className="text-slate-900">{state.prospects.length}</strong> prospects
            </span>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setStatusFilter("All");
                setIndustryFilter("All");
                setTierFilter("All");
                setSelectedCountries([]);
                setSelectedStates([]);
                setSelectedCities([]);
                setSelectedLocalities([]);
                setSelectedWebDomains([]);
                setSelectedEmailDomains([]);
                setDomainStatus("all");
              }}
              className="font-semibold text-blue-600 hover:text-blue-700"
            >
              Clear All Filters
            </button>
          </div>
        )}
      </div>

      {/* CRM Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No prospects match these filters"
          description="Clear your search or choose another pipeline status to see your demo leads."
          action={
            <button
              onClick={() => {
                setQuery("");
                setStatusFilter("All");
                setIndustryFilter("All");
                setTierFilter("All");
              }}
              className="btn-secondary"
            >
              Show All Prospects
            </button>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3.5 whitespace-nowrap">Business &amp; Contact</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Category / Locality</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Website</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Scores</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Campaigns</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Status</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Activity</th>
                  <th className="px-5 py-3.5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => {
                  const prospectDrafts = state.drafts.filter(
                    (d) => d.prospectId === p.id
                  );
                  const linkedCampaignIds = new Set<string>();
                  if (p.campaignId) linkedCampaignIds.add(p.campaignId);
                  state.campaigns.forEach((c) => {
                    if (c.leadId === p.id) linkedCampaignIds.add(c.id);
                  });
                  prospectDrafts.forEach((d) => {
                    if (d.campaignId) linkedCampaignIds.add(d.campaignId);
                  });
                  const linkedCampaigns = state.campaigns.filter((c) =>
                    linkedCampaignIds.has(c.id)
                  );

                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <button
                          onClick={() => setSelectedProspectId(p.id)}
                          className="text-left font-semibold text-slate-900 hover:text-blue-600 transition-colors"
                        >
                          {p.businessName}
                        </button>
                        <div className="text-xs text-slate-500">
                          {p.contactName ? `${p.contactName} · ` : ""}
                          {p.contactEmail || "No email"}
                          {p.isDemoEmail && p.contactEmail && (
                            <>
                              {" "}
                              <span className="text-amber-600 font-medium">
                                (demo)
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="text-xs font-medium text-slate-800">
                          {p.businessCategory || p.industry}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {p.location || "Locality not provided"}
                        </div>
                        {(p.state || p.country) && (
                          <div className="text-[10px] text-slate-400">
                            {[p.city, p.state, p.country]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 max-w-[190px] truncate text-xs">
                        {p.website ? (
                          <div>
                            <span className="text-blue-600" title={p.website}>
                              {p.website.replace(/^https?:\/\//i, "")}
                            </span>
                            {p.websiteDomain && (
                              <div className="text-[10px] font-medium text-emerald-700">
                                {p.websiteDomain}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="italic text-slate-400">
                            No web domain
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <ScoreTierBadge
                          tier={p.score.tier}
                          score={p.score.total}
                        />
                        {typeof p.confidenceScore === "number" && (
                          <div className="mt-1 text-[10px] font-semibold text-slate-600">
                            Confidence {p.confidenceScore}/100
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 max-w-[190px]">
                        {linkedCampaigns.length === 0 ? (
                          <span className="text-[11px] text-slate-400">
                            None yet
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {linkedCampaigns.slice(0, 2).map((c) => (
                              <span
                                key={c.id}
                                title={c.name}
                                className="rounded-md bg-violet-50 px-2 py-0.5 text-[10px] font-medium text-violet-700 ring-1 ring-inset ring-violet-200/70 truncate max-w-[160px]"
                              >
                                {c.name}
                              </span>
                            ))}
                            {linkedCampaigns.length > 2 && (
                              <span className="text-[10px] font-medium text-slate-500">
                                +{linkedCampaigns.length - 2}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          value={p.status}
                          onChange={(e) =>
                            updateProspectStatus(
                              p.id,
                              e.target.value as LeadStatus
                            )
                          }
                          aria-label={`Change status for ${p.businessName}`}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                        >
                          {ALL_LEAD_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                        <button
                          onClick={() => setSelectedProspectId(p.id)}
                          className="inline-flex items-center gap-2 hover:text-blue-600"
                          title="Open email history & timeline"
                        >
                          <span className="inline-flex items-center gap-1">
                            <StickyNote className="h-3.5 w-3.5" />
                            {p.notes.length}
                          </span>
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                            {prospectDrafts.length} mail
                          </span>
                        </button>
                        <div className="text-[10px] text-slate-400">
                          {formatRelativeTime(p.lastUpdatedAt)}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setSelectedProspectId(p.id)}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                            title="View Details, Email History & Timeline"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              const cmp = createCampaignForLead(p.id);
                              if (cmp) {
                                router.push(
                                  `/email-generator?campaignId=${encodeURIComponent(
                                    cmp.id
                                  )}&prospectId=${encodeURIComponent(p.id)}`
                                );
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:from-blue-700 hover:to-violet-700 transition-all"
                            title="Create Campaign & open AI Email Generator"
                          >
                            <Megaphone className="h-3.5 w-3.5" />
                            <span className="hidden xl:inline">Create Campaign</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
