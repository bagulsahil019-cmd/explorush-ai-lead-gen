export interface LocationParts {
  country: string;
  state: string;
  city: string;
  locality: string;
  area: string;
}

export type DomainClassification =
  | "business"
  | "email_provider"
  | "missing"
  | "invalid";

export interface DomainInfo {
  websiteDomain: string;
  websiteClassification: DomainClassification;
  emailDomain: string;
  emailClassification: DomainClassification;
  /** Valid business domain only — NEVER a free email provider domain. */
  primaryDomain: string;
}

const COUNTRY_ALIASES: Record<string, string> = {
  in: "India",
  ind: "India",
  india: "India",
  us: "United States",
  usa: "United States",
  "united states": "United States",
  "united states of america": "United States",
  uk: "United Kingdom",
  gb: "United Kingdom",
  gbr: "United Kingdom",
  "united kingdom": "United Kingdom",
  "great britain": "United Kingdom",
  ca: "Canada",
  can: "Canada",
  canada: "Canada",
  au: "Australia",
  aus: "Australia",
  australia: "Australia",
  ae: "United Arab Emirates",
  uae: "United Arab Emirates",
  sg: "Singapore",
  singapore: "Singapore",
  de: "Germany",
  germany: "Germany",
};

const CITY_TO_STATE: Record<string, { state: string; country: string }> = {
  bengaluru: { state: "Karnataka", country: "India" },
  bangalore: { state: "Karnataka", country: "India" },
  mysuru: { state: "Karnataka", country: "India" },
  mysore: { state: "Karnataka", country: "India" },
  mangaluru: { state: "Karnataka", country: "India" },
  mumbai: { state: "Maharashtra", country: "India" },
  "navi mumbai": { state: "Maharashtra", country: "India" },
  thane: { state: "Maharashtra", country: "India" },
  pune: { state: "Maharashtra", country: "India" },
  nagpur: { state: "Maharashtra", country: "India" },
  nashik: { state: "Maharashtra", country: "India" },
  "vasai-virar": { state: "Maharashtra", country: "India" },
  vasai: { state: "Maharashtra", country: "India" },
  virar: { state: "Maharashtra", country: "India" },
  nalasopara: { state: "Maharashtra", country: "India" },
  palghar: { state: "Maharashtra", country: "India" },
  aurangabad: { state: "Maharashtra", country: "India" },
  kolhapur: { state: "Maharashtra", country: "India" },
  delhi: { state: "Delhi", country: "India" },
  "new delhi": { state: "Delhi", country: "India" },
  gurugram: { state: "Haryana", country: "India" },
  gurgaon: { state: "Haryana", country: "India" },
  noida: { state: "Uttar Pradesh", country: "India" },
  "greater noida": { state: "Uttar Pradesh", country: "India" },
  lucknow: { state: "Uttar Pradesh", country: "India" },
  kanpur: { state: "Uttar Pradesh", country: "India" },
  hyderabad: { state: "Telangana", country: "India" },
  chennai: { state: "Tamil Nadu", country: "India" },
  coimbatore: { state: "Tamil Nadu", country: "India" },
  madurai: { state: "Tamil Nadu", country: "India" },
  kolkata: { state: "West Bengal", country: "India" },
  ahmedabad: { state: "Gujarat", country: "India" },
  surat: { state: "Gujarat", country: "India" },
  vadodara: { state: "Gujarat", country: "India" },
  rajkot: { state: "Gujarat", country: "India" },
  jaipur: { state: "Rajasthan", country: "India" },
  udaipur: { state: "Rajasthan", country: "India" },
  jodhpur: { state: "Rajasthan", country: "India" },
  kochi: { state: "Kerala", country: "India" },
  cochin: { state: "Kerala", country: "India" },
  thiruvananthapuram: { state: "Kerala", country: "India" },
  chandigarh: { state: "Chandigarh", country: "India" },
  indore: { state: "Madhya Pradesh", country: "India" },
  bhopal: { state: "Madhya Pradesh", country: "India" },
  patna: { state: "Bihar", country: "India" },
  bhubaneswar: { state: "Odisha", country: "India" },
  goa: { state: "Goa", country: "India" },
  panaji: { state: "Goa", country: "India" },
  "new york": { state: "New York", country: "United States" },
  "san francisco": { state: "California", country: "United States" },
  "los angeles": { state: "California", country: "United States" },
  chicago: { state: "Illinois", country: "United States" },
  austin: { state: "Texas", country: "United States" },
  london: { state: "England", country: "United Kingdom" },
  dubai: { state: "Dubai", country: "United Arab Emirates" },
};

