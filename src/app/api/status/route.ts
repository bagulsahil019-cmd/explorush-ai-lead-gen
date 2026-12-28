import { NextResponse } from "next/server";
import { maskEmail, validateSmtpEnv } from "@/lib/smtp";
import { getOllamaStatus } from "@/lib/ollama";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const ollama = await getOllamaStatus();
  const smtp = validateSmtpEnv();

  return NextResponse.json({
    ollamaConfigured: ollama.configured,
    ollamaReachable: ollama.reachable,
    ollamaModel: ollama.model,
    ollamaInstalledModels: ollama.installedModels,
    ollamaError: ollama.error ?? null,
    model: ollama.configured ? ollama.model : "template-fallback",
    mode: ollama.reachable && ollama.configured ? "live-ollama" : "mock-fallback",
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
