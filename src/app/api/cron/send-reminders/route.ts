import { NextResponse } from "next/server";
import { getTodayUtcIsoDate } from "@/lib/domain/dates";
import { getAppUrl, getCronSecret, getGmailSmtpConfig } from "@/lib/env";
import {
  createGmailSmtpSender,
  executeReminderRun,
  verifyCronAuthorization,
} from "@/lib/email/reminderEngine";
import { SUBGUARD_PRODUCTION_URL } from "@/lib/email/templates";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

async function handleCronRequest(request: Request) {
  const cronSecret = getCronSecret();
  const authHeader = request.headers.get("authorization");

  if (!verifyCronAuthorization(authHeader, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseAdmin = createSupabaseAdminClient();
  const gmailConfig = getGmailSmtpConfig();

  if (!supabaseAdmin) {
    return NextResponse.json({
      ok: true,
      mode: "dry-run",
      referenceDate: getTodayUtcIsoDate(),
      configured: {
        supabaseAdmin: false,
        gmailSmtp: Boolean(gmailConfig),
      },
      matchedSubscriptions: 0,
      matchedWarranties: 0,
      sentSubscriptions: 0,
      sentWarranties: 0,
      message: "Supabase service role not configured; skipping live reminder dispatch.",
    });
  }

  try {
    const emailSender = gmailConfig ? createGmailSmtpSender(gmailConfig) : null;
    const configuredAppUrl = getAppUrl();
    const emailAppUrl =
      configuredAppUrl !== "http://localhost:3000"
        ? configuredAppUrl
        : SUBGUARD_PRODUCTION_URL;

    const summary = await executeReminderRun({
      supabase: supabaseAdmin,
      emailSender,
      fromEmail: gmailConfig ? gmailConfig.fromEmail : "SubGuard <noreply@subguard.app>",
      replyTo: gmailConfig?.user,
      appUrl: emailAppUrl,
    });

    return NextResponse.json({
      ...summary,
      configured: {
        supabaseAdmin: true,
        gmailSmtp: Boolean(gmailConfig),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Reminder job failed.",
      },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return handleCronRequest(request);
}

export async function POST(request: Request) {
  return handleCronRequest(request);
}
