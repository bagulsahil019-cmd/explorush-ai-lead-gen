"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  MapPin,
  Globe,
  Megaphone,
  UploadCloud,
  RefreshCw,
  ArrowUpDown,
  Building2,
  Mail,
  SlidersHorizontal,
  Layers,
  LayoutGrid,
  X,
  RotateCcw,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  ALL_LEAD_STATUSES,
  INDUSTRIES,
  TARGET_SERVICES,
  cn,
} from "@/lib/utils";
import {
  domainClassificationLabel,
  groupItemsByDomain,
  resolveDomainInfo,
  resolveLocationParts,
} from "@/lib/segregation";
import {
  DemoBadge,
  LeadStatusBadge,
  ScoreTierBadge,
} from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { UploadDatasetModal } from "@/components/leads/UploadDatasetModal";
import {
  UploadedDatasetCard,
  type LeadCreationSummary,
} from "@/components/leads/UploadedDatasetCard";
import { MultiSelectFilter } from "@/components/leads/MultiSelectFilter";
import { BusinessDiscoveryPanel } from "@/components/leads/BusinessDiscoveryPanel";
import {
  loadUploadedDataset,
  mapIndustryValue,
  mapServiceValue,
  saveUploadedDataset,
  type ParsedDataset,
  type ParsedDatasetRow,
} from "@/lib/spreadsheet-parser";

type SortKey = "score_desc" | "score_asc" | "name_asc" | "recent";
type PresenceFilter = "all" | "yes" | "no";
type ScoreBandFilter = "all" | "lte40" | "lte60" | "gte75" | "gt80";
type DomainStatusFilter =
  | "all"
  | "missing_website"
  | "missing_email"
  | "missing_both"
  | "business_website"
  | "email_provider"
  | "invalid"
  | "shared";
type LeadViewMode = "grid" | "domain_groups";

const LEADS_PAGE_SIZE = 12;

