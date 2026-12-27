import * as XLSX from "xlsx";
import type { Industry, TargetService } from "@/types";
import { INDUSTRIES, TARGET_SERVICES } from "./utils";
import {
  buildLocationSummary,
  resolveDomainInfo,
  resolveLocationParts,
  type DomainInfo,
  type LocationParts,
} from "./segregation";

export type LeadFieldKey =
  | "businessName"
  | "industry"
  | "country"
  | "state"
  | "city"
  | "locality"
  | "area"
  | "location"
  | "website"
  | "contactName"
  | "contactRole"
  | "contactEmail"
  | "phone"
  | "companySize"
  | "description"
  | "targetService";

export interface MappedLeadFields {
  businessName: string;
  industry: string;
  country: string;
  state: string;
  city: string;
  locality: string;
  area: string;
  location: string;
  website: string;
  contactName: string;
  contactRole: string;
  contactEmail: string;
  phone: string;
  companySize: string;
  description: string;
  targetService: string;
}

export interface ConfidenceCategory {
  label: string;
  score: number;
  maxScore: number;
  note: string;
}

export interface RecordConfidence {
  total: number; // 0-100
  tier: "High" | "Medium" | "Low";
  emailState: "missing" | "invalid" | "valid_unverified";
  websiteState: "missing" | "invalid" | "valid_unverified";
  verificationStatus: "unverified" | "needs_review" | "incomplete";
  breakdown: ConfidenceCategory[];
}

export interface ParsedDatasetRow {
  rowIndex: number; // 1-based data row index
  raw: Record<string, string>;
  mapped: MappedLeadFields;
  locality: string;
  locationParts: LocationParts;
  domainInfo: DomainInfo;
  missingFields: string[];
  issues: string[];
  isDuplicate: boolean;
  duplicateReason?: string;
  isValid: boolean;
  confidence: RecordConfidence;
}

export interface ParsedDataset {
  id: string;
  fileName: string;
  fileSize: number;
  fileType: "csv" | "xlsx" | "xls";
  sheetName: string;
  availableSheets: string[];
  uploadedAt: string;
  headers: string[];
  columnMapping: Partial<Record<LeadFieldKey, string>>;
  rows: ParsedDatasetRow[];
  stats: {
    totalRows: number;
    validRows: number;
    duplicateRows: number;
    invalidRows: number;
    rowsWithMissingValues: number;
    blankRowsSkipped: number;
  };
}

export type ParseStage =
  | "validating"
  | "reading"
  | "parsing"
  | "mapping"
  | "checking"
  | "done";

const ALLOWED_EXTENSIONS = ["csv", "xlsx", "xls"] as const;
const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATASET_STORAGE_KEY = "explorush_uploaded_dataset_v1";

const HEADER_ALIASES: Record<LeadFieldKey, string[]> = {
  businessName: [
    "businessname",
    "business",
    "companyname",
    "company",
    "restaurantname",
    "restaurant",
    "organization",
    "organisation",
    "accountname",
    "name",
    "title",
    "leadname",
    "brand",
    "storename",
  ],
  industry: [
    "industry",
    "category",
    "sector",
    "vertical",
    "businesstype",
    "type",
    "niche",
  ],
  country: [
    "country",
    "countryname",
    "nation",
    "countrycode",
  ],
  state: [
    "state",
    "statename",
    "province",
    "regionname",
    "territory",
  ],
  city: [
    "city",
    "cityname",
    "town",
    "municipality",
    "metro",
    "district",
  ],
  locality: [
    "locality",
    "sublocality",
    "suburb",
    "ward",
    "zone",
    "place",
  ],
  area: [
    "area",
    "neighbourhood",
    "neighborhood",
    "street",
    "sector",
    "colony",
    "block",
  ],
  location: [
    "location",
    "address",
    "fulladdress",
    "region",
    "formattedaddress",
  ],
  website: [
    "website",
    "websiteurl",
    "url",
    "site",
    "domain",
    "web",
    "homepage",
    "link",
  ],
  contactName: [
    "contactname",
    "contact",
    "owner",
    "ownername",
    "fullname",
    "person",
    "decisionmaker",
    "firstname",
    "contactperson",
  ],
  contactRole: [
    "contactrole",
    "role",
    "designation",
    "jobtitle",
    "position",
  ],
  contactEmail: [
    "email",
    "emailaddress",
    "businessemail",
    "contactemail",
    "mail",
    "emailid",
    "workemail",
  ],
  phone: [
    "phone",
    "phonenumber",
    "mobile",
    "mobilenumber",
    "contactnumber",
    "telephone",
    "tel",
    "cell",
    "whatsapp",
  ],
  companySize: [
    "companysize",
    "size",
    "employees",
    "employeecount",
    "teamsize",
    "staff",
    "headcount",
  ],
  description: [
    "description",
    "about",
    "summary",
    "notes",
    "note",
    "bio",
    "overview",
    "details",
    "services",
  ],
  targetService: [
    "targetservice",
    "service",
    "servicepitch",
    "offer",
    "pitch",
  ],
};

