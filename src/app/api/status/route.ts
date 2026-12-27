import { NextResponse } from "next/server";
import { maskEmail, validateSmtpEnv } from "@/lib/smtp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

  const smtp = validateSmtpEnv();

  return NextResponse.json({
    geminiConfigured,
    model: geminiConfigured ? model : "template-fallback",
    mode: geminiConfigured ? "live-gemini" : "mock-fallback",
    emailSending: smtp.valid ? "smtp-ready" : "simulated-only",
    smtpConfigured: smtp.valid,
    smtpMissing: smtp.missing,
    smtpIssues: smtp.issues,
    smtpHost: smtp.config?.host ?? null,
    smtpPort: smtp.config ? String(smtp.config.port) : null,
    smtpUserMasked: smtp.config ? maskEmail(smtp.config.user) : null,
    smtpFromMasked: smtp.config ? maskEmail(smtp.config.from) : null,
    websiteAudit: "simulated-only",
  });
}
