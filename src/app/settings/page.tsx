"use client";

import React, { useEffect, useState } from "react";
import {
  Database,
  RefreshCw,
  Trash2,
  Download,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Save,
  Mail,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import type { EmailTone } from "@/types";
import { DemoBadge } from "@/components/ui/Badge";
import { formatShortDate } from "@/lib/utils";

export default function SettingsPage() {
  const {
    state,
    aiStatus,
    updateSettings,
    loadFreshDemoData,
    clearAllData,
    exportDemoSnapshot,
    pushToast,
  } = useApp();

  const [form, setForm] = useState(state.settings);
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [smtpTestResult, setSmtpTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleTestSmtp = async () => {
    setTestingSmtp(true);
    setSmtpTestResult(null);
    try {
      const res = await fetch("/api/smtp-verify", { method: "POST" });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (res.ok && data.ok) {
        setSmtpTestResult({
          ok: true,
          message: data.message || "SMTP connection verified successfully.",
        });
        pushToast("SMTP verified", "Connection and authentication succeeded.");
      } else {
        setSmtpTestResult({
          ok: false,
          message: data.error || "SMTP verification failed.",
        });
        pushToast("SMTP check failed", data.error || "Check .env.local.", "error");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error.";
      setSmtpTestResult({ ok: false, message: msg });
    } finally {
      setTestingSmtp(false);
    }
  };

  useEffect(() => {
    setForm(state.settings);
  }, [state.settings]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
  };

  const handleExport = () => {
    const json = exportDemoSnapshot();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `explorush-demo-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast("Snapshot exported", "Downloaded JSON backup of your local demo workspace.");
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Settings &amp; Demo Data
          </h1>
          <DemoBadge label="Local Storage Mode" />
        </div>
        <p className="text-sm text-slate-500">
          Manage your simulated sender identity, inspect server-side Ollama configuration, and load or reset demo data.
        </p>
      </div>

      {/* Demo Data Controls */}
      <div className="card p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Demo Dataset Management
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes persist automatically in your browser&apos;s localStorage. Last saved:{" "}
              {formatShortDate(state.lastSavedAt)}.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-center">
          <div>
            <div className="text-xl font-bold text-slate-900 tabular-nums">
              {state.prospects.length}
            </div>
            <div className="text-[11px] text-slate-500">Prospects</div>
          </div>
          <div>
            <div className="text-xl font-bold text-slate-900 tabular-nums">
              {state.drafts.length}
            </div>
            <div className="text-[11px] text-slate-500">Email Drafts</div>
          </div>
          <div>
            <div className="text-xl font-bold text-slate-900 tabular-nums">
              {state.campaigns.length}
            </div>
            <div className="text-[11px] text-slate-500">Campaigns</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button onClick={loadFreshDemoData} className="btn-primary">
            <RefreshCw className="h-4 w-4" />
            Load Demo Data (14 Businesses)
          </button>
          <button onClick={handleExport} className="btn-secondary">
            <Download className="h-4 w-4" />
            Export JSON Snapshot
          </button>
          <button
            onClick={clearAllData}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700 hover:bg-rose-100 transition-colors"
          >
            <Trash2 className="h-4 w-4" />
            Clear Local Workspace
          </button>
        </div>
      </div>

      {/* AI Integration Status */}
      <div className="card p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Ollama AI Integration Status
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Reads <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">OLLAMA_BASE_URL</code> and <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">OLLAMA_MODEL</code> strictly on the server inside{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">/api/generate-email</code>. Keys are never sent to the browser.
              </p>
            </div>
          </div>
          {aiStatus.ollamaConfigured ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 whitespace-nowrap">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Configured
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200 whitespace-nowrap">
              <AlertTriangle className="h-3.5 w-3.5" />
              Fallback Mode
            </span>
          )}
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-xs text-slate-600 space-y-2 leading-relaxed">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            <ShieldCheck className="h-4 w-4 text-blue-600" />
            Active Engine: {aiStatus.model}
          </div>
          {aiStatus.ollamaConfigured ? (
            <p>
              Live Ollama drafting is enabled. If an API call fails or times out, Explorush automatically falls back to its grounded template generator so demos never break.
            </p>
          ) : (
            <p>
              Running cleanly with the built-in grounded template fallback. To enable live Ollama generation locally, copy{" "}
              <code className="font-mono bg-white px-1 py-0.5 rounded border border-slate-200">
                .env.example
              </code>{" "}
              to{" "}
              <code className="font-mono bg-white px-1 py-0.5 rounded border border-slate-200">
                .env.local
              </code>
              , set{" "}
              <code className="font-mono bg-white px-1 py-0.5 rounded border border-slate-200">
                OLLAMA_MODEL
              </code>
              , and restart the dev server.
            </p>
          )}
        </div>
      </div>

      {/* Real Email Delivery (SMTP) Status */}
      <div className="card p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Real Email Delivery (SMTP)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Reads SMTP credentials strictly on the server inside{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
                  /api/send-email
                </code>{" "}
                via Nodemailer. Supports Gmail App Passwords, Outlook, Zoho, or any SMTP relay.
              </p>
            </div>
          </div>
          {aiStatus.smtpConfigured ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 whitespace-nowrap">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Ready
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200 whitespace-nowrap">
              <AlertTriangle className="h-3.5 w-3.5" />
              Not Configured
            </span>
          )}
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-xs text-slate-600 space-y-2.5 leading-relaxed">
          {aiStatus.smtpConfigured ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-semibold text-slate-800">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Connected: {aiStatus.smtpHost}:{aiStatus.smtpPort} (
                {aiStatus.smtpUserMasked})
              </div>
              <button
                type="button"
                onClick={handleTestSmtp}
                disabled={testingSmtp}
                className="btn-secondary !py-1.5 !px-3 !text-xs"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${testingSmtp ? "animate-spin" : ""}`}
                />
                {testingSmtp ? "Testing..." : "Test SMTP Connection"}
              </button>
            </div>
          ) : (
            <>
              {aiStatus.smtpMissing.length > 0 && (
                <p className="font-medium text-amber-800">
                  Missing in <code className="font-mono">.env.local</code>:{" "}
                  <code className="font-mono">
                    {aiStatus.smtpMissing.join(", ")}
                  </code>
                </p>
              )}
              {aiStatus.smtpIssues.length > 0 && (
                <p className="font-medium text-rose-700">
                  {aiStatus.smtpIssues.join(" ")}
                </p>
              )}
              <p>
                Fill these variables in your{" "}
                <code className="font-mono bg-white px-1 py-0.5 rounded border border-slate-200">
                  .env.local
                </code>{" "}
                file and restart{" "}
                <code className="font-mono bg-white px-1 py-0.5 rounded border border-slate-200">
                  pnpm dev
                </code>{" "}
                to enable real sending from the Approval Queue:
              </p>
              <pre className="rounded-lg bg-navy-900 text-slate-100 p-3 font-mono text-[11px] overflow-x-auto">
{`SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your_16_char_gmail_app_password
SMTP_FROM=you@gmail.com`}
              </pre>
              <p className="text-[11px] text-slate-500">
                For Gmail, turn on 2-Step Verification and generate an App Password at Google Account → Security → App passwords. Never use your regular Gmail password.
              </p>
            </>
          )}

          {smtpTestResult && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                smtpTestResult.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              {smtpTestResult.message}
            </div>
          )}
        </div>
      </div>

      {/* Sender Identity & Defaults */}
      <form onSubmit={handleSaveProfile} className="card p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Simulated Sender Identity &amp; Defaults
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Used when drafting personalised outreach emails and creating new campaigns. No email account is connected.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-text">Sender Name</label>
            <input
              value={form.senderName}
              onChange={(e) => setForm({ ...form, senderName: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Role / Title</label>
            <input
              value={form.senderRole}
              onChange={(e) => setForm({ ...form, senderRole: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Company Name</label>
            <input
              value={form.senderCompany}
              onChange={(e) =>
                setForm({ ...form, senderCompany: e.target.value })
              }
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Demo Sender Email</label>
            <input
              type="email"
              value={form.senderEmail}
              onChange={(e) =>
                setForm({ ...form, senderEmail: e.target.value })
              }
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Default Outreach Tone</label>
            <select
              value={form.defaultTone}
              onChange={(e) =>
                setForm({ ...form, defaultTone: e.target.value as EmailTone })
              }
              className="input-field"
            >
              <option value="Consultative">Consultative</option>
              <option value="Direct & Concise">Direct &amp; Concise</option>
              <option value="Warm & Friendly">Warm &amp; Friendly</option>
            </select>
          </div>
          <div>
            <label className="label-text">Default Daily Lead Limit</label>
            <input
              type="number"
              min={1}
              max={200}
              value={form.defaultDailyLimit}
              onChange={(e) =>
                setForm({
                  ...form,
                  defaultDailyLimit: Number(e.target.value) || 20,
                })
              }
              className="input-field"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-slate-700 pt-1 cursor-pointer">
          <input
            type="checkbox"
            checked={form.showDemoBanner}
            onChange={(e) =>
              setForm({ ...form, showDemoBanner: e.target.checked })
            }
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          Show &ldquo;MVP Demo Environment&rdquo; banner across workspace pages
        </label>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button type="submit" className="btn-primary">
            <Save className="h-4 w-4" />
            Save Preferences
          </button>
        </div>
      </form>
    </div>
  );
}
