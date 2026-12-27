"use client";

import React, { useMemo, useState } from "react";
import {
  FileSpreadsheet,
  Search,
  Trash2,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  Copy,
  UserPlus,
  RotateCcw,
  ArrowUpDown,
  MapPin,
  Mail,
  Globe,
  ShieldQuestion,
  Layers,
  Table2,
  ChevronDown,
  ChevronRight,
  X,
} from "lucide-react";
import type {
  ParsedDataset,
  ParsedDatasetRow,
} from "@/lib/spreadsheet-parser";
import {
  domainClassificationLabel,
  groupItemsByDomain,
  resolveDomainInfo,
  resolveLocationParts,
} from "@/lib/segregation";
import { cn, formatShortDate } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { MultiSelectFilter } from "@/components/leads/MultiSelectFilter";

type RowFilter = "all" | "valid" | "duplicates" | "issues";
type PresenceFilter = "all" | "yes" | "no";
type ScoreBandFilter = "all" | "lte40" | "lte60" | "gte75" | "gt80";
type ConfidenceSort = "default" | "asc" | "desc";
type DomainStatusFilter =
  | "all"
  | "missing_website"
  | "missing_email"
  | "missing_both"
  | "business_website"
  | "email_provider"
  | "invalid"
  | "shared";
type DatasetViewMode = "table" | "domain_groups";

const PAGE_SIZE = 50;

export interface LeadCreationSummary {
  created: number;
  skipped: number;
  failed: number;
  timestamp: string;
}

