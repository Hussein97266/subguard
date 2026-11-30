import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/cron/send-reminders/route";

describe("/api/cron/send-reminders route handler", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.CRON_SECRET;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.RESEND_API_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("returns 401 Unauthorized when Authorization header is missing or mismatched", async () => {
    process.env.CRON_SECRET = "my-secret-token";

    const noAuth = await GET(new Request("https://subguard.test/api/cron/send-reminders"));
    expect(noAuth.status).toBe(401);

    const badAuth = await POST(
      new Request("https://subguard.test/api/cron/send-reminders", {
        method: "POST",
        headers: { authorization: "Bearer wrong-token" },
      }),
    );
    expect(badAuth.status).toBe(401);
  });

  it("returns graceful dry-run JSON when authorized but Supabase/Resend are unconfigured", async () => {
    process.env.CRON_SECRET = "my-secret-token";

    const res = await GET(
      new Request("https://subguard.test/api/cron/send-reminders", {
        headers: { authorization: "Bearer my-secret-token" },
      }),
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.ok).toBe(true);
    expect(json.mode).toBe("dry-run");
    expect(json.configured).toEqual({ supabaseAdmin: false, resend: false });
  });
});
