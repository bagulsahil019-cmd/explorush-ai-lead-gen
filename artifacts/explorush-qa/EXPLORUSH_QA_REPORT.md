# Explorush — End-to-End QA Audit & Video Verification Report

**Date:** December 27, 2026  
**Overall Result:** **44 / 44 PASS (38 UI/E2E + 6 API)** · **0 Failed** · **0 Page Errors** · **0 App Network Failures**  
**Application Readiness:** **Ready for MVP Demo & Controlled Internal Pilot** *(see Remaining Minor Notes below before public multi-user production rollout).*

---

## 1. Project Environment

| Item | Value |
| --- | --- |
| Frontend / Backend Framework | Next.js `15.3.3` (App Router) + React `19.3.1` + TypeScript `5.9.3` |
| Styling & Charts | Tailwind CSS `3.4.19`, Lucide React, Recharts `2.15.4` |
| Persistence / Database | Client-side `localStorage` (`explorush_demo_state_v1`, `explorush_uploaded_dataset_v1`) |
| AI Provider | Google Gemini REST (`gemini-3.5-flash-lite`) via server-side `GEMINI_API_KEY` + grounded fallback |
| Email Delivery | Nodemailer `11.3.0` (`POST /api/send-email`, `POST /api/smtp-verify`) |
| QA Isolation | Dedicated QA server `http://127.0.0.1:3005` pointed strictly to local Node SMTP capture inbox `127.0.0.1:2525` *(zero real marketing emails sent)* |
| Browser Automation | Playwright Core + Google Chrome (`1920×1080`, native `.webm` recording) |
| Test Dataset | `artifacts/explorush-qa/explorush_sample_leads_test.csv` (**15 records**) + matching `.xlsx` + `corrupted.xlsx` + `unsupported.txt` |

---

## 2. Executive Test Summary

| Metric | Count |
| --- | ---: |
| Total Automated Tests | **44** |
| UI / E2E Tests Passed | **38 / 38** |
| API Tests Passed | **6 / 6** |
| Failed Tests | **0** |
| Uncaught Page Errors | **0** |
| Unexpected Network Failures (`status ≥ 400`) | **0** |
| Console Errors | **1** *(minor missing `favicon.ico` 404)* |
| Real Sandbox SMTP Emails Captured | **3** *(HTML + plain text + inline CID logo verified)* |
| Full-HD (`1920×1080`) `.webm` Videos Saved | **9 / 9** |

---

## 3. Detailed Test Cases (PASS / FAIL)

