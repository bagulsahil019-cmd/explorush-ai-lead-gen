import type { DiscoveredBusiness, DiscoveryRegion, Industry } from "@/types";
import { calculateDataConfidence, calculateDiscoveryOpportunity } from "@/lib/confidence";

export const DISCOVERY_CATEGORIES = [
  { id: "restaurant", label: "Restaurants", tags: [["amenity", "restaurant"]] },
  { id: "cafe", label: "Cafés", tags: [["amenity", "cafe"]] },
  { id: "fast_food", label: "Fast food", tags: [["amenity", "fast_food"]] },
  { id: "bakery", label: "Bakeries", tags: [["shop", "bakery"]] },
  { id: "confectionery", label: "Sweet shops", tags: [["shop", "confectionery"]] },
  { id: "juice_bar", label: "Juice shops", tags: [["amenity", "juice_bar"]] },
  { id: "ice_cream", label: "Ice cream shops", tags: [["amenity", "ice_cream"]] },
  { id: "food_court", label: "Food courts", tags: [["amenity", "food_court"]] },
  { id: "hotel", label: "Hotels", tags: [["tourism", "hotel"]] },
  { id: "caterer", label: "Caterers", tags: [["craft", "caterer"]] },
] as const;

const OVERPASS_URL = process.env.OVERPASS_API_URL || "https://overpass-api.de/api/interpreter";
const NOMINATIM_URL = process.env.NOMINATIM_BASE_URL || "https://nominatim.openstreetmap.org";
const resultCache = new Map<string, { at: number; value: DiscoveredBusiness[] }>();
let lastRequestAt = 0;

async function politeFetch(url: string, init?: RequestInit) {
  const wait = Math.max(0, 1000 - (Date.now() - lastRequestAt));
  if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
  lastRequestAt = Date.now();
  return fetch(url, init);
}

export async function geocodePlace(query: string): Promise<DiscoveryRegion> {
  const response = await politeFetch(`${NOMINATIM_URL}/search?format=jsonv2&addressdetails=1&polygon_geojson=1&limit=1&q=${encodeURIComponent(query)}`, {
    headers: { Accept: "application/json", "User-Agent": process.env.OSM_USER_AGENT || "Explorush/1.0 (local lead discovery)" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Nominatim returned HTTP ${response.status}`);
  const results = (await response.json()) as Array<{ display_name: string; lat: string; lon: string; boundingbox: string[]; geojson?: unknown }>;
  const item = results[0];
  if (!item) throw new Error("No matching location was found. Try a city, locality, postal code, or district.");
  return { displayName: item.display_name, lat: Number(item.lat), lon: Number(item.lon), south: Number(item.boundingbox[0]), north: Number(item.boundingbox[1]), west: Number(item.boundingbox[2]), east: Number(item.boundingbox[3]), boundaryGeoJson: item.geojson };
}

function categoryForTags(tags: Record<string, string>) {
  const match = DISCOVERY_CATEGORIES.find((category) => category.tags.some(([key, value]) => tags[key] === value));
  return match?.label || tags.amenity || tags.shop || tags.tourism || "Business";
}

function industryForCategory(category: string): Industry {
  return /hotel/i.test(category) ? "Local Restaurant" : "Local Restaurant";
}

function text(tags: Record<string, string>, ...keys: string[]) {
  return keys.map((key) => tags[key]).find((value) => value?.trim())?.trim() || "";
}

function mapElement(element: { type: "node" | "way" | "relation"; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }, region: DiscoveryRegion): DiscoveredBusiness | null {
  const tags = element.tags || {};
  const name = text(tags, "name", "official_name", "brand");
  const coordinates = element.lat !== undefined && element.lon !== undefined ? { lat: element.lat, lon: element.lon } : element.center;
  if (!name || !coordinates) return null;
  const category = categoryForTags(tags);
  const website = text(tags, "contact:website", "website", "url");
  const normalizedWebsite = website && /^https?:\/\//i.test(website) ? website : website ? `https://${website}` : "";
  const email = text(tags, "contact:email", "email");
  const phone = text(tags, "contact:phone", "phone", "contact:mobile");
  const address = [text(tags, "addr:housenumber"), text(tags, "addr:street"), text(tags, "addr:suburb", "addr:neighbourhood")].filter(Boolean).join(" ");
  const city = text(tags, "addr:city", "addr:town", "addr:municipality") || region.displayName.split(",")[0];
  const locality = text(tags, "addr:suburb", "addr:neighbourhood", "addr:village");
  const confidence = calculateDataConfidence({ businessName: name, phone, website: normalizedWebsite, email, address, city, locality, sourceId: `${element.type}/${element.id}` });
  const business: DiscoveredBusiness = {
    id: `osm_${element.type}_${element.id}`,
    businessName: name,
    businessCategory: category,
    industry: industryForCategory(category),
    location: [address, locality, city, text(tags, "addr:state"), text(tags, "addr:country")].filter(Boolean).join(", ") || region.displayName,
    country: text(tags, "addr:country"), state: text(tags, "addr:state"), city, locality, postalCode: text(tags, "addr:postcode"), address,
    website: normalizedWebsite, phone, email, openingHours: text(tags, "opening_hours"), cuisine: text(tags, "cuisine"), latitude: coordinates.lat, longitude: coordinates.lon,
    confidence, salesOpportunityScore: 0,
    sourceMetadata: { osmId: String(element.id), osmElementType: element.type, sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`, originalTags: tags, coordinates },
    discoveredAt: new Date().toISOString(),
  };
  business.salesOpportunityScore = calculateDiscoveryOpportunity(business);
  return business;
}

export async function discoverBusinesses(input: { region: DiscoveryRegion; categories: string[]; signal?: AbortSignal }): Promise<DiscoveredBusiness[]> {
  const selected = DISCOVERY_CATEGORIES.filter((category) => input.categories.includes(category.id));
  if (!selected.length) throw new Error("Select at least one business category.");
  const radius = input.region.radiusKm ? Math.round(input.region.radiusKm * 1000) : undefined;
  const area = radius ? `(around:${radius},${input.region.lat},${input.region.lon})` : `(${input.region.south},${input.region.west},${input.region.north},${input.region.east})`;
  const clauses = selected.flatMap((category) => category.tags.map(([key, value]) => `nwr["${key}"="${value}"]${area};`)).join("\n");
  const query = `[out:json][timeout:60];(${clauses});out center tags;`;
  const cacheKey = JSON.stringify({ region: input.region, categories: input.categories });
  const cached = resultCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.value;
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await politeFetch(OVERPASS_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": process.env.OSM_USER_AGENT || "Explorush/1.0 (local lead discovery)" }, body: new URLSearchParams({ data: query }), signal: input.signal });
      if (!response.ok) throw new Error(`Overpass returned HTTP ${response.status}`);
      const data = (await response.json()) as { elements?: Array<{ type: "node" | "way" | "relation"; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }> };
      const unique = new Map<string, DiscoveredBusiness>();
      for (const element of data.elements || []) {
        const business = mapElement(element, input.region);
        if (!business) continue;
        const key = `${business.businessName.toLowerCase()}|${business.city.toLowerCase()}|${business.latitude.toFixed(4)}|${business.longitude.toFixed(4)}`;
        if (!unique.has(key)) unique.set(key, business);
      }
      const result = [...unique.values()].sort((a, b) => b.confidence.total - a.confidence.total);
      resultCache.set(cacheKey, { at: Date.now(), value: result });
      return result;
    } catch (error) {
      lastError = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Overpass discovery failed.");
}
