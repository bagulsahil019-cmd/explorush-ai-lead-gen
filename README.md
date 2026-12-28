# Explorush — AI Lead Generation & Client Acquisition Platform (MVP Demo)

An interactive SaaS MVP built with **Next.js (App Router)** and **TypeScript**. Explorush discovers local businesses from OpenStreetMap/Overpass, scores evidence deterministically, drafts grounded outreach through local Ollama (with automatic fallback), and keeps human approval before sending.

> **Demo Disclaimer:** All prospect records, contact emails, website audits, campaign performance metrics, and email sending actions in this application are **simulated** for demonstration purposes. **No real emails are ever sent.**

---

## Features Implemented

1. **Overview Dashboard (`/`)** — 6 KPI cards (`Total Prospects`, `Qualified Leads`, `Emails Generated`, `Emails Sent (Simulated)`, `Response Rate`, `Conversion Rate`), Lead Acquisition Trend chart, Lead Status Distribution donut, Campaign Performance chart, Recent Activity timeline, and clickable Recent Prospects table.
2. **Find Leads (`/find-leads`)** — Search, filter (industry, location, target service, status), sort, discover extra demo leads, or manually add custom prospects. Preloaded with 14 fictional businesses across Local Restaurants, Coaching Institutes, Real Estate Agencies, Dental Clinics, and Small IT Companies.
3. **Prospects CRM (`/prospects`)** — All 9 lead statuses (`New`, `Audited`, `Qualified`, `Draft Generated`, `Approved`, `Email Sent (Demo)`, `Replied`, `Converted`, `Rejected`), inline status updates, filters, and a slide-over detail drawer with notes, score breakdown, and audit view.
4. **Website Audits & Lead Scoring (`/audits`)** — Simulated diagnostic audits showing HTTPS status, mobile score, performance/load time, SEO metadata, contact form, CTA availability, broken link examples, passed/warning/failed checks, and actionable recommendations. Paired with the transparent **100-point AI Lead Scoring** model:
   - Service Fit: **25 pts**
   - Observed Opportunity: **25 pts**
   - Business Relevance: **15 pts**
   - Contactability: **15 pts**
   - Timing: **10 pts**
   - Data Confidence: **10 pts**
   - Tiers: `Priority` (75–100), `Review` (50–74), `Deprioritise` (<50)
5. **AI Email Generator (`/email-generator`)** — Server-side Next.js API route (`/api/generate-email`) that uses Ollama `/api/chat` when configured, or automatically falls back to a grounded template-based generator. No AI secret is exposed to the browser.
6. **Approval Queue (`/approvals`)** — Preview, Edit inline, Regenerate, Approve, Reject, Delete, and **Simulate Send** (updates status to `Email Sent (Demo)` with toast notification and activity log).
7. **Campaigns (`/campaigns`)** — Create campaigns with name, industry, location, target service, and daily lead limit; track progress bars, pause/resume, delete, and compare simulated performance charts.
8. **Analytics (`/analytics`)** — Pipeline funnel chart, lead score category radar chart, score tier distribution, industry average scores, and weekly velocity chart.
9. **Settings (`/settings`)** — One-click **Load Demo Data**, clear local workspace, export JSON snapshot, inspect Ollama configuration status, and customize sender defaults.
10. **Business Discovery (`/find-leads`)** — Search an OSM-compatible location with Nominatim, choose food/hospitality categories, query Overpass, view MapLibre markers, retain raw tags/source URLs, enrich public websites, score evidence, and create qualified leads in the existing CRM.

---

## Simulated vs. Real Features