| ID | Phase | Test Case | Result | Details |
| --- | --- | --- | :---: | --- |
| ENV-01 | Phase 1 | Isolated QA server points strictly to local sandbox SMTP | **PASS** | `127.0.0.1:2525`, `gemini=true` |
| UP-01 | Phase 2 | `Upload CSV / Excel File` button replaces `Add Custom Lead` | **PASS** | Primary CTA verified on `/find-leads` |
| UP-02 | Phase 2 | Unsupported `.txt` file rejected with clear error | **PASS** | Shows `Unsupported file type` |
| UP-03 | Phase 2 | Corrupted `.xlsx` file rejected gracefully | **PASS** | Clear parse/empty error displayed |
| UP-04 | Phase 2 | Excel `.xlsx` upload extracts all 15 records | **PASS** | `15 / 15 matching` |
| UP-05 | Phase 2 | All 15 CSV records extracted & preserved | **PASS** | `total=15, valid=14, dups=1` |
| UP-06 | Phase 2 | Duplicate `Harbour View Cafe` detected | **PASS** | Flagged cleanly (`dups=1`) |
| UP-07 | Phase 2 | Invalid email & URL flagged on `Little Orchard Cafe` | **PASS** | `not-an-email`, `http://` |
| UP-08 | Phase 2 | `provided_test_confidence_score` preserved & NOT blindly trusted | **PASS** | Calculated `53` vs provided `48` |
| UP-09 | Phase 2 | Dataset card scrolls vertically & horizontally independently | **PASS** | `vScroll=true, hScroll=true` |
| FL-01 | Phase 3 | Existing Email = `With Email` filter count | **PASS** | `rows=11` |
| FL-02 | Phase 3 | Existing Email = `Without Email` filter count | **PASS** | `rows=4` |
| FL-03 | Phase 3 | Existing Website = `With Website` filter count | **PASS** | `rows=11` |
| FL-04 | Phase 3 | Existing Website = `Without Website` filter count | **PASS** | `rows=4` |
| FL-05 | Phase 3 | Combined filter `Locality=Vasai West` + `With Email` | **PASS** | `rows=4` |
| FL-06 | Phase 3 | `Reset Filters` restores full 15-row dataset | **PASS** | `rows=15` |
| FL-07 | Phase 3 | Confidence sorting ascending accurate | **PASS** | `48 → 75` |
| FL-08 | Phase 3 | Confidence sorting descending accurate | **PASS** | `75 → 48` |
| FL-09 | Phase 3 | Confidence breakdown distinguishes validity vs verification | **PASS** | `3` pts reserved for live verification |
| LC-01 | Phase 4 | `Create Leads` imports 14 unique eligible records (skips dup) | **PASS** | `total=28, uploaded=14`, top=`Harbour View Cafe (75)` |
| LC-02 | Phase 4 | Duplicate prevention blocks re-creating same leads | **PASS** | `28 → 28` |
| LC-03 | Phase 4 | Created leads persist after full browser refresh | **PASS** | `count=28` |
| LC-04 | Phase 4 | Created leads reflected on Overview dashboard | **PASS** | `Total Prospects` updated |
| CM-01 | Phase 5 | `Create Campaign` persists campaign & links lead ID | **PASS** | `Explorush / Konkan Spice Kitchen` |
| CM-02 | Phase 5 | Auto-redirects to AI Email Generator with prospect loaded | **PASS** | No manual re-selection |
| EM-01 | Phase 6 | AI email generated, edited & queued as `Pending Approval` | **PASS** | Subject edited & saved |
| EM-02 | Phase 6 | Queued email linked to exact `campaignId` & `prospectId` | **PASS** | Verified in `localStorage` |
| EQ-01 | Phase 7 | `Pending Approval` blocked from sending workflow | **PASS** | Send button hidden & API gated |
| EQ-02 | Phase 7 | Real Nodemailer SMTP send accepted by sandbox inbox | **PASS** | `hasHtml=true, hasInlineLogo=true` |
| EQ-03 | Phase 7 | Failed SMTP delivery sets status `Failed` with reason | **PASS** | `550 Recipient address rejected` |
| EQ-04 | Phase 10 | Real send updates Prospect & Campaign (`real` vs `demo` split) | **PASS** | `sentReal=1, sentDemo=0` |
| EQ-05 | Phase 7 | `Reject` marks draft `Rejected` and blocks sending | **PASS** | Verified in queue state |
| EQ-06 | Phase 7 | `Schedule` sets `Scheduled` status with timestamp | **PASS** | Verified `scheduledFor` ISO saved |
| AN-01 | Phase 8 | Analytics computes exact honest `Delivery Rate = 50.0%` | **PASS** | `1 real sent / 1 failed`; Open/Reply/Conv = `Tracking N/A` |
| CR-00 | Phase 9 | Prospect Overview shows Associated Campaign & `Email Sent (Real)` | **PASS** | Verified inside CRM drawer |
| CR-01 | Phase 9 | Prospect `Email History` shows `Sent (Real)`, recipient & Message ID | **PASS** | Synced with queue |
| CR-02 | Phase 9 | Prospect `Timeline` reflects campaign link, approval & real send | **PASS** | Chronological order verified |
| E2E-01 | Phase 10 | Continuous E2E run captured real email in sandbox SMTP inbox | **PASS** | `capturedTotal=3` |

---

## 4. API Verification Results

| Endpoint | Test | HTTP Status | Result |
| --- | --- | :---: | :---: |
| `POST /api/smtp-verify` | Live handshake & auth against sandbox SMTP | `200` | **PASS** |
| `POST /api/send-email` | Fictional `.example` recipient blocked | `400` | **PASS** (`DEMO_RECIPIENT_BLOCKED`) |
| `POST /api/send-email` | Invalid email syntax rejected | `400` | **PASS** (`INVALID_RECIPIENT`) |
| `POST /api/audit` | Valid simulated website audit | `200` | **PASS** (`health=67, simulated=true`) |
| `POST /api/audit` | Empty/invalid payload rejected | `400` | **PASS** |
| `POST /api/generate-email` | Empty/invalid payload rejected | `400` | **PASS** |

---

## 5. Bugs Identified & Fixed During QA Audit

1. **Real vs. Demo Send Counter Conflation (`AppContext.tsx`, `types/index.ts`, `campaigns/page.tsx`, `page.tsx`):**  
   *Root Cause:* `sendRealEmailDraft` incremented `emailsSentDemo` on the linked campaign.  
   *Fix:* Added `emailsSentReal?: number` on `Campaign` and updated UI counters/charts to track real and demo sends accurately. **Retested & PASS (`EQ-04`).**
