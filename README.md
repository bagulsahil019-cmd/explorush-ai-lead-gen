# Explorush — AI Lead Generation & Client Acquisition Platform (MVP Demo)

An interactive, commercial-grade SaaS MVP demo built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Lucide React**, and **Recharts** to demonstrate how Explorush discovers prospects, audits websites, calculates transparent lead scores, drafts grounded outreach emails using Gemini (with automatic fallback), manages human-in-the-loop approvals, and tracks leads.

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
5. **AI Email Generator (`/email-generator`)** — Server-side Next.js API route (`/api/generate-email`) that uses **Gemini API** via `GEMINI_API_KEY` when configured, or automatically falls back to a grounded template-based generator when no key is present. Produces subject line, email body, identified opportunity, suggested Explorush service, and CTA strictly from existing prospect/audit data.
6. **Approval Queue (`/approvals`)** — Preview, Edit inline, Regenerate, Approve, Reject, Delete, and **Simulate Send** (updates status to `Email Sent (Demo)` with toast notification and activity log).
7. **Campaigns (`/campaigns`)** — Create campaigns with name, industry, location, target service, and daily lead limit; track progress bars, pause/resume, delete, and compare simulated performance charts.
8. **Analytics (`/analytics`)** — Pipeline funnel chart, lead score category radar chart, score tier distribution, industry average scores, and weekly velocity chart.
9. **Settings (`/settings`)** — One-click **Load Demo Data**, clear local workspace, export JSON snapshot, inspect Gemini configuration status (never exposes API keys), and customize simulated sender defaults.

---

## Simulated vs. Real Features

| Capability | Status in Demo |
| --- | --- |
| UI Navigation, Filtering, Sorting, CRM Statuses & Notes | **Fully functional** (persisted in `localStorage`) |
| Transparent 100-pt Lead Scoring Engine | **Fully functional** (recalculates dynamically on audit/add) |
| Gemini AI Email Generation | **Real server-side API call** when `GEMINI_API_KEY` is set; **automatic grounded template fallback** otherwise |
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

### 2. Optional: Configure Gemini API Key
The demo works **immediately without any API key** using its built-in template fallback.

To enable live Gemini email drafting:
```bash
cp .env.example .env.local
```
Edit `.env.local` and set your server-side key:
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```
> **Security Note:** Never prefix the key with `NEXT_PUBLIC_`. It is only read inside `src/lib/gemini.ts` via the server-side API route `src/app/api/generate-email/route.ts`.

### 3. Run locally
```bash
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Production build check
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
    │       └── generate-email/route.ts # Gemini API + grounded fallback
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
    │   ├── gemini.ts                 # Gemini API module + template fallback
    │   ├── scoring.ts                # Transparent 100-pt scoring model
    │   ├── storage.ts                # Browser localStorage persistence
    │   └── utils.ts                  # Helpers & status style maps
    └── types/index.ts                # Shared TypeScript interfaces
```
