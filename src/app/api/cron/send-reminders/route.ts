import { NextResponse } from "next/server";
import { getTodayUtcIsoDate } from "@/lib/domain/dates";
import { getAppUrl, getCronSecret, getResendConfig } from "@/lib/env";
import {
  createResendSender,
  executeReminderRun,
  verifyCronAuthorization,
} from "@/lib/email/reminderEngine";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

async function handleCronRequest(request: Request) {
  const cronSecret = getCronSecret();
  const authHeader = request.headers.get("authorization");

  if (!verifyCronAuthorization(authHeader, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseAdmin = createSupabaseAdminClient();
  const resendConfig = getResendConfig();

  if (!supabaseAdmin) {
    return NextResponse.json({
      ok: true,
      mode: "dry-run",
      referenceDate: getTodayUtcIsoDate(),
      configured: {
        supabaseAdmin: false,
        resend: Boolean(resendConfig),
      },
      matchedSubscriptions: 0,
      matchedWarranties: 0,
      sentSubscriptions: 0,
      sentWarranties: 0,
      message: "Supabase service role not configured; skipping live reminder dispatch.",
    });
  }

  try {
    const emailSender = resendConfig ? createResendSender(resendConfig.apiKey) : null;
    const summary = await executeReminderRun({
      supabase: supabaseAdmin,
      emailSender,
      fromEmail: resendConfig?.fromEmail ?? "SubGuard Alerts <alerts@subguard.app>",
      appUrl: getAppUrl(),
    });

    return NextResponse.json({
      ...summary,
      configured: {
        supabaseAdmin: true,
        resend: Boolean(resendConfig),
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