export default function FindLeadsPage() {
  const router = useRouter();
  const {
    state,
    setSelectedProspectId,
    runAuditForProspect,
    addProspectsBatch,
    createCampaignForLead,
    discoverMoreDemoLeads,
    remainingDiscoverableCount,
    pushToast,
  } = useApp();

  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState<string>("All");
  const [location, setLocation] = useState<string>("All");
  const [service, setService] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [emailPresence, setEmailPresence] = useState<PresenceFilter>("all");
  const [websitePresence, setWebsitePresence] = useState<PresenceFilter>("all");
  const [scoreBand, setScoreBand] = useState<ScoreBandFilter>("all");
  const [sortBy, setSortBy] = useState<SortKey>("score_desc");
  const [auditingId, setAuditingId] = useState<string | null>(null);
  const [searchingAnim, setSearchingAnim] = useState(false);
  const [showMoreFilters, setShowMoreFilters] = useState(true);

  // Location Segregation (multi-select)
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [selectedStates, setSelectedStates] = useState<string[]>([]);
  const [selectedCities, setSelectedCities] = useState<string[]>([]);
  const [selectedLocalities, setSelectedLocalities] = useState<string[]>([]);
  const [areaSearch, setAreaSearch] = useState("");

  // Domain Segregation
  const [selectedWebsiteDomains, setSelectedWebsiteDomains] = useState<string[]>([]);
  const [selectedEmailDomains, setSelectedEmailDomains] = useState<string[]>([]);
  const [domainSearch, setDomainSearch] = useState("");
  const [domainStatus, setDomainStatus] = useState<DomainStatusFilter>("all");

  // View & Pagination
  const [viewMode, setViewMode] = useState<LeadViewMode>("grid");
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState(1);

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadedDataset, setUploadedDataset] = useState<ParsedDataset | null>(
    null
  );
  const [creationSummary, setCreationSummary] =
    useState<LeadCreationSummary | null>(null);

  useEffect(() => {
    const stored = loadUploadedDataset();
    if (stored) setUploadedDataset(stored);
  }, []);

  // Derive normalized location & domain metadata for every prospect
  const prospectMeta = useMemo(() => {
    return state.prospects.map((p) => {
      const loc = resolveLocationParts({
        location: p.location,
        country: p.country,
        state: p.state,
        city: p.city,
        locality: p.locality,
        area: p.area,
      });
      const dom = resolveDomainInfo(p.website || "", p.contactEmail || "");
      return { p, loc, dom };
    });
  }, [state.prospects]);

  const sharedDomainSet = useMemo(() => {
    const counts = new Map<string, number>();
    prospectMeta.forEach(({ dom }) => {
      if (dom.primaryDomain) {
        counts.set(dom.primaryDomain, (counts.get(dom.primaryDomain) ?? 0) + 1);
      }
    });
    const shared = new Set<string>();
    counts.forEach((cnt, domKey) => {
      if (cnt > 1) shared.add(domKey);
    });
    return shared;
  }, [prospectMeta]);

  const locationOptions = useMemo(() => {
    const cities = new Set(
      prospectMeta.map((m) => m.loc.city || m.p.city).filter(Boolean)
    );
    return Array.from(cities).sort();
  }, [prospectMeta]);

  const buildCounts = (extractor: (m: (typeof prospectMeta)[number]) => string) => {
    const map = new Map<string, number>();
    prospectMeta.forEach((m) => {
      const val = extractor(m).trim();
      if (!val) return;
      map.set(val, (map.get(val) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([value, count]) => ({ value, count }));
  };

  const countryOptions = useMemo(() => buildCounts((m) => m.loc.country), [prospectMeta]);
  const stateOptions = useMemo(() => buildCounts((m) => m.loc.state), [prospectMeta]);
  const cityOptions = useMemo(() => buildCounts((m) => m.loc.city), [prospectMeta]);
  const localityMultiOptions = useMemo(
    () => buildCounts((m) => m.loc.locality),
    [prospectMeta]
  );

  const websiteDomainOptions = useMemo(() => {
    const map = new Map<string, number>();
    prospectMeta.forEach(({ dom }) => {
      if (dom.websiteDomain) {
        map.set(dom.websiteDomain, (map.get(dom.websiteDomain) ?? 0) + 1);
      }
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([value, count]) => ({
        value,
        count,
        badge: count > 1 ? "Shared" : undefined,
      }));
  }, [prospectMeta]);

  const emailDomainOptions = useMemo(() => {
    const map = new Map<string, { count: number; cls: string }>();
    prospectMeta.forEach(({ dom }) => {
      if (dom.emailDomain) {
        const prev = map.get(dom.emailDomain);
        map.set(dom.emailDomain, {
          count: (prev?.count ?? 0) + 1,
          cls: dom.emailClassification,
        });
      }
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
      .map(([value, meta]) => ({
        value,
        count: meta.count,
        badge: meta.cls === "email_provider" ? "Provider" : undefined,
      }));
  }, [prospectMeta]);

  const missingWebDomainCount = useMemo(
    () => prospectMeta.filter((m) => m.dom.websiteClassification === "missing").length,
    [prospectMeta]
  );
  const missingEmailDomainCount = useMemo(
    () => prospectMeta.filter((m) => m.dom.emailClassification === "missing").length,
    [prospectMeta]
  );
  const freeProviderCount = useMemo(
    () => prospectMeta.filter((m) => m.dom.emailClassification === "email_provider").length,
    [prospectMeta]
  );
  const invalidDomainCount = useMemo(
    () =>
      prospectMeta.filter(
        (m) =>
          m.dom.websiteClassification === "invalid" ||
          m.dom.emailClassification === "invalid"
      ).length,
    [prospectMeta]
  );

  const filteredMeta = useMemo(() => {
    const q = query.trim().toLowerCase();
    const areaQ = areaSearch.trim().toLowerCase();
    const domQ = domainSearch.trim().toLowerCase();

    const list = prospectMeta.filter(({ p, loc, dom }) => {
      if (industry !== "All" && p.industry !== industry) return false;
      if (location !== "All" && loc.city !== location && p.city !== location) {
        return false;
      }
      if (service !== "All" && p.targetService !== service) return false;
      if (statusFilter !== "All" && p.status !== statusFilter) return false;

      // Presence filters
      const hasEmail = Boolean(p.contactEmail.trim());
      if (emailPresence === "yes" && !hasEmail) return false;
      if (emailPresence === "no" && hasEmail) return false;

      const hasWebsite = Boolean(p.website.trim());
      if (websitePresence === "yes" && !hasWebsite) return false;
      if (websitePresence === "no" && hasWebsite) return false;

      // Confidence / Lead score filter (uses confidenceScore when available else score.total)
      const effectiveScore =
        typeof p.confidenceScore === "number" ? p.confidenceScore : p.score.total;
      if (scoreBand === "lte40" && effectiveScore > 40) return false;
      if (scoreBand === "lte60" && effectiveScore > 60) return false;
      if (scoreBand === "gte75" && effectiveScore < 75) return false;
      if (scoreBand === "gt80" && effectiveScore <= 80) return false;

      // Location Segregation filters (multi-select)
      if (selectedCountries.length > 0 && !selectedCountries.includes(loc.country)) {
        return false;
      }
      if (selectedStates.length > 0 && !selectedStates.includes(loc.state)) {
        return false;
      }
      if (selectedCities.length > 0 && !selectedCities.includes(loc.city)) {
        return false;
      }
      if (
        selectedLocalities.length > 0 &&
        !selectedLocalities.includes(loc.locality)
      ) {
        return false;
      }
      if (areaQ) {
        const locHay = `${p.location} ${loc.area} ${loc.locality} ${loc.city} ${loc.state} ${loc.country}`.toLowerCase();
        if (!locHay.includes(areaQ)) return false;
      }

      // Domain Segregation filters
      if (
        selectedWebsiteDomains.length > 0 &&
        !selectedWebsiteDomains.includes(dom.websiteDomain)
      ) {
        return false;
      }
      if (
        selectedEmailDomains.length > 0 &&
        !selectedEmailDomains.includes(dom.emailDomain)
      ) {
        return false;
      }
      if (domQ) {
        const domHay = `${dom.websiteDomain} ${dom.emailDomain} ${p.website} ${p.contactEmail}`.toLowerCase();
        if (!domHay.includes(domQ)) return false;
      }
      if (
        domainStatus === "missing_website" &&
        dom.websiteClassification !== "missing"
      ) {
        return false;
      }
      if (
        domainStatus === "missing_email" &&
        dom.emailClassification !== "missing"
      ) {
        return false;
      }
      if (
        domainStatus === "missing_both" &&
        !(
          dom.websiteClassification === "missing" &&
          dom.emailClassification === "missing"
        )
      ) {
        return false;
      }
      if (
        domainStatus === "business_website" &&
        dom.websiteClassification !== "business"
      ) {
        return false;
      }
      if (
        domainStatus === "email_provider" &&
        dom.emailClassification !== "email_provider"
      ) {
        return false;
      }
      if (
        domainStatus === "invalid" &&
        dom.websiteClassification !== "invalid" &&
        dom.emailClassification !== "invalid"
      ) {
        return false;
      }
      if (
        domainStatus === "shared" &&
        (!dom.primaryDomain || !sharedDomainSet.has(dom.primaryDomain))
      ) {
        return false;
      }

      if (q) {
        const hay = `${p.businessName} ${p.industry} ${p.businessCategory || ""} ${p.location} ${loc.country} ${loc.state} ${loc.city} ${loc.locality} ${dom.websiteDomain} ${dom.emailDomain} ${p.description} ${p.website} ${p.contactName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === "score_desc") return b.p.score.total - a.p.score.total;
      if (sortBy === "score_asc") return a.p.score.total - b.p.score.total;
      if (sortBy === "name_asc")
        return a.p.businessName.localeCompare(b.p.businessName);
      return (
        new Date(b.p.addedAt).getTime() - new Date(a.p.addedAt).getTime()
      );
    });
  }, [
    prospectMeta,
    query,
    industry,
    location,
    service,
    statusFilter,
    emailPresence,
    websitePresence,
    scoreBand,
    selectedCountries,
    selectedStates,
    selectedCities,
    selectedLocalities,
    areaSearch,
    selectedWebsiteDomains,
    selectedEmailDomains,
    domainSearch,
    domainStatus,
    sharedDomainSet,
    sortBy,
  ]);

  const filtered = useMemo(() => filteredMeta.map((m) => m.p), [filteredMeta]);
  const domainGroups = useMemo(
    () => groupItemsByDomain(filteredMeta, (m) => m.dom),
    [filteredMeta]
  );

  const totalPages = Math.max(1, Math.ceil(filteredMeta.length / LEADS_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedMeta = useMemo(() => {
    const start = (safePage - 1) * LEADS_PAGE_SIZE;
    return filteredMeta.slice(start, start + LEADS_PAGE_SIZE);
  }, [filteredMeta, safePage]);

  const activeFilterCount =
    (query.trim() ? 1 : 0) +
    (industry !== "All" ? 1 : 0) +
    (location !== "All" ? 1 : 0) +
    (service !== "All" ? 1 : 0) +
    (statusFilter !== "All" ? 1 : 0) +
    (emailPresence !== "all" ? 1 : 0) +
    (websitePresence !== "all" ? 1 : 0) +
    (scoreBand !== "all" ? 1 : 0) +
    selectedCountries.length +
    selectedStates.length +
    selectedCities.length +
    selectedLocalities.length +
    (areaSearch.trim() ? 1 : 0) +
    selectedWebsiteDomains.length +
    selectedEmailDomains.length +
    (domainSearch.trim() ? 1 : 0) +
    (domainStatus !== "all" ? 1 : 0);

  const activeChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];
    selectedCountries.forEach((v) =>
      chips.push({
        key: `c:${v}`,
        label: `Country: ${v}`,
        onRemove: () => setSelectedCountries((p) => p.filter((x) => x !== v)),
      })
    );
    selectedStates.forEach((v) =>
      chips.push({
        key: `s:${v}`,
        label: `State: ${v}`,
        onRemove: () => setSelectedStates((p) => p.filter((x) => x !== v)),
      })
    );
    selectedCities.forEach((v) =>
      chips.push({
        key: `ci:${v}`,
        label: `City: ${v}`,
        onRemove: () => setSelectedCities((p) => p.filter((x) => x !== v)),
      })
    );
    selectedLocalities.forEach((v) =>
      chips.push({
        key: `l:${v}`,
        label: `Locality: ${v}`,
        onRemove: () => setSelectedLocalities((p) => p.filter((x) => x !== v)),
      })
    );
    if (areaSearch.trim()) {
      chips.push({
        key: "area",
        label: `Area: "${areaSearch.trim()}"`,
        onRemove: () => setAreaSearch(""),
      });
    }
    selectedWebsiteDomains.forEach((v) =>
      chips.push({
        key: `wd:${v}`,
        label: `Web Domain: ${v}`,
        onRemove: () => setSelectedWebsiteDomains((p) => p.filter((x) => x !== v)),
      })
    );
    selectedEmailDomains.forEach((v) =>
      chips.push({
        key: `ed:${v}`,
        label: `Email Domain: ${v}`,
        onRemove: () => setSelectedEmailDomains((p) => p.filter((x) => x !== v)),
      })
    );
    if (domainSearch.trim()) {
      chips.push({
        key: "ds",
        label: `Domain: "${domainSearch.trim()}"`,
        onRemove: () => setDomainSearch(""),
      });
    }
    if (domainStatus !== "all") {
      chips.push({
        key: "dst",
        label: `Domain Status: ${domainStatus.replace(/_/g, " ")}`,
        onRemove: () => setDomainStatus("all"),
      });
    }
    if (emailPresence !== "all") {
      chips.push({
        key: "ep",
        label: emailPresence === "yes" ? "Has Email" : "No Email",
        onRemove: () => setEmailPresence("all"),
      });
    }
    if (websitePresence !== "all") {
      chips.push({
        key: "wp",
        label: websitePresence === "yes" ? "Has Website" : "No Website",
        onRemove: () => setWebsitePresence("all"),
      });
    }
    if (scoreBand !== "all") {
      chips.push({
        key: "sb",
        label: `Score: ${scoreBand}`,
        onRemove: () => setScoreBand("all"),
      });
    }
    return chips;
  }, [
    selectedCountries,
    selectedStates,
    selectedCities,
    selectedLocalities,
    areaSearch,
    selectedWebsiteDomains,
    selectedEmailDomains,
    domainSearch,
    domainStatus,
    emailPresence,
    websitePresence,
    scoreBand,
  ]);

  const handleSimulatedSearch = () => {
    setSearchingAnim(true);
    window.setTimeout(() => {
      setSearchingAnim(false);
    }, 350);
  };

  const handleAudit = async (id: string) => {
    setAuditingId(id);
    await runAuditForProspect(id);
    setAuditingId(null);
  };

  const handleDatasetExtracted = (dataset: ParsedDataset) => {
    setUploadedDataset(dataset);
    setCreationSummary(null);
    saveUploadedDataset(dataset);
    pushToast(
      "Dataset extracted",
      `${dataset.stats.totalRows} records loaded from ${dataset.fileName} (${dataset.stats.duplicateRows} duplicates flagged).`
    );
  };

  const handleClearDataset = () => {
    setUploadedDataset(null);
    setCreationSummary(null);
    saveUploadedDataset(null);
    pushToast("Dataset cleared", "Removed the uploaded file from Find Leads.", "info");
  };

  const handleImportDatasetRows = (
    rows: ParsedDatasetRow[]
  ): LeadCreationSummary => {
    const result = addProspectsBatch(
      rows.map((row) => ({
        businessName: row.mapped.businessName,
        industry: mapIndustryValue(
          row.mapped.industry || row.mapped.description
        ),
        businessCategory: row.mapped.industry || undefined,
        location: row.mapped.location || row.locality || "",
        country: row.locationParts?.country || row.mapped.country || undefined,
        state: row.locationParts?.state || row.mapped.state || undefined,
        city: row.locationParts?.city || row.mapped.city || undefined,
        locality: row.locationParts?.locality || row.mapped.locality || row.locality || undefined,
        area: row.locationParts?.area || row.mapped.area || undefined,
        website: row.mapped.website || "",
        contactName: row.mapped.contactName || "",
        contactRole: row.mapped.contactRole || "",
        contactEmail: row.mapped.contactEmail || "",
        phone: row.mapped.phone || "",
        companySize: row.mapped.companySize || "",
        description: row.mapped.description || "",
        targetService: mapServiceValue(row.mapped.targetService),
        confidenceScore: row.confidence?.total,
        sourceDatasetId: uploadedDataset?.id,
        sourceDatasetName: uploadedDataset?.fileName,
      }))
    );

    const summary: LeadCreationSummary = {
      ...result,
      timestamp: new Date().toISOString(),
    };
    setCreationSummary(summary);
    return summary;
  };

  const resetFilters = () => {
    setQuery("");
    setIndustry("All");
    setLocation("All");
    setService("All");
    setStatusFilter("All");
    setEmailPresence("all");
    setWebsitePresence("all");
    setScoreBand("all");
    setSelectedCountries([]);
    setSelectedStates([]);
    setSelectedCities([]);
    setSelectedLocalities([]);
    setAreaSearch("");
    setSelectedWebsiteDomains([]);
    setSelectedEmailDomains([]);
    setDomainSearch("");
    setDomainStatus("all");
    setPage(1);
  };

  const renderLeadCard = ({ p, loc, dom }: (typeof prospectMeta)[number]) => (
    <div key={p.id} className="card-hover p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <LeadStatusBadge status={p.status} />
            <ScoreTierBadge tier={p.score.tier} score={p.score.total} />
            {typeof p.confidenceScore === "number" && (
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap",
                  p.confidenceScore >= 75
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                    : p.confidenceScore >= 45
                    ? "bg-amber-50 text-amber-800 ring-amber-200"
                    : "bg-rose-50 text-rose-700 ring-rose-200"
                )}
              >
                Confidence {p.confidenceScore}/100
              </span>
            )}
            {dom.primaryDomain && sharedDomainSet.has(dom.primaryDomain) && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                Shared Domain
              </span>
            )}
            {p.sourceDatasetName && (
              <span
                className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 truncate max-w-[140px]"
                title={`Source: ${p.sourceDatasetName}`}
              >
                {p.sourceDatasetName}
              </span>
            )}
          </div>
          <button
            onClick={() => setSelectedProspectId(p.id)}
            className="text-left text-base font-bold text-slate-900 hover:text-blue-600 transition-colors"
          >
            {p.businessName}
          </button>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Building2 className="h-3.5 w-3.5 text-slate-400" />
              {p.businessCategory || p.industry}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              {[loc.locality, loc.city, loc.state, loc.country]
                .filter(Boolean)
                .join(", ") || p.location || "Locality not provided"}
            </span>
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
        {p.description || "No business description provided in source record."}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl bg-slate-50/80 border border-slate-100 p-3 text-xs">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-1.5 text-blue-600 truncate">
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate" title={p.website || "Not provided"}>
              {p.website || (
                <span className="text-slate-400 italic">Not provided</span>
              )}
            </span>
          </div>
          <span className="text-[10px] text-slate-500 pl-5 truncate">
            {dom.websiteClassification === "business" ? (
              <>
                Domain: <strong className="text-emerald-700">{dom.websiteDomain}</strong>
              </>
            ) : dom.websiteClassification === "invalid" ? (
              <span className="font-semibold text-rose-600">Invalid web domain</span>
            ) : (
              <span className="italic text-slate-400">No website domain</span>
            )}
          </span>
        </div>
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-1.5 text-slate-600 truncate">
            <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate" title={p.contactEmail || "Not provided"}>
              {p.contactEmail || (
                <span className="text-slate-400 italic">Not provided</span>
              )}
            </span>
            {p.isDemoEmail && p.contactEmail && (
              <span className="rounded bg-amber-100 px-1 py-0.5 text-[9px] font-semibold text-amber-800 shrink-0">
                DEMO
              </span>
            )}
          </div>
          <span className="text-[10px] text-slate-500 pl-5 truncate">
            {dom.emailClassification === "business" ? (
              <>
                Domain: <strong className="text-blue-700">{dom.emailDomain}</strong>
              </>
            ) : dom.emailClassification === "email_provider" ? (
              <span className="font-medium text-indigo-600">
                {dom.emailDomain} (provider)
              </span>
            ) : dom.emailClassification === "invalid" ? (
              <span className="font-semibold text-rose-600">Invalid email domain</span>
            ) : (
              <span className="italic text-slate-400">No email domain</span>
            )}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 mt-auto border-t border-slate-100">
        <span className="text-[11px] font-medium text-violet-700 bg-violet-50 rounded-lg px-2.5 py-1">
          Fit: {p.targetService}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleAudit(p.id)}
            disabled={auditingId === p.id}
            className="btn-secondary !py-1.5 !px-3 !text-xs"
          >
            <Globe
              className={cn(
                "h-3.5 w-3.5",
                auditingId === p.id && "animate-spin"
              )}
            />
            {auditingId === p.id
              ? "Auditing..."
              : p.audit
              ? "Re-audit"
              : "Audit Website"}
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
            className="btn-primary !py-1.5 !px-3 !text-xs"
          >
            <Megaphone className="h-3.5 w-3.5" />
            Create Campaign
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Find Leads
            </h1>
            <DemoBadge label="Demo Catalog" />
          </div>
          <p className="text-sm text-slate-500">
            Segregate and filter leads by location hierarchy, website &amp; email domains, industry, and Explorush service fit.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {remainingDiscoverableCount > 0 && (
            <button onClick={discoverMoreDemoLeads} className="btn-secondary">
              <RefreshCw className="h-4 w-4" />
              Discover More ({remainingDiscoverableCount} left)
            </button>
          )}
          <button
            onClick={() => setUploadModalOpen(true)}
            className="btn-primary"
          >
            <UploadCloud className="h-4 w-4" />
            Upload CSV / Excel File
          </button>
        </div>
      </div>

      <BusinessDiscoveryPanel />

      {/* Extracted Uploaded Dataset Card (Independently Scrollable) */}
      {uploadedDataset && (
        <UploadedDatasetCard
          dataset={uploadedDataset}
          onUploadAnother={() => setUploadModalOpen(true)}
          onClear={handleClearDataset}
          onImportRows={handleImportDatasetRows}
          lastCreationSummary={creationSummary}
        />
      )}

      {/* Discovery & Segregation Filter Bar */}
      <div className="card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search business name, city, locality, domain, website, or contact..."
              className="input-field pl-10"
            />
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
            <select
              value={industry}
              onChange={(e) => {
                setIndustry(e.target.value);
                setPage(1);
              }}
              className="input-field sm:w-44"
              aria-label="Filter by industry"
            >
              <option value="All">All Industries</option>
              {INDUSTRIES.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>

            <select
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setPage(1);
              }}
              className="input-field sm:w-40"
              aria-label="Filter by location"
            >
              <option value="All">All Cities</option>
              {locationOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>

            <div className="relative col-span-2 sm:col-span-1">
              <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="input-field pl-8 pr-7 sm:w-40"
                aria-label="Sort prospects"
              >
                <option value="score_desc">Highest Score</option>
                <option value="score_asc">Lowest Score</option>
                <option value="name_asc">Name (A–Z)</option>
                <option value="recent">Recently Added</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowMoreFilters((v) => !v)}
              className={cn(
                "btn-secondary whitespace-nowrap col-span-1",
                (activeFilterCount > 0 || showMoreFilters) &&
                  "border-blue-300 bg-blue-50/70 text-blue-700"
              )}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white leading-none">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <button
              onClick={handleSimulatedSearch}
              className="btn-primary whitespace-nowrap col-span-1"
            >
              <Search className={cn("h-4 w-4", searchingAnim && "animate-spin")} />
              Search
            </button>
          </div>
        </div>

        {showMoreFilters && (
          <div className="space-y-3 pt-3 border-t border-slate-100">
            {/* Organized LOCATION & DOMAIN Segregation Groups */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {/* LOCATION */}
              <div className="rounded-xl border border-blue-100 bg-blue-50/35 p-3 space-y-2.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-blue-700">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    Location (Country → State → City → Locality)
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <MultiSelectFilter
                    label="Country"
                    placeholder="All"
                    options={countryOptions}
                    selected={selectedCountries}
                    onChange={(v) => {
                      setSelectedCountries(v);
                      setPage(1);
                    }}
                  />
                  <MultiSelectFilter
                    label="State"
                    placeholder="All"
                    options={stateOptions}
                    selected={selectedStates}
                    onChange={(v) => {
                      setSelectedStates(v);
                      setPage(1);
                    }}
                  />
                  <MultiSelectFilter
                    label="City"
                    placeholder="All"
                    options={cityOptions}
                    selected={selectedCities}
                    onChange={(v) => {
                      setSelectedCities(v);
                      setPage(1);
                    }}
                  />
                  <MultiSelectFilter
                    label="Locality"
                    placeholder="All"
                    options={localityMultiOptions}
                    selected={selectedLocalities}
                    onChange={(v) => {
                      setSelectedLocalities(v);
                      setPage(1);
                    }}
                  />
                </div>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400" />
                  <input
                    value={areaSearch}
                    onChange={(e) => {
                      setAreaSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search city, locality, area or neighbourhood..."
                    className="input-field !py-1.5 !pl-7 !text-xs bg-white"
                  />
                </div>
              </div>

              {/* DOMAIN */}
              <div className="rounded-xl border border-violet-100 bg-violet-50/35 p-3 space-y-2.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-violet-700">
                  <span className="inline-flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5" />
                    Domain (Website, Email &amp; Missing)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <MultiSelectFilter
                    label="Website Domain"
                    placeholder="All Web"
                    options={websiteDomainOptions}
                    selected={selectedWebsiteDomains}
                    onChange={(v) => {
                      setSelectedWebsiteDomains(v);
                      setPage(1);
                    }}
                  />
                  <MultiSelectFilter
                    label="Email Domain"
                    placeholder="All Email"
                    options={emailDomainOptions}
                    selected={selectedEmailDomains}
                    onChange={(v) => {
                      setSelectedEmailDomains(v);
                      setPage(1);
                    }}
                  />
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Missing Domain
                    </label>
                    <select
                      value={domainStatus}
                      onChange={(e) => {
                        setDomainStatus(e.target.value as DomainStatusFilter);
                        setPage(1);
                      }}
                      className="input-field !py-1.5 !text-xs bg-white"
                      aria-label="Filter leads by missing domain or type"
                    >
                      <option value="all">All Domains</option>
                      <option value="missing_website">
                        Missing Website ({missingWebDomainCount})
                      </option>
                      <option value="missing_email">
                        Missing Email ({missingEmailDomainCount})
                      </option>
                      <option value="missing_both">Missing Both</option>
                      <option value="business_website">Business Website</option>
                      <option value="email_provider">
                        Email Provider ({freeProviderCount})
                      </option>
                      <option value="invalid">
                        Invalid Domain ({invalidDomainCount})
                      </option>
                      <option value="shared">
                        Shared Domain ({sharedDomainSet.size})
                      </option>
                    </select>
                  </div>
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400" />
                  <input
                    value={domainSearch}
                    onChange={(e) => {
                      setDomainSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search domain (e.g. example.com, gmail.com)..."
                    className="input-field !py-1.5 !pl-7 !text-xs bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Secondary Existing Filters */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Existing Email
                </label>
                <select
                  value={emailPresence}
                  onChange={(e) => {
                    setEmailPresence(e.target.value as PresenceFilter);
                    setPage(1);
                  }}
                  className="input-field !py-1.5 !text-xs"
                >
                  <option value="all">All</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Existing Website
                </label>
                <select
                  value={websitePresence}
                  onChange={(e) => {
                    setWebsitePresence(e.target.value as PresenceFilter);
                    setPage(1);
                  }}
                  className="input-field !py-1.5 !text-xs"
                >
                  <option value="all">All</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Confidence / Score
                </label>
                <select
                  value={scoreBand}
                  onChange={(e) => {
                    setScoreBand(e.target.value as ScoreBandFilter);
                    setPage(1);
                  }}
                  className="input-field !py-1.5 !text-xs"
                >
                  <option value="all">All (0–100)</option>
                  <option value="lte40">≤ 40</option>
                  <option value="lte60">≤ 60</option>
                  <option value="gte75">≥ 75</option>
                  <option value="gt80">&gt; 80</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Target Service
                </label>
                <select
                  value={service}
                  onChange={(e) => {
                    setService(e.target.value);
                    setPage(1);
                  }}
                  className="input-field !py-1.5 !text-xs"
                >
                  <option value="All">All Services</option>
                  {TARGET_SERVICES.map((srv) => (
                    <option key={srv} value={srv}>
                      {srv}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Lead Status
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="input-field !py-1.5 !text-xs"
                >
                  <option value="All">All Statuses</option>
                  {ALL_LEAD_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Active filter indicator chips */}
        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
              Active filters:
            </span>
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onRemove}
                className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3" />
              </button>
            ))}
          </div>
        )}

        {/* Summary & View Mode Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Showing{" "}
              <strong className="text-slate-900">{filtered.length}</strong> of{" "}
              <strong className="text-slate-900">
                {state.prospects.length}
              </strong>{" "}
              leads
            </span>
            {sharedDomainSet.size > 0 && (
              <button
                type="button"
                onClick={() => {
                  setDomainStatus(domainStatus === "shared" ? "all" : "shared");
                  setViewMode("domain_groups");
                  setPage(1);
                }}
                className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200 hover:bg-amber-100"
              >
                {sharedDomainSet.size} shared domain(s)
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors",
                  viewMode === "grid"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode("domain_groups")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors",
                  viewMode === "domain_groups"
                    ? "bg-white text-violet-700 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                )}
              >
                <Layers className="h-3.5 w-3.5" />
                Group by Domain
              </button>
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear All Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results Area */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching prospects found"
          description="Try clearing or widening your location, domain, industry, or score filters."
          action={
            <button onClick={resetFilters} className="btn-secondary">
              Clear All Filters
            </button>
          }
        />
      ) : viewMode === "domain_groups" ? (
        <div className="space-y-3">
          {domainGroups.map((group) => {
            const gKey = `${group.classification}:${group.domain}`;
            const isOpen = expandedGroups[gKey] ?? true;
            return (
              <div key={gKey} className="card overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedGroups((prev) => ({
                      ...prev,
                      [gKey]: !(prev[gKey] ?? true),
                    }))
                  }
                  className="w-full flex items-center justify-between gap-3 px-5 py-3.5 bg-slate-50/80 hover:bg-slate-100/80 transition-colors text-left border-b border-slate-100"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                    <Globe className="h-4 w-4 text-blue-600 shrink-0" />
                    <span className="text-sm font-bold text-slate-900 truncate">
                      {group.domain}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        group.classification === "business" &&
                          "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200",
                        group.classification === "email_provider" &&
                          "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200",
                        group.classification === "invalid" &&
                          "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200",
                        group.classification === "missing" &&
                          "bg-slate-100 text-slate-600"
                      )}
                    >
                      {domainClassificationLabel(group.classification)}
                    </span>
                    {group.isShared && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        Shared by {group.items.length} businesses
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-slate-600 tabular-nums shrink-0">
                    {group.items.length} lead(s)
                  </span>
                </button>
                {isOpen && (
                  <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4 bg-slate-50/30">
                    {group.items.map(renderLeadCard)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {pagedMeta.map(renderLeadCard)}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 card px-4 py-3 text-xs text-slate-600">
              <span>
                Showing{" "}
                <strong>{(safePage - 1) * LEADS_PAGE_SIZE + 1}</strong>–
                <strong>
                  {Math.min(safePage * LEADS_PAGE_SIZE, filteredMeta.length)}
                </strong>{" "}
                of <strong>{filteredMeta.length}</strong> leads
              </span>
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn-secondary !py-1.5 !px-3 !text-xs disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="font-semibold tabular-nums">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="btn-secondary !py-1.5 !px-3 !text-xs disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Upload CSV / Excel Modal */}
      <UploadDatasetModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onExtracted={handleDatasetExtracted}
      />
    </div>
  );
}