const LOCALITY_TO_CITY: Array<{
  pattern: RegExp;
  city: string;
  state: string;
  country: string;
}> = [
  {
    pattern: /\b(vasai|virar|nalasopara|nalla\s*sopara)\b/i,
    city: "Vasai-Virar",
    state: "Maharashtra",
    country: "India",
  },
];

const KNOWN_STATES = new Set([
  "maharashtra",
  "karnataka",
  "gujarat",
  "tamil nadu",
  "telangana",
  "kerala",
  "west bengal",
  "rajasthan",
  "delhi",
  "haryana",
  "uttar pradesh",
  "madhya pradesh",
  "punjab",
  "bihar",
  "odisha",
  "assam",
  "goa",
  "andhra pradesh",
  "jharkhand",
  "chhattisgarh",
  "uttarakhand",
  "himachal pradesh",
  "chandigarh",
  "california",
  "new york",
  "texas",
  "florida",
  "illinois",
  "england",
]);

export const FREE_EMAIL_PROVIDERS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.in",
  "yahoo.co.in",
  "yahoo.co.uk",
  "ymail.com",
  "rocketmail.com",
  "outlook.com",
  "hotmail.com",
  "hotmail.co.in",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "zoho.com",
  "zohomail.com",
  "zohomail.in",
  "rediffmail.com",
  "rediff.com",
  "gmx.com",
  "gmx.net",
  "yandex.com",
  "yandex.ru",
  "mail.com",
  "tutanota.com",
  "fastmail.com",
  "inbox.com",
  "hey.com",
  "pm.me",
]);

const TWO_PART_TLDS = new Set([
  "co.in",
  "net.in",
  "org.in",
  "ac.in",
  "gov.in",
  "edu.in",
  "res.in",
  "gen.in",
  "co.uk",
  "org.uk",
  "ac.uk",
  "gov.uk",
  "com.au",
  "net.au",
  "org.au",
  "co.nz",
  "co.jp",
  "com.br",
  "com.sg",
  "co.za",
  "com.mx",
  "com.hk",
  "com.tr",
]);

const EMAIL_BASIC_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HOSTNAME_RE =
  /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/i;

function normalizeCountry(raw: string): string {
  const clean = raw.trim();
  if (!clean) return "";
  const alias = COUNTRY_ALIASES[clean.toLowerCase()];
  return alias || clean;
}

function cleanPart(val: string | undefined): string {
  return (val || "").replace(/\s+/g, " ").trim();
}

/**
 * Resolves a structured Country -> State -> City -> Locality -> Area hierarchy
 * from explicit columns and/or a comma-separated location string.
 * Never discards partial records when some levels are absent.
 */