2. **Stale Error / Schedule Metadata on Re-Approval (`AppContext.tsx`):**  
   *Root Cause:* `approveDraft` did not clear `failedAt`, `failureReason`, or `scheduledFor`.  
   *Fix:* Explicitly reset those fields when re-approving a draft. **Retested & PASS.**
3. **Hardcoded `(demo)` Tag on Overview Table (`src/app/page.tsx`):**  
   *Root Cause:* Overview appended `(demo)` even to real uploaded leads.  
   *Fix:* Conditioned tag on `p.isDemoEmail && p.contactEmail` and displayed original `businessCategory`. **Retested & PASS.**
4. **Empty `()` / Generic Greeting on Missing Website/Contact (`src/lib/gemini.ts`):**  
   *Root Cause:* `buildFallbackEmail` rendered `()` when `website` was blank and `Hi there,` when `contactName` was blank.  
   *Fix:* Guarded optional fields cleanly (`Hi <Business Name> team,` and omitted empty parentheses). **Retested & PASS.**

---

## 6. Remaining Minor / Architectural Notes

- **Missing `favicon.ico` (Minor — 1 console 404):** Adding `src/app/icon.png` (using `public/images/explorush-logo.png`) eliminates the lone browser console 404.
- **No Database Backend / User Auth Yet (Expected for MVP Demo):** Persistence uses browser `localStorage` and there is no login/RBAC layer. Before multi-user production deployment, migrate `state` to Postgres/Supabase + add authentication and an automated cron/queue worker for `Scheduled` emails.
- **Open / Reply / Conversion Tracking:** Intentionally reported as **`Tracking N/A`** until an open-tracking pixel and inbound IMAP/webhook listener are connected.

---

## 7. Database / Persistence Verification

- Verified `localStorage` (`explorush_demo_state_v1` & `explorush_uploaded_dataset_v1`) preserves all 15 extracted CSV rows, 14 created leads, linked `campaignId ↔ leadId` relationships, edited drafts, `Pending Approval` / `Approved` / `Rejected` / `Scheduled` / `Sent (Real)` / `Failed` statuses, `messageId`, `failureReason`, and timestamps across full `page.reload()` refreshes.
- Verified sandbox SMTP capture inbox (`artifacts/explorush-qa/captured-emails.json`) received **3 complete MIME messages** containing both `text/plain`, `text/html`, and embedded `cid:explorush-logo` attachment.

---

## 8. Video Recordings (`artifacts/explorush-qa/videos/`, `1920×1080` WebM)

| # | File | Size | Covers |
| --- | --- | ---: | --- |
| 1 | [01-dashboard-upload.webm](videos/01-dashboard-upload.webm) | `6.70 MB` | Dashboard, unsupported/corrupted errors, `.xlsx` & `.csv` upload, scrollable card |
| 2 | [02-filtering-confidence.webm](videos/02-filtering-confidence.webm) | `6.45 MB` | 4 filters, combined filter, Reset Filters, asc/desc confidence sort, breakdown modal |
| 3 | [03-lead-creation.webm](videos/03-lead-creation.webm) | `7.00 MB` | `Create Leads (14)`, duplicate prevention, reload persistence, Overview sync |
| 4 | [04-campaign-creation.webm](videos/04-campaign-creation.webm) | `3.39 MB` | `Create Campaign` persistence, lead link, auto-redirect to AI Email Generator |
| 5 | [05-ai-email-generator.webm](videos/05-ai-email-generator.webm) | `3.66 MB` | Auto-population, Gemini email gen, inline edit, Preview Card, `Add to Queue` |
| 6 | [06-email-queue.webm](videos/06-email-queue.webm) | `8.36 MB` | `Pending Approval`, `Approve`, `Reject`, `Schedule`, real SMTP accept & `Failed` handling |
| 7 | [07-analytics.webm](videos/07-analytics.webm) | `3.03 MB` | Live dataset/queue metrics, `50.0%` delivery rate, honest `Tracking N/A` |
| 8 | [08-prospects-crm.webm](videos/08-prospects-crm.webm) | `2.42 MB` | Prospects CRM table, linked campaign, `Email History` & `Timeline` drawer |
| 9 | [09-complete-workflow.webm](videos/09-complete-workflow.webm) | `18.64 MB` | Continuous uninterrupted CSV → Lead → Campaign → AI Email → SMTP → Analytics → CRM |

Machine-readable results: [test-results.json](test-results.json)  
Captured sandbox emails: [captured-emails.json](captured-emails.json)