export function UploadedDatasetCard({
  dataset,
  onUploadAnother,
  onClear,
  onImportRows,
  lastCreationSummary,
}: {
  dataset: ParsedDataset;
  onUploadAnother: () => void;
  onClear: () => void;
  onImportRows: (rows: ParsedDatasetRow[]) => LeadCreationSummary;
  lastCreationSummary?: LeadCreationSummary | null;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<RowFilter>("all");
  const [emailFilter, setEmailFilter] = useState<PresenceFilter>("all");
  const [websiteFilter, setWebsiteFilter] = useState<PresenceFilter>("all");
  const [localitySelect, setLocalitySelect] = useState<string>("All");
  const [localitySearch, setLocalitySearch] = useState<string>("");
  const [scoreBand, setScoreBand] = useState<ScoreBandFilter>("all");
  const [scoreSort, setScoreSort] = useState<ConfidenceSort>("default");

  // New Location Segregation states (multi-select)
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [selectedStates, setSelectedStates] = useState<string[]>([]);
  const [selectedCities, setSelectedCities] = useState<string[]>([]);
  const [selectedLocalities, setSelectedLocalities] = useState<string[]>([]);
  const [areaSearch, setAreaSearch] = useState<string>("");

  // New Domain Segregation states
  const [selectedWebsiteDomains, setSelectedWebsiteDomains] = useState<string[]>([]);
  const [selectedEmailDomains, setSelectedEmailDomains] = useState<string[]>([]);
  const [domainSearch, setDomainSearch] = useState<string>("");
  const [domainStatus, setDomainStatus] = useState<DomainStatusFilter>("all");

  // UI view controls
  const [showSegregation, setShowSegregation] = useState(true);
  const [viewMode, setViewMode] = useState<DatasetViewMode>("table");
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState(1);
  const [inspectRow, setInspectRow] = useState<ParsedDatasetRow | null>(null);

  const mappedSummary = useMemo(() => {
    return Object.entries(dataset.columnMapping).map(([field, col]) => ({
      field,
      col,
    }));
  }, [dataset.columnMapping]);

  // Normalized location & domain lookup per row
  const rowMeta = useMemo(() => {
    return dataset.rows.map((row) => {
      const loc =
        row.locationParts ||
        resolveLocationParts({
          location: row.mapped.location,
          country: row.mapped.country,
          state: row.mapped.state,
          city: row.mapped.city,
          locality: row.mapped.locality || row.locality,
          area: row.mapped.area,
        });
      const dom =
        row.domainInfo ||
        resolveDomainInfo(row.mapped.website || "", row.mapped.contactEmail || "");
      return { row, loc, dom };
    });
  }, [dataset.rows]);

  // Shared domain counts (business domains appearing >= 2 times)
  const sharedDomainSet = useMemo(() => {
    const counts = new Map<string, number>();
    rowMeta.forEach(({ dom }) => {
      if (dom.primaryDomain) {
        counts.set(dom.primaryDomain, (counts.get(dom.primaryDomain) ?? 0) + 1);
      }
    });
    const shared = new Set<string>();
    counts.forEach((cnt, domain) => {
      if (cnt > 1) shared.add(domain);
    });
    return shared;
  }, [rowMeta]);

  const buildCounts = (extractor: (m: (typeof rowMeta)[number]) => string) => {
    const map = new Map<string, number>();
    rowMeta.forEach((m) => {
      const val = extractor(m).trim();
      if (!val) return;
      map.set(val, (map.get(val) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([value, count]) => ({ value, count }));
  };

  const countryOptions = useMemo(() => buildCounts((m) => m.loc.country), [rowMeta]);
  const stateOptions = useMemo(() => buildCounts((m) => m.loc.state), [rowMeta]);
  const cityOptions = useMemo(() => buildCounts((m) => m.loc.city), [rowMeta]);
  const localityMultiOptions = useMemo(
    () => buildCounts((m) => m.loc.locality || m.row.locality),
    [rowMeta]
  );

  const websiteDomainOptions = useMemo(() => {
    const map = new Map<string, number>();
    rowMeta.forEach(({ dom }) => {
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
  }, [rowMeta]);

  const emailDomainOptions = useMemo(() => {
    const map = new Map<string, { count: number; cls: string }>();
    rowMeta.forEach(({ dom }) => {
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
  }, [rowMeta]);

  const localityOptions = useMemo(() => {
    const counts = new Map<string, number>();
    dataset.rows.forEach((r) => {
      const loc = (r.locality || r.mapped.location || "").trim();
      if (!loc) return;
      counts.set(loc, (counts.get(loc) ?? 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [dataset.rows]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    filter !== "all" ||
    emailFilter !== "all" ||
    websiteFilter !== "all" ||
    localitySelect !== "All" ||
    Boolean(localitySearch.trim()) ||
    scoreBand !== "all" ||
    scoreSort !== "default" ||
    selectedCountries.length > 0 ||
    selectedStates.length > 0 ||
    selectedCities.length > 0 ||
    selectedLocalities.length > 0 ||
    Boolean(areaSearch.trim()) ||
    selectedWebsiteDomains.length > 0 ||
    selectedEmailDomains.length > 0 ||
    Boolean(domainSearch.trim()) ||
    domainStatus !== "all";

  const resetAllFilters = () => {
    setSearch("");
    setFilter("all");
    setEmailFilter("all");
    setWebsiteFilter("all");
    setLocalitySelect("All");
    setLocalitySearch("");
    setScoreBand("all");
    setScoreSort("default");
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

  const filteredMeta = useMemo(() => {
    const q = search.trim().toLowerCase();
    const locQ = localitySearch.trim().toLowerCase();
    const areaQ = areaSearch.trim().toLowerCase();
    const domQ = domainSearch.trim().toLowerCase();

    const list = rowMeta.filter(({ row, loc, dom }) => {
      // Status pill filter
      if (filter === "valid" && (!row.isValid || row.isDuplicate)) return false;
      if (filter === "duplicates" && !row.isDuplicate) return false;
      if (
        filter === "issues" &&
        row.issues.length === 0 &&
        row.missingFields.length === 0
      ) {
        return false;
      }

      // 1. Existing Email filter
      const hasEmail = Boolean(row.mapped.contactEmail.trim());
      if (emailFilter === "yes" && !hasEmail) return false;
      if (emailFilter === "no" && hasEmail) return false;

      // 2. Existing Website filter
      const hasWebsite = Boolean(row.mapped.website.trim());
      if (websiteFilter === "yes" && !hasWebsite) return false;
      if (websiteFilter === "no" && hasWebsite) return false;

      // 3. Existing Locality dropdown + search
      const rowLoc = (loc.locality || row.locality || row.mapped.location || "").trim();
      const rowLocFull = `${row.mapped.location || ""} ${loc.area} ${loc.locality} ${loc.city} ${loc.state} ${loc.country}`
        .trim()
        .toLowerCase();
      if (
        localitySelect !== "All" &&
        rowLoc.toLowerCase() !== localitySelect.toLowerCase()
      ) {
        return false;
      }
      if (locQ && !rowLocFull.includes(locQ)) {
        return false;
      }

      // 4. Confidence Score threshold filter
      const score = row.confidence?.total ?? 0;
      if (scoreBand === "lte40" && score > 40) return false;
      if (scoreBand === "lte60" && score > 60) return false;
      if (scoreBand === "gte75" && score < 75) return false;
      if (scoreBand === "gt80" && score <= 80) return false;

      // NEW: Location Segregation hierarchy filters (multi-select)
      if (
        selectedCountries.length > 0 &&
        !selectedCountries.includes(loc.country)
      ) {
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
        !selectedLocalities.includes(loc.locality || row.locality)
      ) {
        return false;
      }
      if (areaQ && !rowLocFull.includes(areaQ)) {
        return false;
      }

      // NEW: Domain Segregation filters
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
        const hayDom = `${dom.websiteDomain} ${dom.emailDomain} ${row.mapped.website} ${row.mapped.contactEmail}`.toLowerCase();
        if (!hayDom.includes(domQ)) return false;
      }
      if (domainStatus === "missing_website" && dom.websiteClassification !== "missing") {
        return false;
      }
      if (domainStatus === "missing_email" && dom.emailClassification !== "missing") {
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

      // General search across all preserved columns
      if (q) {
        const joined = Object.values(row.raw).join(" ").toLowerCase();
        if (!joined.includes(q)) return false;
      }

      return true;
    });

    if (scoreSort === "asc") {
      return [...list].sort(
        (a, b) => (a.row.confidence?.total ?? 0) - (b.row.confidence?.total ?? 0)
      );
    }
    if (scoreSort === "desc") {
      return [...list].sort(
        (a, b) => (b.row.confidence?.total ?? 0) - (a.row.confidence?.total ?? 0)
      );
    }
    return list;
  }, [
    rowMeta,
    search,
    filter,
    emailFilter,
    websiteFilter,
    localitySelect,
    localitySearch,
    scoreBand,
    scoreSort,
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
  ]);

  const filteredRows = useMemo(
    () => filteredMeta.map((m) => m.row),
    [filteredMeta]
  );

  const totalPages = Math.max(1, Math.ceil(filteredMeta.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedMeta = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredMeta.slice(start, start + PAGE_SIZE);
  }, [filteredMeta, safePage]);

  const domainGroups = useMemo(
    () => groupItemsByDomain(filteredMeta, (m) => m.dom),
    [filteredMeta]
  );

  const importableRows = useMemo(
    () =>
      filteredRows
        .filter((r) => r.isValid && !r.isDuplicate)
        .sort(
          (a, b) => (b.confidence?.total ?? 0) - (a.confidence?.total ?? 0)
        ),
    [filteredRows]
  );

  const avgConfidence = useMemo(() => {
    if (filteredRows.length === 0) return 0;
    const sum = filteredRows.reduce((s, r) => s + (r.confidence?.total ?? 0), 0);
    return Math.round(sum / filteredRows.length);
  }, [filteredRows]);

  const withEmailCount = useMemo(
    () => dataset.rows.filter((r) => Boolean(r.mapped.contactEmail.trim())).length,
    [dataset.rows]
  );
  const withWebsiteCount = useMemo(
    () => dataset.rows.filter((r) => Boolean(r.mapped.website.trim())).length,
    [dataset.rows]
  );
  const missingWebDomainCount = useMemo(
    () => rowMeta.filter((m) => m.dom.websiteClassification === "missing").length,
    [rowMeta]
  );
  const missingEmailDomainCount = useMemo(
    () => rowMeta.filter((m) => m.dom.emailClassification === "missing").length,
    [rowMeta]
  );
  const invalidDomainCount = useMemo(
    () =>
      rowMeta.filter(
        (m) =>
          m.dom.websiteClassification === "invalid" ||
          m.dom.emailClassification === "invalid"
      ).length,
    [rowMeta]
  );
  const freeProviderCount = useMemo(
    () => rowMeta.filter((m) => m.dom.emailClassification === "email_provider").length,
    [rowMeta]
  );

  // Active filter chips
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
      })
    }
    if (domainStatus !== "all") {
      chips.push({
        key: "dst",
        label: `Domain Status: ${domainStatus.replace(/_/g, " ")}`,
        onRemove: () => setDomainStatus("all"),
      });
    }
    if (emailFilter !== "all") {
      chips.push({
        key: "ef",
        label: emailFilter === "yes" ? "Has Email" : "No Email",
        onRemove: () => setEmailFilter("all"),
      });
    }
    if (websiteFilter !== "all") {
      chips.push({
        key: "wf",
        label: websiteFilter === "yes" ? "Has Website" : "No Website",
        onRemove: () => setWebsiteFilter("all"),
      });
    }
    if (localitySelect !== "All") {
      chips.push({
        key: "ls",
        label: `Locality: ${localitySelect}`,
        onRemove: () => setLocalitySelect("All"),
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
    emailFilter,
    websiteFilter,
    localitySelect,
    scoreBand,
  ]);

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? true),
    }));
  };

  return (
    <div className="card overflow-hidden">
      {/* Card Header */}
      <div className="border-b border-slate-100 bg-slate-50/75 p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/80">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {dataset.fileName}
                </h2>
                <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                  {dataset.fileType}
                </span>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-inset ring-blue-200">
                  {filteredRows.length} / {dataset.stats.totalRows} matching
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Sheet: <strong>{dataset.sheetName}</strong> · Uploaded{" "}
                {formatShortDate(dataset.uploadedAt)} · {dataset.headers.length}{" "}
                columns · Avg Confidence:{" "}
                <strong className="text-slate-800">{avgConfidence}/100</strong>
                {sharedDomainSet.size > 0
                  ? ` · ${sharedDomainSet.size} shared domain(s)`
                  : ""}
                {dataset.stats.blankRowsSkipped > 0
                  ? ` · ${dataset.stats.blankRowsSkipped} blank row(s) skipped`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onImportRows(importableRows)}
              disabled={importableRows.length === 0}
              className="btn-primary !py-2 !px-3.5 !text-xs"
              title="Creates leads prioritised from highest to lowest confidence score"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Create Leads ({importableRows.length})
            </button>
            <button
              type="button"
              onClick={onUploadAnother}
              className="btn-secondary !py-2 !px-3 !text-xs"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Replace File
            </button>
            <button
              type="button"
              onClick={onClear}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors"
              title="Clear uploaded dataset"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Creation Result Banner */}
        {lastCreationSummary && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
            <span className="font-semibold inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Lead creation complete (prioritised by confidence score)
            </span>
            <div className="flex flex-wrap items-center gap-3 font-medium">
              <span className="text-emerald-700">
                Created: {lastCreationSummary.created}
              </span>
              <span className="text-amber-800">
                Duplicates Skipped: {lastCreationSummary.skipped}
              </span>
              <span
                className={
                  lastCreationSummary.failed > 0
                    ? "text-rose-700"
                    : "text-slate-600"
                }
              >
                Failed: {lastCreationSummary.failed}
              </span>
            </div>
          </div>
        )}

        {/* Summary Stat Pills */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
            <CheckCircle2 className="h-3 w-3" />
            Valid Unique: {dataset.stats.validRows}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 font-semibold text-sky-700 ring-1 ring-inset ring-sky-200">
            <Mail className="h-3 w-3" />
            With Email: {withEmailCount} (Unverified)
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 font-semibold text-violet-700 ring-1 ring-inset ring-violet-200">
            <Globe className="h-3 w-3" />
            With Website: {withWebsiteCount} (Unverified)
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
            <Copy className="h-3 w-3" />
            Duplicates: {dataset.stats.duplicateRows}
          </span>
          {invalidDomainCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
              <AlertTriangle className="h-3 w-3" />
              Invalid Domains: {invalidDomainCount}
            </span>
          )}
          {freeProviderCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
              Free Email Providers: {freeProviderCount}
            </span>
          )}
        </div>

        {/* Unified Filtering Toolbar */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Intelligent Lead Filters &amp; Segregation
            </span>
            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <button
                type="button"
                onClick={() => setShowSegregation((v) => !v)}
                className="font-semibold text-violet-700 hover:text-violet-900"
              >
                {showSegregation ? "Hide" : "Show"} Location &amp; Domain Filters
              </button>
              <span className="text-slate-500">
                Matching:{" "}
                <strong className="text-slate-900">{filteredRows.length}</strong>{" "}
                of{" "}
                <strong className="text-slate-900">
                  {dataset.stats.totalRows}
                </strong>
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700"
                >
                  <RotateCcw className="h-3 w-3" />
                  Clear All Filters
                </button>
              )}
            </div>
          </div>

          {/* Row 1: Existing 4 Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                1. Existing Email
              </label>
              <select
                value={emailFilter}
                onChange={(e) => {
                  setEmailFilter(e.target.value as PresenceFilter);
                  setPage(1);
                }}
                className="input-field !py-1.5 !text-xs"
              >
                <option value="all">All ({dataset.stats.totalRows})</option>
                <option value="yes">With Email ({withEmailCount})</option>
                <option value="no">
                  Without Email ({dataset.stats.totalRows - withEmailCount})
                </option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                2. Existing Website
              </label>
              <select
                value={websiteFilter}
                onChange={(e) => {
                  setWebsiteFilter(e.target.value as PresenceFilter);
                  setPage(1);
                }}
                className="input-field !py-1.5 !text-xs"
              >
                <option value="all">All ({dataset.stats.totalRows})</option>
                <option value="yes">With Website ({withWebsiteCount})</option>
                <option value="no">
                  Without Website ({dataset.stats.totalRows - withWebsiteCount})
                </option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                3. Locality
              </label>
              <select
                value={localitySelect}
                onChange={(e) => {
                  setLocalitySelect(e.target.value);
                  setPage(1);
                }}
                className="input-field !py-1.5 !text-xs min-w-0 w-full"
                aria-label="Select locality"
              >
                <option value="All">All Localities</option>
                {localityOptions.map(([loc, cnt]) => (
                  <option key={loc} value={loc}>
                    {loc} ({cnt})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Search Locality
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400" />
                <input
                  value={localitySearch}
                  onChange={(e) => {
                    setLocalitySearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Type area / city..."
                  className="input-field !py-1.5 !pl-7 !text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                4. Confidence Score
              </label>
              <select
                value={scoreBand}
                onChange={(e) => {
                  setScoreBand(e.target.value as ScoreBandFilter);
                  setPage(1);
                }}
                className="input-field !py-1.5 !text-xs"
              >
                <option value="all">All Scores (0–100)</option>
                <option value="lte40">Very Low (≤ 40)</option>
                <option value="lte60">Low–Medium (≤ 60)</option>
                <option value="gte75">High (≥ 75)</option>
                <option value="gt80">Above 80 (&gt; 80)</option>
              </select>
            </div>
          </div>

          {/* Row 2: New Structured LOCATION & DOMAIN Segregation Groups */}
          {showSegregation && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 pt-2.5 border-t border-slate-100">
              {/* LOCATION GROUP */}
              <div className="rounded-xl border border-blue-100 bg-blue-50/35 p-2.5 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-blue-700">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    Location Segregation (Country → State → City → Locality)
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
                    placeholder="Search area, neighbourhood, or region..."
                    className="input-field !py-1.5 !pl-7 !text-xs bg-white"
                  />
                </div>
              </div>

              {/* DOMAIN GROUP */}
              <div className="rounded-xl border border-violet-100 bg-violet-50/35 p-2.5 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-violet-700">
                  <span className="inline-flex items-center gap-1">
                    <Globe className="h-3 w-3" />
                    Domain Segregation (Website &amp; Email Domains)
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
                      Missing / Type
                    </label>
                    <select
                      value={domainStatus}
                      onChange={(e) => {
                        setDomainStatus(e.target.value as DomainStatusFilter);
                        setPage(1);
                      }}
                      className="input-field !py-1.5 !text-xs bg-white"
                      aria-label="Filter by domain status"
                    >
                      <option value="all">All Records</option>
                      <option value="missing_website">
                        Missing Website Domain ({missingWebDomainCount})
                      </option>
                      <option value="missing_email">
                        Missing Email Domain ({missingEmailDomainCount})
                      </option>
                      <option value="missing_both">Missing Both Domains</option>
                      <option value="business_website">Business Website Only</option>
                      <option value="email_provider">
                        Email Provider Only ({freeProviderCount})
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
                    placeholder="Search specific domain (e.g. example.com, gmail.com)..."
                    className="input-field !py-1.5 !pl-7 !text-xs bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Active filter chips */}
          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                Active:
              </span>
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-semibold text-blue-700 hover:bg-blue-100"
                >
                  <span>{chip.label}</span>
                  <X className="h-2.5 w-2.5" />
                </button>
              ))}
            </div>
          )}

          {/* Row 3: Search + Sort + View Mode + Status Pills */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search all columns..."
                  className="input-field !py-1.5 !pl-8 !text-xs"
                />
              </div>
              <div className="relative">
                <ArrowUpDown className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400" />
                <select
                  value={scoreSort}
                  onChange={(e) =>
                    setScoreSort(e.target.value as ConfidenceSort)
                  }
                  className="input-field !py-1.5 !pl-7 !text-xs w-auto"
                  aria-label="Sort by confidence score"
                >
                  <option value="default">Original Row Order</option>
                  <option value="asc">Least Confidence First (Asc)</option>
                  <option value="desc">Highest Confidence First (Desc)</option>
                </select>
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors",
                    viewMode === "table"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  <Table2 className="h-3 w-3" />
                  Table
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("domain_groups")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors",
                    viewMode === "domain_groups"
                      ? "bg-white text-violet-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  <Layers className="h-3 w-3" />
                  Group by Domain
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: `All (${dataset.stats.totalRows})` },
                  { id: "valid", label: `Valid (${dataset.stats.validRows})` },
                  {
                    id: "duplicates",
                    label: `Dup (${dataset.stats.duplicateRows})`,
                  },
                  {
                    id: "issues",
                    label: `Issues (${
                      dataset.rows.filter(
                        (r) => r.issues.length > 0 || r.missingFields.length > 0
                      ).length
                    })`,
                  },
                ] as Array<{ id: RowFilter; label: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setFilter(t.id);
                    setPage(1);
                  }}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    filter === t.id
                      ? "bg-navy-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Auto-Detected Column Mapping Chips */}
        {mappedSummary.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
            <span className="font-semibold uppercase tracking-wider text-slate-400 mr-1">
              Auto-mapped:
            </span>
            {mappedSummary.map(({ field, col }) => (
              <span
                key={field}
                className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-slate-600"
              >
                <span className="font-semibold text-slate-800">{col}</span> →{" "}
                <span className="text-violet-700">{field}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Independently Scrollable Full Dataset Area */}
      <div className="max-h-[460px] w-full overflow-auto border-b border-slate-100">
        {filteredMeta.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-xs font-medium text-slate-600">
              No records match your selected filters.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="btn-secondary !py-1.5 !px-3 !text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Filters
              </button>
            )}
          </div>
        ) : viewMode === "domain_groups" ? (
          <div className="p-3 space-y-2.5 bg-slate-50/40">
            {domainGroups.map((group) => {
              const gKey = `${group.classification}:${group.domain}`;
              const isOpen = expandedGroups[gKey] ?? true;
              return (
                <div
                  key={gKey}
                  className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleGroup(gKey)}
                    className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-100/70 transition-colors text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      {isOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      )}
                      <span className="text-xs font-bold text-slate-900 truncate">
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
                          Shared ({group.items.length})
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-slate-600 tabular-nums shrink-0">
                      {group.items.length} lead(s)
                    </span>
                  </button>
                  {isOpen && (
                    <div className="divide-y divide-slate-100">
                      {group.items.map(({ row, loc, dom }) => (
                        <div
                          key={row.rowIndex}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs hover:bg-blue-50/30"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900">
                              {row.mapped.businessName || `Row #${row.rowIndex}`}
                            </span>
                            <span className="ml-2 text-[11px] text-slate-500">
                              {[loc.locality, loc.city, loc.state]
                                .filter(Boolean)
                                .join(" · ") || "No location"}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="text-slate-500 truncate max-w-[190px]">
                              {row.mapped.contactEmail || "No email"}
                            </span>
                            {dom.websiteDomain && (
                              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                                {dom.websiteDomain}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setInspectRow(row)}
                              className="font-bold text-blue-600 hover:underline tabular-nums"
                            >
                              {row.confidence.total}/100
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-100/95 backdrop-blur-sm text-[11px] font-semibold uppercase tracking-wider text-slate-600 shadow-[0_1px_0_#e2e8f0]">
              <tr>
                <th className="px-3.5 py-2.5 whitespace-nowrap">#</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() =>
                      setScoreSort((prev) =>
                        prev === "asc"
                          ? "desc"
                          : prev === "desc"
                          ? "default"
                          : "asc"
                      )
                    }
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                    title="Click to cycle confidence sorting"
                  >
                    Confidence
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">Status</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">Extracted Domains</th>
                {dataset.headers.map((header) => (
                  <th
                    key={header}
                    className="px-3.5 py-2.5 whitespace-nowrap max-w-[260px]"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {pagedMeta.map(({ row, dom }) => {
                const conf = row.confidence;
                const barColor =
                  conf.total >= 75
                    ? "bg-emerald-500"
                    : conf.total >= 45
                    ? "bg-amber-500"
                    : "bg-rose-500";
                const textColor =
                  conf.total >= 75
                    ? "text-emerald-700"
                    : conf.total >= 45
                    ? "text-amber-700"
                    : "text-rose-700";

                return (
                  <tr
                    key={row.rowIndex}
                    className={cn(
                      "transition-colors hover:bg-blue-50/40",
                      row.isDuplicate && "bg-amber-50/35",
                      !row.isValid && "bg-rose-50/35"
                    )}
                  >
                    <td className="px-3.5 py-2.5 text-slate-400 tabular-nums whitespace-nowrap">
                      {row.rowIndex}
                    </td>

                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setInspectRow(row)}
                        className="group flex flex-col gap-1 text-left"
                        title="Click for confidence breakdown"
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "font-bold tabular-nums",
                              textColor
                            )}
                          >
                            {conf.total}/100
                          </span>
                          <span className="rounded bg-slate-100 px-1 py-0.5 text-[9px] font-medium text-slate-500 group-hover:bg-blue-100 group-hover:text-blue-700">
                            {conf.verificationStatus === "needs_review"
                              ? "Review"
                              : conf.verificationStatus === "incomplete"
                              ? "Incomplete"
                              : "Unverified"}
                          </span>
                        </div>
                        <div className="h-1.5 w-20 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={cn("h-full rounded-full", barColor)}
                            style={{ width: `${conf.total}%` }}
                          />
                        </div>
                      </button>
                    </td>

                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      {!row.isValid ? (
                        <span
                          title={row.issues.join("; ")}
                          className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700"
                        >
                          Invalid
                        </span>
                      ) : row.isDuplicate ? (
                        <span
                          title={row.duplicateReason}
                          className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
                        >
                          Duplicate
                        </span>
                      ) : row.issues.length > 0 ? (
                        <span
                          title={row.issues.join("; ")}
                          className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-800"
                        >
                          Check
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Valid
                        </span>
                      )}
                    </td>

                    {/* Extracted Domain Classification Cell */}
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <div className="flex flex-col gap-0.5 text-[10px]">
                        <span className="inline-flex items-center gap-1">
                          <Globe className="h-2.5 w-2.5 text-slate-400" />
                          {dom.websiteClassification === "business" ? (
                            <span className="font-semibold text-emerald-700">
                              {dom.websiteDomain}
                            </span>
                          ) : dom.websiteClassification === "invalid" ? (
                            <span className="font-semibold text-rose-600">
                              Invalid web domain
                            </span>
                          ) : (
                            <span className="italic text-slate-400">
                              No web domain
                            </span>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-2.5 w-2.5 text-slate-400" />
                          {dom.emailClassification === "business" ? (
                            <span className="font-medium text-blue-700">
                              {dom.emailDomain}
                            </span>
                          ) : dom.emailClassification === "email_provider" ? (
                            <span className="font-medium text-indigo-600">
                              {dom.emailDomain} (provider)
                            </span>
                          ) : dom.emailClassification === "invalid" ? (
                            <span className="font-semibold text-rose-600">
                              Invalid email domain
                            </span>
                          ) : (
                            <span className="italic text-slate-400">
                              No email domain
                            </span>
                          )}
                        </span>
                      </div>
                    </td>

                    {dataset.headers.map((header) => {
                      const value = row.raw[header];
                      return (
                        <td
                          key={header}
                          className="px-3.5 py-2.5 text-slate-700 whitespace-nowrap max-w-[280px] truncate"
                          title={value || "Missing"}
                        >
                          {value ? (
                            value
                          ) : (
                            <span className="italic text-slate-300">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer Status Bar + Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 px-4 py-2.5 text-[11px] text-slate-500">
        <span>
          Showing{" "}
          <strong>
            {viewMode === "domain_groups"
              ? `${domainGroups.length} domain group(s)`
              : `${pagedMeta.length} of ${filteredMeta.length}`}
          </strong>{" "}
          ({dataset.stats.totalRows} total) · Click any confidence score for breakdown
        </span>
        <div className="flex items-center gap-3">
          {viewMode === "table" && totalPages > 1 && (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 disabled:opacity-40"
              >
                Prev
              </button>
              <span className="tabular-nums">
                Page {safePage}/{totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
          <span className="inline-flex items-center gap-1 text-slate-400">
            <ShieldQuestion className="h-3.5 w-3.5" />
            Presence &amp; syntax checked only — not live-verified
          </span>
        </div>
      </div>

      {/* Confidence Score Breakdown Modal */}
      {inspectRow && (
        <Modal
          open={Boolean(inspectRow)}
          onClose={() => setInspectRow(null)}
          title={
            inspectRow.mapped.businessName || `Row #${inspectRow.rowIndex}`
          }
          description={`Confidence Score: ${inspectRow.confidence.total}/100 (${inspectRow.confidence.tier}) · Not live-verified`}
          maxWidth="max-w-md"
        >
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
              <strong>Verification distinction:</strong> Email and website
              presence/syntax are checked locally. No SMTP ping or live HTTP
              verification is performed automatically, so the final 3
              verification points remain unallocated.
            </div>
            {inspectRow.locationParts && (
              <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-2.5 text-[11px] text-slate-700">
                <strong className="text-blue-800">Location Hierarchy:</strong>{" "}
                {[
                  inspectRow.locationParts.country,
                  inspectRow.locationParts.state,
                  inspectRow.locationParts.city,
                  inspectRow.locationParts.locality,
                  inspectRow.locationParts.area,
                ]
                  .filter(Boolean)
                  .join(" → ") || "Not provided"}
              </div>
            )}
            <div className="space-y-2.5">
              {inspectRow.confidence.breakdown.map((cat) => (
                <div
                  key={cat.label}
                  className="rounded-xl border border-slate-200 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between font-semibold text-slate-800">
                    <span>{cat.label}</span>
                    <span className="tabular-nums">
                      {cat.score}/{cat.maxScore}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-600"
                      style={{
                        width: `${Math.round((cat.score / cat.maxScore) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">{cat.note}</p>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