export function resolveLocationParts(input: {
  location?: string;
  country?: string;
  state?: string;
  city?: string;
  locality?: string;
  area?: string;
}): LocationParts {
  let country = normalizeCountry(cleanPart(input.country));
  let state = cleanPart(input.state);
  let city = cleanPart(input.city);
  let locality = cleanPart(input.locality);
  let area = cleanPart(input.area);

  const rawLoc = cleanPart(input.location);
  if (rawLoc) {
    const segments = rawLoc
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !/^\d{5,6}$/.test(s));

    if (segments.length > 0) {
      const remaining = [...segments];

      // Pull country from last segment if recognised
      const last = remaining[remaining.length - 1];
      if (!country && COUNTRY_ALIASES[last.toLowerCase()]) {
        country = COUNTRY_ALIASES[last.toLowerCase()];
        remaining.pop();
      } else if (country && last.toLowerCase() === country.toLowerCase()) {
        remaining.pop();
      } else if (
        country &&
        COUNTRY_ALIASES[last.toLowerCase()]?.toLowerCase() ===
          country.toLowerCase()
      ) {
        remaining.pop();
      }

      // Pull state from last remaining segment if recognised
      if (remaining.length > 0) {
        const tail = remaining[remaining.length - 1];
        if (!state && KNOWN_STATES.has(tail.toLowerCase())) {
          state = tail;
          remaining.pop();
        } else if (state && tail.toLowerCase() === state.toLowerCase()) {
          remaining.pop();
        }
      }

      // Assign city / locality / area from remaining segments left-to-right
      if (remaining.length === 1) {
        const single = remaining[0];
        const knownCity = CITY_TO_STATE[single.toLowerCase()];
        if (knownCity) {
          if (!city) city = single;
          if (!state) state = knownCity.state;
          if (!country) country = knownCity.country;
        } else if (!locality) {
          locality = single;
        }
      } else if (remaining.length === 2) {
        if (!locality) locality = remaining[0];
        if (!city) city = remaining[1];
      } else if (remaining.length >= 3) {
        if (!area) area = remaining[0];
        if (!locality) locality = remaining[1];
        if (!city) city = remaining[2];
      }
    }
  }

  // Infer city/state/country from well-known locality patterns (e.g. Vasai West -> Vasai-Virar)
  const locProbe = `${locality} ${area} ${rawLoc}`.trim();
  if (locProbe) {
    for (const rule of LOCALITY_TO_CITY) {
      if (rule.pattern.test(locProbe)) {
        // Keep exact city if caller explicitly passed a different one, else fill Vasai-Virar
        if (
          !city ||
          city.toLowerCase() === locality.toLowerCase() ||
          /^(vasai|virar|nalasopara)\b/i.test(city)
        ) {
          city = rule.city;
        }
        if (!state) state = rule.state;
        if (!country) country = rule.country;
        break;
      }
    }
  }

  // Infer state/country from known city names
  if (city) {
    const cityMeta = CITY_TO_STATE[city.toLowerCase()];
    if (cityMeta) {
      if (!state) state = cityMeta.state;
      if (!country) country = cityMeta.country;
    }
  }

  // Avoid city echoing exact country or state name needlessly when locality exists
  if (
    city &&
    locality &&
    city.toLowerCase() === locality.toLowerCase() &&
    rawLoc.includes(",")
  ) {
    city = "";
  }

  return {
    country,
    state,
    city,
    locality,
    area,
  };
}

export function buildLocationSummary(parts: Partial<LocationParts>): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [
    parts.area,
    parts.locality,
    parts.city,
    parts.state,
    parts.country,
  ]) {
    const v = cleanPart(raw);
    if (!v) continue;
    const key = v.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(v);
  }
  return out.join(", ");
}

/**
 * Normalizes a hostname down to its registered/root domain:
 * - www.example.com -> example.com
 * - restaurant.example.in -> example.in
 * - sub.brand.co.in -> brand.co.in
 */
export function extractRootDomain(hostname: string): string {
  const host = hostname
    .trim()
    .toLowerCase()
    .replace(/\.+$/, "")
    .replace(/^www\./, "");

  if (!host || !HOSTNAME_RE.test(host)) return "";
  const labels = host.split(".");
  if (labels.length <= 2) return host;

  const lastTwo = labels.slice(-2).join(".");
  if (TWO_PART_TLDS.has(lastTwo) && labels.length >= 3) {
    return labels.slice(-3).join(".");
  }
  return lastTwo;
}

export function extractWebsiteDomain(rawWebsite: string): {
  domain: string;
  classification: DomainClassification;
} {
  const cleaned = cleanPart(rawWebsite);
  if (!cleaned) {
    return { domain: "", classification: "missing" };
  }
  if (/^(n\/a|none|null|undefined|-+|nil)$/i.test(cleaned)) {
    return { domain: "", classification: "missing" };
  }
  if (/\s/.test(cleaned)) {
    return { domain: "", classification: "invalid" };
  }

  const withProto = /^https?:\/\//i.test(cleaned)
    ? cleaned
    : `https://${cleaned}`;

  try {
    const parsed = new URL(withProto);
    if (!parsed.hostname) {
      return { domain: "", classification: "invalid" };
    }
    const root = extractRootDomain(parsed.hostname);
    if (!root) {
      return { domain: "", classification: "invalid" };
    }
    return { domain: root, classification: "business" };
  } catch {
    return { domain: "", classification: "invalid" };
  }
}

