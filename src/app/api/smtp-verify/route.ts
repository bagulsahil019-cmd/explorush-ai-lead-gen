import { NextResponse } from "next/server";
import {
  classifySmtpError,
  createSmtpTransporter,
  maskEmail,
  validateSmtpEnv,
} from "@/lib/smtp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const validation = validateSmtpEnv();
  if (!validation.valid || !validation.config) {
    return NextResponse.json(
      {
        ok: false,
        code: "SMTP_NOT_CONFIGURED",
        missing: validation.missing,
        issues: validation.issues,
        error: `SMTP configuration incomplete.${
          validation.missing.length > 0
            ? ` Missing: ${validation.missing.join(", ")}.`
            : ""
        }${
          validation.issues.length > 0 ? ` ${validation.issues.join(" ")}` : ""
        }`,
      },
      { status: 503 }
    );
  }

  try {
    const transporter = createSmtpTransporter(validation.config);
    await transporter.verify();
    return NextResponse.json({
      ok: true,
      host: validation.config.host,
      port: validation.config.port,
      userMasked: maskEmail(validation.config.user),
      fromMasked: maskEmail(validation.config.from),
      message: "SMTP connection and authentication verified successfully.",
    });
  } catch (err) {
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