| Capability | Status in Demo |
| --- | --- |
| UI Navigation, Filtering, Sorting, CRM Statuses & Notes | **Fully functional** (persisted in `localStorage`) |
| Transparent 100-pt Lead Scoring Engine | **Fully functional** (recalculates dynamically on audit/add) |
| Ollama AI Email Generation | **Real server-side `/api/chat` call** when Ollama is configured; **automatic grounded template fallback** otherwise |
| Business & Contact Directory | **Simulated demo data** (fictional `.demo` domains & emails) |
| Website Audits & Broken Links | **Simulated deterministic checks** (not a live crawl) |
| Email Sending | **Simulated only** (updates status to `Email Sent (Demo)`, no Gmail/SMTP connection) |
| Campaign Metrics & Trends | **Simulated sample metrics** |

---

## Setup Instructions

### 1. Install dependencies
```bash
pnpm install
```
*(You can also use `npm install` if preferred.)*

### 2. Configure Ollama
The demo works **immediately without any API key** using its built-in template fallback.

To enable local AI drafting, copy the example environment file:
```bash
cp .env.example .env.local
```
Edit `.env.local` and set your server-side key:
```env
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=your-installed-model
AI_PROVIDER=ollama
```
Ollama is accessed only by server routes. Do not expose port `11434` publicly; for a deployed frontend, set `OLLAMA_BASE_URL` to a private server-side inference endpoint or keep the local fallback.

### 3. Discovery configuration

The discovery engine uses public Nominatim and Overpass endpoints by default. Keep searches targeted, respect their usage policies, and use a self-hosted Overpass/Nominatim service for higher volume. Configure `OVERPASS_API_URL`, `NOMINATIM_BASE_URL`, and a descriptive `OSM_USER_AGENT` in `.env.local`.

### 4. Run locally
```bash
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Production build check
```bash
pnpm typecheck
pnpm build
pnpm start
```

---

## Project Folder Structure

```text
├── .env.example
├── README.md
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── src/
    ├── app/
    │   ├── layout.tsx
    │   ├── globals.css
    │   ├── page.tsx                  # 1. Overview Dashboard
    │   ├── find-leads/page.tsx       # 2. Find Leads
    │   ├── prospects/page.tsx        # 3. Prospects CRM
    │   ├── audits/page.tsx           # 4. Website Audits & Scoring
    │   ├── email-generator/page.tsx  # 5. AI Email Generator
    │   ├── approvals/page.tsx        # 6. Approval Queue
    │   ├── campaigns/page.tsx        # 7. Campaigns
    │   ├── analytics/page.tsx        # 8. Analytics
    │   ├── settings/page.tsx         # 9. Settings
    │   └── api/
    │       ├── status/route.ts       # AI configuration check (boolean only)
    │       ├── audit/route.ts        # Simulated website audit endpoint
    │       ├── generate-email/route.ts # Ollama API + grounded fallback
    │       └── discovery/              # Nominatim, Overpass, enrichment routes
    ├── components/
    │   ├── layout/AppShell.tsx
    │   ├── prospects/ProspectDetailDrawer.tsx
    │   ├── audits/AuditReportView.tsx
    │   ├── emails/EmailPreviewCard.tsx
    │   └── ui/                       # Badge, ScoreGauge, StatCard, Modal, Toast, EmptyState
    ├── context/AppContext.tsx        # Shared client state + localStorage persistence
    ├── lib/
    │   ├── auditor.ts                # Simulated website audit engine
    │   ├── demo-data.ts              # 14 preloaded demo businesses & extra catalog
    │   ├── ollama.ts                 # Ollama connectivity, chat, timeout, JSON parsing
    │   ├── ollama-email.ts           # Grounded email generation + fallback
    │   ├── discovery.ts              # OSM category mapping, geocoding, Overpass adapter
    │   ├── enrichment.ts             # Respectful public website enrichment
    │   └── confidence.ts             # Deterministic 100-point data confidence model
    │   ├── scoring.ts                # Transparent 100-pt scoring model
    │   ├── storage.ts                # Browser localStorage persistence
    │   └── utils.ts                  # Helpers & status style maps
    └── types/index.ts                # Shared TypeScript interfaces
```