export function extractEmailDomain(rawEmail: string): {
  domain: string;
  classification: DomainClassification;
} {
  const cleaned = cleanPart(rawEmail).toLowerCase();
  if (!cleaned) {
    return { domain: "", classification: "missing" };
  }
  if (/^(n\/a|none|null|undefined|-+|nil)$/i.test(cleaned)) {
    return { domain: "", classification: "missing" };
  }
  if (!EMAIL_BASIC_RE.test(cleaned)) {
    return { domain: "", classification: "invalid" };
  }
  const atParts = cleaned.split("@");
  if (atParts.length !== 2 || !atParts[1]) {
    return { domain: "", classification: "invalid" };
  }
  const host = atParts[1].replace(/\.+$/, "");
  if (!HOSTNAME_RE.test(host)) {
    return { domain: "", classification: "invalid" };
  }

  const root = extractRootDomain(host) || host;
  if (FREE_EMAIL_PROVIDERS.has(host) || FREE_EMAIL_PROVIDERS.has(root)) {
    return { domain: host, classification: "email_provider" };
  }
  return { domain: root, classification: "business" };
}

export function resolveDomainInfo(
  website: string,
  email: string
): DomainInfo {
  const web = extractWebsiteDomain(website);
  const em = extractEmailDomain(email);

  // NEVER treat a free email provider domain as a business website domain
  const primaryDomain =
    web.classification === "business"
      ? web.domain
      : em.classification === "business"
      ? em.domain
      : "";

  return {
    websiteDomain: web.domain,
    websiteClassification: web.classification,
    emailDomain: em.domain,
    emailClassification: em.classification,
    primaryDomain,
  };
}

export function domainClassificationLabel(
  cls: DomainClassification
): string {
  switch (cls) {
    case "business":
      return "Business Domain";
    case "email_provider":
      return "Email Provider";
    case "missing":
      return "Missing";
    case "invalid":
      return "Invalid";
  }
}

export interface DomainGroup<T> {
  domain: string;
  isMissing: boolean;
  classification: DomainClassification;
  items: T[];
  isShared: boolean;
}

export function groupItemsByDomain<T>(
  items: T[],
  getInfo: (item: T) => DomainInfo
): DomainGroup<T>[] {
  const map = new Map<string, DomainGroup<T>>();

  for (const item of items) {
    const info = getInfo(item);
    let key: string;
    let label: string;
    let classification: DomainClassification;
    let isMissing = false;

    if (info.primaryDomain) {
      key = `biz:${info.primaryDomain}`;
      label = info.primaryDomain;
      classification = "business";
    } else if (info.emailClassification === "email_provider") {
      key = `prov:${info.emailDomain}`;
      label = info.emailDomain;
      classification = "email_provider";
    } else if (
      info.websiteClassification === "invalid" ||
      info.emailClassification === "invalid"
    ) {
      key = "meta:invalid";
      label = "Invalid Domain Records";
      classification = "invalid";
      isMissing = true;
    } else {
      key = "meta:missing";
      label = "No Business Domain";
      classification = "missing";
      isMissing = true;
    }

    const existing = map.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      map.set(key, {
        domain: label,
        isMissing,
        classification,
        items: [item],
        isShared: false,
      });
    }
  }

  return Array.from(map.values())
    .map((g) => ({
      ...g,
      isShared: !g.isMissing && g.classification === "business" && g.items.length > 1,
    }))
    .sort((a, b) => {
      if (a.isShared !== b.isShared) return a.isShared ? -1 : 1;
      if (a.isMissing !== b.isMissing) return a.isMissing ? 1 : -1;
      if (b.items.length !== a.items.length) return b.items.length - a.items.length;
      return a.domain.localeCompare(b.domain);
    });
}
