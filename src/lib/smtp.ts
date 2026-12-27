import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

export interface SmtpValidationResult {
  valid: boolean;
  config?: SmtpConfig;
  missing: string[];
  issues: string[];
}

export interface ClassifiedSmtpError {
  status: number;
  code: string;
  message: string;
}

export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const [local, domain] = trimmed.split("@");
  if (!local || !domain) return "***";
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

export function isDemoAddress(email: string): boolean {
  const lower = email.trim().toLowerCase();
  return lower.endsWith(".demo") || lower.endsWith(".example");
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function plainTextToHtml(text: string): string {
  const escaped = escapeHtml(text).replace(/\r?\n/g, "<br />");
  return `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:16px;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:14px;line-height:1.65;color:#1e293b;">
    <div style="max-width:640px;">${escaped}</div>
  </body>
</html>`;
}

export function validateSmtpEnv(): SmtpValidationResult {
  const host = process.env.SMTP_HOST?.trim() || "";
  const rawPort = process.env.SMTP_PORT?.trim() || "587";
  const user = process.env.SMTP_USER?.trim() || "";
  const pass = process.env.SMTP_PASS?.trim() || "";
  const rawFrom = process.env.SMTP_FROM?.trim() || "";

  const missing: string[] = [];
  const issues: string[] = [];

  if (!host) missing.push("SMTP_HOST");
  if (!rawPort) missing.push("SMTP_PORT");
  if (!user) missing.push("SMTP_USER");
  if (!pass) missing.push("SMTP_PASS");

  const port = Number(rawPort);
  if (rawPort && (!Number.isInteger(port) || port < 1 || port > 65535)) {
    issues.push(`SMTP_PORT must be a valid port number (got "${rawPort}").`);
  }

  if (user && !isValidEmail(user)) {
    issues.push("SMTP_USER must be a valid email address.");
  }

  const from = rawFrom || user;
  if (rawFrom && !isValidEmail(rawFrom)) {
    issues.push("SMTP_FROM must be a valid email address.");
  }

  if (missing.length > 0 || issues.length > 0) {
    return { valid: false, missing, issues };
  }

  return {
    valid: true,
    missing: [],
    issues: [],
    config: {
      host,
      port,
      user,
      pass,
      from,
    },
  };
}

export function createSmtpTransporter(config: SmtpConfig): Transporter {
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    requireTLS: config.port === 587,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });
}

export function classifySmtpError(err: unknown): ClassifiedSmtpError {
  const errorObj = err as {
    code?: string;
    responseCode?: number;
    message?: string;
    command?: string;
  };
  const code = String(errorObj?.code || "").toUpperCase();
  const responseCode = Number(errorObj?.responseCode || 0);
  const rawMsg = String(errorObj?.message || "Unknown SMTP error");

  if (
    code === "EAUTH" ||
    responseCode === 535 ||
    responseCode === 534 ||
    /invalid login|username and password not accepted|badcredentials|authentication failed/i.test(
      rawMsg
    )
  ) {
    return {
      status: 401,
      code: "SMTP_AUTH_FAILED",
      message:
        "SMTP authentication failed. Check SMTP_USER and SMTP_PASS in .env.local (for Gmail, use a 16-character App Password, not your regular password).",
    };
  }

  if (
    code === "ETIMEDOUT" ||
    code === "ESOCKET" ||
    /timeout|timed out/i.test(rawMsg)
  ) {
    return {
      status: 504,
      code: "SMTP_TIMEOUT",
      message:
        "Connection to the SMTP server timed out. Verify SMTP_HOST, SMTP_PORT (587 or 465), and that outbound SMTP traffic is not blocked by a firewall.",
    };
  }

  if (
    code === "ECONNECTION" ||
    code === "ECONNREFUSED" ||
    code === "ENOTFOUND" ||
    code === "EAI_AGAIN" ||
    code === "ECONNRESET"
  ) {
    return {
      status: 503,
      code: "SMTP_CONNECTION_FAILED",
      message: `Could not connect to SMTP server (${code || "network error"}). Confirm SMTP_HOST and SMTP_PORT in .env.local.`,
    };
  }

  if (
    code === "EENVELOPE" ||
    responseCode === 550 ||
    responseCode === 551 ||
    responseCode === 553 ||
    /invalid recipient|recipient address rejected|no such user/i.test(rawMsg)
  ) {
    return {
      status: 400,
      code: "SMTP_INVALID_RECIPIENT",
      message:
        "The SMTP server rejected the recipient address. Double-check the 'To' email address and try again.",
    };
  }

  if (/certificate|tls|ssl|wrong version number/i.test(rawMsg)) {
    return {
      status: 502,
      code: "SMTP_TLS_ERROR",
      message:
        "TLS/SSL negotiation failed with the SMTP server. Use port 587 (STARTTLS) or port 465 (SSL/TLS) matching your provider.",
    };
  }

  return {
    status: 502,
    code: code || "SMTP_ERROR",
    message: `SMTP server error${responseCode ? ` (${responseCode})` : ""}: ${rawMsg
      .replace(/pass(word)?\s*[:=]\s*\S+/gi, "[redacted]")
      .slice(0, 220)}`,
  };
}

// In-memory idempotency guard to prevent duplicate submissions in the same server process
const IN_FLIGHT_KEYS = new Set<string>();
const SENT_KEYS = new Map<string, { messageId: string; expiresAt: number }>();
const SENT_TTL_MS = 10 * 60 * 1000;

function pruneExpiredKeys() {
  const now = Date.now();
  for (const [k, v] of SENT_KEYS.entries()) {
    if (v.expiresAt <= now) SENT_KEYS.delete(k);
  }
}

export function acquireSendLock(key: string): {
  allowed: boolean;
  reason?: "in_flight" | "already_sent";
  messageId?: string;
} {
  if (!key) return { allowed: true };
  pruneExpiredKeys();
  const existing = SENT_KEYS.get(key);
  if (existing) {
    return {
      allowed: false,
      reason: "already_sent",
      messageId: existing.messageId,
    };
  }
  if (IN_FLIGHT_KEYS.has(key)) {
    return { allowed: false, reason: "in_flight" };
  }
  IN_FLIGHT_KEYS.add(key);
  return { allowed: true };
}

export function releaseSendLock(key: string, sentMessageId?: string): void {
  if (!key) return;
  IN_FLIGHT_KEYS.delete(key);
  if (sentMessageId) {
    SENT_KEYS.set(key, {
      messageId: sentMessageId,
      expiresAt: Date.now() + SENT_TTL_MS,
    });
  }
}
