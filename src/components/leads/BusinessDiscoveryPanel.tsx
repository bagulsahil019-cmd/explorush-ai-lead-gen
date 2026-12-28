"use client";

import { useMemo, useState } from "react";
import { Check, Loader2, MapPin, Search, Sparkles, UserPlus } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { DISCOVERY_CATEGORIES } from "@/lib/discovery";
import type { DiscoveredBusiness, DiscoveryRegion } from "@/types";
import { DiscoveryMap } from "@/components/leads/DiscoveryMap";

export function BusinessDiscoveryPanel() {
  const { state, saveDiscoveredBusinesses, createQualifiedLeadsFromDiscovery, pushToast } = useApp();
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState<DiscoveryRegion | null>(null);
  const [radius, setRadius] = useState("5");
  const [categories, setCategories] = useState<string[]>(DISCOVERY_CATEGORIES.map((category) => category.id));
  const [selected, setSelected] = useState<string[]>([]);
  const [selectedMarker, setSelectedMarker] = useState<string>();
  const [loading, setLoading] = useState<"geocode" | "discover" | "enrich" | null>(null);
  const [threshold, setThreshold] = useState(60);

  const businesses = state.discoveredBusinesses || [];
  const selectedBusinesses = useMemo(() => businesses.filter((business) => selected.includes(business.id)), [businesses, selected]);

  async function searchRegion() {
    if (!query.trim()) return;
    setLoading("geocode");
    try {
      const response = await fetch("/api/discovery/geocode", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Location lookup failed.");
      setRegion({ ...data.region, radiusKm: Number(radius) || undefined });
    } catch (error) { pushToast("Location lookup failed", error instanceof Error ? error.message : "Try a different locality.", "error"); } finally { setLoading(null); }
  }

  async function discover() {
    if (!region) return pushToast("Choose a region first", "Search for a city, locality, district, or postal code.", "warning");
    setLoading("discover");
    try {
      const response = await fetch("/api/discovery/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ region: { ...region, radiusKm: Number(radius) || undefined }, categories }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Discovery failed.");
      const results = data.businesses as DiscoveredBusiness[];
      saveDiscoveredBusinesses(results);
      setSelected(results.map((business) => business.id));
      pushToast("Discovery complete", `${results.length} real OpenStreetMap business record(s) found.`);
    } catch (error) { pushToast("Discovery failed", error instanceof Error ? error.message : "Overpass could not complete the search.", "error"); } finally { setLoading(null); }
  }

  async function enrichSelected() {
    if (!selectedBusinesses.length) return;
    setLoading("enrich");
    try {
      const enriched = await Promise.all(selectedBusinesses.filter((business) => business.website).map(async (business) => {
        const response = await fetch("/api/discovery/enrich", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ business }) });
        const data = await response.json();
        return response.ok ? data.business as DiscoveredBusiness : business;
      }));
      const updates = new Map(enriched.map((business) => [business.id, business]));
      saveDiscoveredBusinesses(businesses.map((business) => updates.get(business.id) || business));
      pushToast("Enrichment complete", `${enriched.length} website record(s) inspected with source URLs retained.`);
    } finally { setLoading(null); }
  }

  const stats = { email: businesses.filter((business) => business.email).length, website: businesses.filter((business) => business.website).length, missing: businesses.filter((business) => !business.email && !business.website).length, average: businesses.length ? Math.round(businesses.reduce((sum, business) => sum + business.confidence.total, 0) / businesses.length) : 0, qualified: businesses.filter((business) => business.confidence.total >= threshold).length };

  return <section className="card overflow-hidden">
    <div className="border-b border-slate-100 bg-gradient-to-r from-blue-50/70 to-violet-50/70 px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-violet-600" /><h2 className="text-base font-bold text-slate-900">Discover Businesses</h2><span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-700">OpenStreetMap</span></div><p className="mt-1 text-xs text-slate-500">Select a region, query actual OSM businesses through Overpass, then qualify them into the existing CRM.</p></div>
        <div className="flex gap-2"><button className="btn-secondary !px-3 !py-2 !text-xs" onClick={enrichSelected} disabled={loading !== null || !selectedBusinesses.length}><Sparkles className="h-3.5 w-3.5" />{loading === "enrich" ? "Enriching..." : "Enrich websites"}</button><button className="btn-primary !px-3 !py-2 !text-xs" onClick={() => { const result = createQualifiedLeadsFromDiscovery(selected, threshold); pushToast("Lead creation finished", `${result.created} created, ${result.skipped} duplicate(s) skipped.`); }} disabled={!selected.length}><UserPlus className="h-3.5 w-3.5" />Create qualified leads</button></div>
      </div>
    </div>
    <div className="grid gap-4 p-5 lg:grid-cols-[320px_1fr]">
      <div className="space-y-3">
        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Search location</label>
        <div className="flex gap-2"><div className="relative flex-1"><MapPin className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><input className="input-field !pl-8 !text-xs" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void searchRegion(); }} placeholder="City, district, locality, postal code" /></div><button className="btn-secondary !px-2.5" onClick={() => void searchRegion()} disabled={loading !== null}><Search className="h-4 w-4" /></button></div>
        {region && <div className="rounded-lg bg-blue-50 px-3 py-2 text-[11px] text-blue-800"><strong>{region.displayName}</strong><br />{region.lat.toFixed(4)}, {region.lon.toFixed(4)}</div>}
        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Search radius (km)</label><input type="number" min="1" max="50" className="input-field !text-xs" value={radius} onChange={(event) => setRadius(event.target.value)} />
        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Categories</label><div className="grid grid-cols-2 gap-1.5">{DISCOVERY_CATEGORIES.map((category) => <label key={category.id} className="flex items-center gap-1.5 text-[11px] text-slate-600"><input type="checkbox" checked={categories.includes(category.id)} onChange={() => setCategories((current) => current.includes(category.id) ? current.filter((item) => item !== category.id) : [...current, category.id])} />{category.label}</label>)}</div>
        <button className="btn-primary w-full justify-center" onClick={() => void discover()} disabled={loading !== null || !region}>{loading === "discover" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}{loading === "discover" ? "Discovering..." : "Start discovery"}</button>
        <div className="border-t border-slate-100 pt-3"><label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Qualification threshold: {threshold}</label><input type="range" min="0" max="100" value={threshold} onChange={(event) => setThreshold(Number(event.target.value))} className="w-full" /></div>
      </div>
      <DiscoveryMap region={region} businesses={businesses} selectedId={selectedMarker} onSelect={(id) => { setSelectedMarker(id); setSelected((current) => current.includes(id) ? current : [...current, id]); }} />
    </div>
    <div className="grid grid-cols-2 gap-2 border-y border-slate-100 bg-slate-50/60 px-5 py-3 text-[11px] sm:grid-cols-5"><span><strong className="block text-lg text-slate-900">{businesses.length}</strong>Discovered</span><span><strong className="block text-lg text-emerald-700">{stats.email}</strong>With email</span><span><strong className="block text-lg text-blue-700">{stats.website}</strong>With website</span><span><strong className="block text-lg text-amber-700">{stats.missing}</strong>Missing contact</span><span><strong className="block text-lg text-violet-700">{stats.average}</strong>Avg confidence · {stats.qualified} qualified</span></div>
    <div className="max-h-[360px] overflow-auto"><table className="w-full text-left text-xs"><thead className="sticky top-0 z-10 bg-white shadow-sm"><tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400"><th className="px-4 py-2"><input type="checkbox" checked={businesses.length > 0 && selected.length === businesses.length} onChange={(event) => setSelected(event.target.checked ? businesses.map((business) => business.id) : [])} /></th><th className="px-3 py-2">Business</th><th className="px-3 py-2">Category / location</th><th className="px-3 py-2">Contact</th><th className="px-3 py-2">Confidence</th></tr></thead><tbody>{businesses.map((business) => <tr key={business.id} onClick={() => setSelectedMarker(business.id)} className={`cursor-pointer border-b border-slate-50 ${selectedMarker === business.id ? "bg-violet-50" : "hover:bg-slate-50"}`}><td className="px-4 py-2"><input type="checkbox" checked={selected.includes(business.id)} onChange={() => setSelected((current) => current.includes(business.id) ? current.filter((id) => id !== business.id) : [...current, business.id])} onClick={(event) => event.stopPropagation()} /></td><td className="px-3 py-2 font-semibold text-slate-800">{business.businessName}<div className="font-normal text-slate-400">{business.website || "No website"}</div></td><td className="px-3 py-2 text-slate-600">{business.businessCategory}<div className="text-slate-400">{business.locality || business.city}</div></td><td className="px-3 py-2 text-slate-600">{business.email || business.phone || "Not found"}</td><td className="px-3 py-2"><span className="font-bold text-violet-700">{business.confidence.total}/100</span>{business.confidence.reasons.length > 0 && <div className="text-[10px] text-slate-400">{business.confidence.reasons[0]}</div>}</td></tr>)}</tbody></table>{!businesses.length && <div className="p-8 text-center text-xs text-slate-400">No discovery results yet. Search a region to begin.</div>}</div>
  </section>;
}