function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function cellToString(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "";
  if (typeof val === "boolean") return val ? "true" : "false";
  return String(val).replace(/\s+/g, " ").trim();
}

const URL_DOMAIN_RE =
  /^(https?:\/\/)?([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(\/[^\s]*)?$/i;
const PLACEHOLDER_EMAIL_DOMAINS = new Set([
  "example.com",
  "example.demo",
  "test.com",
  "mailinator.com",
  "demo.com",
  "none.com",
]);

export function isValidWebsiteUrl(raw: string): boolean {
  const cleaned = raw.trim();
  if (!cleaned || /\s/.test(cleaned)) return false;
  if (/^(n\/a|none|null|undefined|-+)$/i.test(cleaned)) return false;
  return URL_DOMAIN_RE.test(cleaned);
}

export function isPlaceholderEmail(email: string): boolean {
  const lower = email.trim().toLowerCase();
  if (lower.endsWith(".demo") || lower.endsWith(".example")) return true;
  const domain = lower.split("@")[1] || "";
  return PLACEHOLDER_EMAIL_DOMAINS.has(domain);
}

export function extractLocality(location: string): string {
  const clean = location.trim();
  if (!clean) return "";
  // Use the primary city/locality segment before first comma when multi-part address exists
  const parts = clean
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && !/^\d{5,6}$/.test(p));
  if (parts.length === 0) return clean;
  // Prefer second part if first looks like a street number, else first part
  if (parts.length >= 2 && /^\d/.test(parts[0])) {
    return parts[1];
  }
  return parts[0];
}

export function calculateRecordConfidence(input: {
  mapped: MappedLeadFields;
  raw: Record<string, string>;
  issues: string[];
  isDuplicate: boolean;
}): RecordConfidence {
  const { mapped, issues, isDuplicate } = input;

  // 1. Completeness of business information (25 pts)
  let completeness = 0;
  const compNotes: string[] = [];
  if (mapped.businessName.trim()) {
    completeness += 10;
  } else {
    compNotes.push("Missing business name");
  }
  if (mapped.industry.trim()) completeness += 5;
  else compNotes.push("No industry");
  if (mapped.location.trim()) completeness += 5;
  else compNotes.push("No location");
  if (mapped.description.trim()) completeness += 3;
  if (mapped.companySize.trim()) completeness += 2;
  completeness = Math.min(25, completeness);

  // 2. Email availability & syntax validity (20 pts) — NEVER treated as live-verified
  let emailScore = 0;
  let emailState: RecordConfidence["emailState"] = "missing";
  let emailNote = "No email address present.";
  const emailVal = mapped.contactEmail.trim();
  if (emailVal) {
    if (!EMAIL_RE.test(emailVal)) {
      emailScore = 4;
      emailState = "invalid";
      emailNote = `Present but invalid syntax (${emailVal}).`;
    } else if (isPlaceholderEmail(emailVal)) {
      emailScore = 10;
      emailState = "valid_unverified";
      emailNote = "Valid format, placeholder/demo domain — NOT verified.";
    } else {
      emailScore = 17; // Intentionally capped below 20 until SMTP/MX verification runs
      emailState = "valid_unverified";
      emailNote = "Valid syntax present — NOT yet live-verified.";
    }
  }

  // 3. Website availability & URL validity (20 pts) — NEVER treated as live-verified
  let webScore = 0;
  let websiteState: RecordConfidence["websiteState"] = "missing";
  let webNote = "No website URL present.";
  const webVal = mapped.website.trim();
  if (webVal) {
    if (!isValidWebsiteUrl(webVal)) {
      webScore = 4;
      websiteState = "invalid";
      webNote = `Present but invalid URL format (${webVal}).`;
    } else if (webVal.toLowerCase().includes(".demo")) {
      webScore = 10;
      websiteState = "valid_unverified";
      webNote = "Valid URL format, demo domain — NOT live-verified.";
    } else {
      webScore = 17; // Intentionally capped below 20 until live HTTP check runs
      websiteState = "valid_unverified";
      webNote = "Valid URL syntax — NOT yet live-verified.";
    }
  }

  // 4. Contact information validity (15 pts)
  let contactScore = 0;
  const phoneDigits = mapped.phone.replace(/\D/g, "");
  let contactNote = "";
  if (mapped.phone.trim()) {
    if (phoneDigits.length >= 7 && phoneDigits.length <= 15) {
      contactScore += 8;
      contactNote = "Valid phone format";
    } else {
      contactScore += 2;
      contactNote = "Suspicious phone length";
    }
  } else {
    contactNote = "No phone number";
  }
  if (mapped.contactName.trim()) {
    contactScore += 5;
    contactNote += " · contact name present";
  }
  if (mapped.contactRole.trim()) {
    contactScore += 2;
  }
  contactScore = Math.min(15, contactScore);

  // 5. Business name & location consistency (10 pts)
  let consistencyScore = 0;
  const nameClean = mapped.businessName.trim();
  const locClean = mapped.location.trim();
  const consistencyNotes: string[] = [];
  if (
    nameClean.length >= 2 &&
    !/^(test|n\/a|none|unknown|sample|\d+)$/i.test(nameClean)
  ) {
    consistencyScore += 5;
  } else {
    consistencyNotes.push("Generic or missing name");
  }
  if (locClean.length >= 3 && !/^(n\/a|none|unknown|not provided)$/i.test(locClean)) {
    consistencyScore += 5;
  } else {
    consistencyNotes.push("Weak or missing locality");
  }

  // 6. Data quality & verification status (10 pts)
  let qualityScore = 0;
  const qualityNotes: string[] = [];
  if (!isDuplicate) {
    qualityScore += 4;
  } else {
    qualityNotes.push("Duplicate row");
  }
  if (issues.length === 0) {
    qualityScore += 3;
  } else {
    qualityNotes.push(`${issues.length} format issue(s)`);
  }
  // Reserve final 3 pts strictly for actual live verification (never awarded automatically)
  qualityNotes.push("3 pts reserved for live verification");

  const total = Math.max(
    0,
    Math.min(
      100,
      completeness +
        emailScore +
        webScore +
        contactScore +
        consistencyScore +
        qualityScore
    )
  );

  const tier: RecordConfidence["tier"] =
    total >= 75 ? "High" : total >= 45 ? "Medium" : "Low";

  const verificationStatus: RecordConfidence["verificationStatus"] =
    isDuplicate ||
    emailState === "invalid" ||
    websiteState === "invalid" ||
    issues.length > 0
      ? "needs_review"
      : emailState === "missing" && websiteState === "missing"
      ? "incomplete"
      : "unverified";

  return {
    total,
    tier,
    emailState,
    websiteState,
    verificationStatus,
    breakdown: [
      {
        label: "Business Info Completeness",
        score: completeness,
        maxScore: 25,
        note: compNotes.length === 0 ? "Core fields populated." : compNotes.join(", "),
      },
      {
        label: "Email Availability & Validity",
        score: emailScore,
        maxScore: 20,
        note: emailNote,
      },
      {
        label: "Website Availability & Validity",
        score: webScore,
        maxScore: 20,
        note: webNote,
      },
      {
        label: "Contact Info Validity",
        score: contactScore,
        maxScore: 15,
        note: contactNote,
      },
      {
        label: "Name & Location Consistency",
        score: consistencyScore,
        maxScore: 10,
        note:
          consistencyNotes.length === 0
            ? "Consistent name and locality."
            : consistencyNotes.join(", "),
      },
      {
        label: "Data Quality & Verification",
        score: qualityScore,
        maxScore: 10,
        note: qualityNotes.join(" · "),
      },
    ],
  };
}

export function normalizeDatasetConfidence(dataset: ParsedDataset): ParsedDataset {
  const rows = dataset.rows.map((r) => {
    const rawCountry = r.mapped.country || r.raw["country"] || r.raw["Country"] || "";
    const rawState = r.mapped.state || r.raw["state"] || r.raw["State"] || "";
    const rawCity = r.mapped.city || r.raw["city"] || r.raw["City"] || "";
    const rawLocality = r.mapped.locality || r.raw["locality"] || r.raw["Locality"] || r.locality || "";
    const rawArea = r.mapped.area || r.raw["area"] || r.raw["Area"] || r.raw["neighbourhood"] || r.raw["neighborhood"] || "";

    const locationParts =
      r.locationParts &&
      (r.locationParts.country ||
        r.locationParts.state ||
        r.locationParts.city ||
        r.locationParts.locality ||
        r.locationParts.area)
        ? r.locationParts
        : resolveLocationParts({
            location: r.mapped.location || "",
            country: rawCountry,
            state: rawState,
            city: rawCity,
            locality: rawLocality,
            area: rawArea,
          });

    const domainInfo =
      r.domainInfo && r.domainInfo.websiteClassification && r.domainInfo.emailClassification
        ? r.domainInfo
        : resolveDomainInfo(r.mapped.website || "", r.mapped.contactEmail || "");

    const locality =
      locationParts.locality ||
      (typeof r.locality === "string" && r.locality.length > 0
        ? r.locality
        : extractLocality(r.mapped.location || ""));

    const mapped: MappedLeadFields = {
      ...r.mapped,
      country: r.mapped.country ?? locationParts.country,
      state: r.mapped.state ?? locationParts.state,
      city: r.mapped.city ?? locationParts.city,
      locality: r.mapped.locality ?? locationParts.locality,
      area: r.mapped.area ?? locationParts.area,
    };

    const confidence =
      r.confidence && typeof r.confidence.total === "number"
        ? r.confidence
        : calculateRecordConfidence({
            mapped,
            raw: r.raw,
            issues: r.issues,
            isDuplicate: r.isDuplicate,
          });
    return { ...r, mapped, locality, locationParts, domainInfo, confidence };
  });
  return { ...dataset, rows };
}

export function getFileExtension(fileName: string): "csv" | "xlsx" | "xls" | null {
  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  if ((ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
    return ext as "csv" | "xlsx" | "xls";
  }
  return null;
}

export function detectColumnMapping(
  headers: string[]
): Partial<Record<LeadFieldKey, string>> {
  const mapping: Partial<Record<LeadFieldKey, string>> = {};
  const usedHeaders = new Set<string>();

  const normalizedEntries = headers.map((h) => ({
    raw: h,
    norm: normalizeHeader(h),
  }));

  // First pass: exact alias match
  for (const field of Object.keys(HEADER_ALIASES) as LeadFieldKey[]) {
    const aliases = HEADER_ALIASES[field];
    const match = normalizedEntries.find(
      (e) => !usedHeaders.has(e.raw) && aliases.includes(e.norm)
    );
    if (match) {
      mapping[field] = match.raw;
      usedHeaders.add(match.raw);
    }
  }

  // Second pass: fuzzy substring match for unmapped fields
  for (const field of Object.keys(HEADER_ALIASES) as LeadFieldKey[]) {
    if (mapping[field]) continue;
    const aliases = HEADER_ALIASES[field];
    const match = normalizedEntries.find(
      (e) =>
        !usedHeaders.has(e.raw) &&
        e.norm.length >= 3 &&
        aliases.some((alias) => alias.length >= 4 && e.norm.includes(alias))
    );
    if (match) {
      mapping[field] = match.raw;
      usedHeaders.add(match.raw);
    }
  }

  return mapping;
}

export function mapIndustryValue(raw: string): Industry {
  const lower = raw.toLowerCase();
  if (/restaurant|food|cafe|bistro|bakery|eatery|dining|kitchen|hotel/.test(lower)) {
    return "Local Restaurant";
  }
  if (/coach|school|academy|institute|tuition|edu|bootcamp|college|training/.test(lower)) {
    return "Coaching Institute";
  }
  if (/real estate|realty|property|broker|housing|estate|builder/.test(lower)) {
    return "Real Estate Agency";
  }
  if (/dental|dentist|clinic|ortho|tooth|hospital|health|medical/.test(lower)) {
    return "Dental Clinic";
  }
  if (/it\b|software|tech|saas|cloud|agency|web|digital|cyber|app/.test(lower)) {
    return "Small IT Company";
  }
  return INDUSTRIES[0];
}

export function mapServiceValue(raw: string): TargetService {
  const lower = raw.toLowerCase();
  if (/seo|ranking|google|search/.test(lower)) {
    return "Local SEO & Google Ranking";
  }
  if (/conversion|cro/.test(lower)) {
    return "Conversion Rate Optimisation";
  }
  if (/speed|performance|mobile/.test(lower)) {
    return "Performance & Mobile Upgrade";
  }
  if (/funnel|booking|lead|reservation/.test(lower)) {
    return "Lead Funnel & Booking System";
  }
  return TARGET_SERVICES[0];
}

export async function parseLeadFile(
  file: File,
  onProgress?: (pct: number, stage: ParseStage, message: string) => void
): Promise<ParsedDataset> {
  onProgress?.(5, "validating", "Validating file format and size...");

  const ext = getFileExtension(file.name);
  if (!ext) {
    throw new Error(
      `Unsupported file type for "${file.name}". Please upload a .csv, .xlsx, or .xls file.`
    );
  }

  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty. Please choose a file containing data.`);
  }

  if (file.size > MAX_FILE_BYTES) {
    throw new Error(
      `"${file.name}" is larger than 25 MB. Please upload a smaller CSV or Excel file.`
    );
  }

  // Read file with real progress updates
  const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const pct = Math.min(45, 10 + Math.round((ev.loaded / ev.total) * 35));
        onProgress?.(pct, "reading", `Reading "${file.name}"...`);
      }
    };
    reader.onerror = () => {
      reject(new Error(`Could not read "${file.name}". The file may be corrupted or locked.`));
    };
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error("Unexpected file read output."));
      }
    };
    reader.readAsArrayBuffer(file);
  });

  onProgress?.(52, "parsing", "Parsing spreadsheet rows and sheets...");
  await new Promise((r) => setTimeout(r, 40));

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(new Uint8Array(arrayBuffer), {
      type: "array",
      raw: false,
      cellDates: true,
    });
  } catch {
    throw new Error(
      `Failed to parse "${file.name}". The file appears corrupted, password-protected, or not a valid CSV/Excel document.`
    );
  }

  const sheetNames = workbook.SheetNames ?? [];
  if (sheetNames.length === 0) {
    throw new Error(`"${file.name}" does not contain any readable sheets.`);
  }

  const sheetName = sheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error(`Could not read sheet "${sheetName}" inside "${file.name}".`);
  }

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    blankrows: false,
  });

  if (matrix.length === 0) {
    throw new Error(`Sheet "${sheetName}" contains no rows.`);
  }

  // Locate first non-empty header row
  const headerRowIdx = matrix.findIndex(
    (row) => Array.isArray(row) && row.some((c) => cellToString(c).length > 0)
  );
  if (headerRowIdx < 0) {
    throw new Error(`No column headers found in "${file.name}".`);
  }

  const rawHeaderCells = matrix[headerRowIdx] as unknown[];
  const headerCounts = new Map<string, number>();
  const headers: string[] = rawHeaderCells.map((cell, idx) => {
    const base = cellToString(cell) || `Column ${idx + 1}`;
    const count = headerCounts.get(base) ?? 0;
    headerCounts.set(base, count + 1);
    return count === 0 ? base : `${base} (${count + 1})`;
  });

  onProgress?.(68, "mapping", "Identifying headers and mapping lead fields...");
  await new Promise((r) => setTimeout(r, 40));

  const columnMapping = detectColumnMapping(headers);
  const dataRows = matrix.slice(headerRowIdx + 1);

  if (dataRows.length === 0) {
    throw new Error(
      `"${file.name}" only contains column headers and zero data rows.`
    );
  }

  onProgress?.(
    84,
    "checking",
    `Extracting ${dataRows.length} rows and checking duplicates...`
  );
  await new Promise((r) => setTimeout(r, 40));

  const seenKey = new Set<string>();
  const seenEmail = new Set<string>();
  const rows: ParsedDatasetRow[] = [];
  let blankRowsSkipped = 0;
  let duplicateRows = 0;
  let invalidRows = 0;
  let rowsWithMissingValues = 0;

  for (let i = 0; i < dataRows.length; i++) {
    const arr = Array.isArray(dataRows[i]) ? (dataRows[i] as unknown[]) : [];
    const raw: Record<string, string> = {};
    let hasAnyValue = false;

    for (let c = 0; c < headers.length; c++) {
      const val = cellToString(arr[c]);
      raw[headers[c]] = val;
      if (val) hasAnyValue = true;
    }

    if (!hasAnyValue) {
      blankRowsSkipped++;
      continue;
    }

    const pick = (field: LeadFieldKey): string => {
      const col = columnMapping[field];
      return col ? raw[col] ?? "" : "";
    };

    const rawCountry = pick("country");
    const rawState = pick("state");
    const rawCity = pick("city");
    const rawLocality = pick("locality");
    const rawArea = pick("area");
    const rawLocation = pick("location");

    const locationParts = resolveLocationParts({
      location: rawLocation,
      country: rawCountry,
      state: rawState,
      city: rawCity,
      locality: rawLocality,
      area: rawArea,
    });

    const combinedLocation =
      rawLocation ||
      buildLocationSummary({
        area: rawArea,
        locality: rawLocality,
        city: rawCity || locationParts.city,
        state: rawState || locationParts.state,
        country: rawCountry || locationParts.country,
      });

    const domainInfo = resolveDomainInfo(pick("website"), pick("contactEmail"));

    const mapped: MappedLeadFields = {
      businessName: pick("businessName"),
      industry: pick("industry"),
      country: locationParts.country,
      state: locationParts.state,
      city: locationParts.city,
      locality: locationParts.locality,
      area: locationParts.area,
      location: combinedLocation,
      website: pick("website"),
      contactName: pick("contactName"),
      contactRole: pick("contactRole"),
      contactEmail: pick("contactEmail"),
      phone: pick("phone"),
      companySize: pick("companySize"),
      description: pick("description"),
      targetService: pick("targetService"),
    };

    const missingFields: string[] = [];
    const issues: string[] = [];

    if (!mapped.businessName) {
      missingFields.push("Business Name");
      issues.push("Missing business name");
    }
    if (!mapped.contactEmail) {
      missingFields.push("Email");
    } else if (!EMAIL_RE.test(mapped.contactEmail)) {
      issues.push(`Invalid email format (${mapped.contactEmail})`);
    }
    if (!mapped.website) {
      missingFields.push("Website");
    } else if (!isValidWebsiteUrl(mapped.website)) {
      issues.push(`Invalid website URL (${mapped.website})`);
    }
    if (!mapped.phone) missingFields.push("Phone");
    if (!mapped.location) missingFields.push("Location");

    if (missingFields.length > 0) rowsWithMissingValues++;

    // Duplicate detection
    const nameKey = mapped.businessName.toLowerCase().trim();
    const emailKey = mapped.contactEmail.toLowerCase().trim();
    const fullRowKey = headers.map((h) => (raw[h] || "").toLowerCase()).join("|");

    let isDuplicate = false;
    let duplicateReason: string | undefined;

    if (emailKey && EMAIL_RE.test(emailKey) && seenEmail.has(emailKey)) {
      isDuplicate = true;
      duplicateReason = `Duplicate email (${mapped.contactEmail})`;
    } else if (nameKey && seenKey.has(`n:${nameKey}`)) {
      isDuplicate = true;
      duplicateReason = `Duplicate business name (${mapped.businessName})`;
    } else if (seenKey.has(`r:${fullRowKey}`)) {
      isDuplicate = true;
      duplicateReason = "Exact duplicate row";
    }

    if (isDuplicate) {
      duplicateRows++;
    } else {
      if (emailKey && EMAIL_RE.test(emailKey)) seenEmail.add(emailKey);
      if (nameKey) seenKey.add(`n:${nameKey}`);
      seenKey.add(`r:${fullRowKey}`);
    }

    const isValid = Boolean(mapped.businessName) && !issues.some((x) => x.startsWith("Missing business"));
    if (!isValid) invalidRows++;

    const locality = locationParts.locality || extractLocality(mapped.location);
    const confidence = calculateRecordConfidence({
      mapped,
      raw,
      issues,
      isDuplicate,
    });

    rows.push({
      rowIndex: rows.length + 1,
      raw,
      mapped,
      locality,
      locationParts,
      domainInfo,
      missingFields,
      issues,
      isDuplicate,
      duplicateReason,
      isValid,
      confidence,
    });
  }

  if (rows.length === 0) {
    throw new Error(`No non-empty records could be extracted from "${file.name}".`);
  }

  const validRows = rows.filter((r) => r.isValid && !r.isDuplicate).length;

  onProgress?.(100, "done", `Extracted ${rows.length} complete records.`);

  return {
    id: `ds_${Date.now().toString(36)}`,
    fileName: file.name,
    fileSize: file.size,
    fileType: ext,
    sheetName,
    availableSheets: sheetNames,
    uploadedAt: new Date().toISOString(),
    headers,
    columnMapping,
    rows,
    stats: {
      totalRows: rows.length,
      validRows,
      duplicateRows,
      invalidRows,
      rowsWithMissingValues,
      blankRowsSkipped,
    },
  };
}

export function saveUploadedDataset(dataset: ParsedDataset | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!dataset) {
      window.localStorage.removeItem(DATASET_STORAGE_KEY);
    } else {
      window.localStorage.setItem(DATASET_STORAGE_KEY, JSON.stringify(dataset));
    }
  } catch {
    // Ignore localStorage quota overflow gracefully
  }
}

export function loadUploadedDataset(): ParsedDataset | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DATASET_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ParsedDataset;
    if (!parsed || !Array.isArray(parsed.rows) || !Array.isArray(parsed.headers)) {
      return null;
    }
    return normalizeDatasetConfidence(parsed);
  } catch {
    return null;
  }
}
