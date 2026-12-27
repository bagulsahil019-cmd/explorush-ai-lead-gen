import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import {
  acquireSendLock,
  classifySmtpError,
  createSmtpTransporter,
  escapeHtml,
  isDemoAddress,
  isValidEmail,
  plainTextToHtml,
  releaseSendLock,
  validateSmtpEnv,
} from "@/lib/smtp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface SendEmailPayload {
  to?: string;
  from?: string;
  senderName?: string;
  subject?: string;
  text?: string;
  html?: string;
  idempotencyKey?: string;
}

export async function POST(req: NextRequest) {
  let lockKey = "";

  try {
    const validation = validateSmtpEnv();
    if (!validation.valid || !validation.config) {
      const missingMsg =
        validation.missing.length > 0
          ? `Missing environment variable(s): ${validation.missing.join(", ")}.`
          : "";
      const issueMsg = validation.issues.join(" ");
      return NextResponse.json(
        {
          ok: false,
          code: "SMTP_NOT_CONFIGURED",
          missing: validation.missing,
          error: `SMTP credentials are not configured properly. ${missingMsg} ${issueMsg} Add them to .env.local and restart pnpm dev.`.trim(),
        },
        { status: 503 }
      );
    }

    let body: SendEmailPayload;
    try {
      body = (await req.json()) as SendEmailPayload;
    } catch {
      return NextResponse.json(
        { ok: false, code: "INVALID_JSON", error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const to = body.to?.trim() || "";
    const subject = body.subject?.trim() || "";
    const text = body.text?.trim() || "";
    const customHtml = body.html?.trim() || "";
    const customFrom = body.from?.trim() || "";
    const senderName = (body.senderName?.trim() || "Explorush").replace(
      /["\r\n]/g,
      ""
    );
    lockKey = body.idempotencyKey?.trim() || "";

    if (!to || !isValidEmail(to)) {
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_RECIPIENT",
          error: "Please enter a valid recipient email address in the 'To' field.",
        },
        { status: 400 }
      );
    }

    if (isDemoAddress(to)) {
      return NextResponse.json(
        {
          ok: false,
          code: "DEMO_RECIPIENT_BLOCKED",
          error:
            "Blocked for safety: cannot send a real email to a fictional .demo/.example address. Edit the 'To' field to a real email address or use 'Simulate Send'.",
        },
        { status: 400 }
      );
    }

    if (!subject) {
      return NextResponse.json(
        { ok: false, code: "MISSING_SUBJECT", error: "Email subject is required." },
        { status: 400 }
      );
    }

    if (!text && !customHtml) {
      return NextResponse.json(
        { ok: false, code: "MISSING_BODY", error: "Email body is required." },
        { status: 400 }
      );
    }

    // Prevent duplicate concurrent or already-delivered sends for the same draft version
    if (lockKey) {
      const lock = acquireSendLock(lockKey);
      if (!lock.allowed) {
        return NextResponse.json(
          {
            ok: false,
            code:
              lock.reason === "in_flight"
                ? "DUPLICATE_IN_FLIGHT"
                : "ALREADY_SENT",
            messageId: lock.messageId ?? null,
            error:
              lock.reason === "in_flight"
                ? "This email is already being sent. Please wait for the SMTP response."
                : "This draft was already accepted by the SMTP server (duplicate send blocked).",
          },
          { status: 409 }
        );
      }
    }

    const { config } = validation;
    const transporter = createSmtpTransporter(config);

    // 1. Verify SMTP connection and credentials before attempting delivery
    try {
      await transporter.verify();
    } catch (verifyErr) {
      releaseSendLock(lockKey);
      const classified = classifySmtpError(verifyErr);
      return NextResponse.json(
        {
          ok: false,
          code: classified.code,
          error: classified.message,
        },
        { status: classified.status }
      );
    }

    // 2. Preserve envelope sender as authenticated SMTP_FROM/SMTP_USER; pass custom From as Reply-To
    const fromHeader = `"${senderName}" <${config.from}>`;
    const replyTo =
      customFrom &&
      isValidEmail(customFrom) &&
      !isDemoAddress(customFrom) &&
      customFrom.toLowerCase() !== config.from.toLowerCase()
        ? customFrom
        : undefined;

    const logoPath = path.join(
      process.cwd(),
      "public",
      "images",
      "explorush-logo.png"
    );
    const hasLogo = fs.existsSync(logoPath);

    const htmlBody = customHtml
      ? customHtml
      : hasLogo
      ? `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:20px;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:14px;line-height:1.65;color:#1e293b;">
    <div style="max-width:640px;">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid #e2e8f0;">
        <img src="cid:explorush-logo" alt="Explorush" width="36" height="36" style="border-radius:9999px;display:block;" />
        <span style="font-size:14px;font-weight:700;color:#0f172a;">${escapeHtml(senderName)}</span>
      </div>
      <div>${escapeHtml(text).replace(/\r?\n/g, "<br />")}</div>
    </div>
  </body>
</html>`
      : plainTextToHtml(text);

    const info = await transporter.sendMail({
      from: fromHeader,
      to,
      replyTo,
      subject,
      text: text || customHtml.replace(/<[^>]+>/g, " ").trim(),
      html: htmlBody,
      attachments:
        !customHtml && hasLogo
          ? [
              {
                filename: "explorush-logo.png",
                path: logoPath,
                cid: "explorush-logo",
              },
            ]
          : undefined,
    });

    const accepted = Array.isArray(info.accepted)
      ? info.accepted.map(String)
      : [];
    const rejected = Array.isArray(info.rejected)
      ? info.rejected.map(String)
      : [];

    if (accepted.length === 0) {
      releaseSendLock(lockKey);
      return NextResponse.json(
        {
          ok: false,
          code: "SMTP_NOT_ACCEPTED",
          error:
            rejected.length > 0
              ? `SMTP server rejected recipient: ${rejected.join(", ")}.`
              : "SMTP server did not confirm recipient acceptance.",
        },
        { status: 502 }
      );
    }

    releaseSendLock(lockKey, info.messageId);

    return NextResponse.json({
      ok: true,
      messageId: info.messageId,
      accepted,
      rejected,
      response: info.response || "Accepted",
      from: config.from,
      replyTo: replyTo ?? null,
      to,
      provider: "smtp",
    });
  } catch (err) {
    releaseSendLock(lockKey);
    const classified = classifySmtpError(err);
    return NextResponse.json(
      {
        ok: false,
        code: classified.code,
        error: classified.message,
      },
      { status: classified.status }
    );
  }
}
