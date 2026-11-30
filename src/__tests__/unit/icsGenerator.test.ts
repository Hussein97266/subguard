import { describe, expect, it } from "vitest";
import {
  escapeIcsText,
  generateSubscriptionIcs,
  getIcsFilename,
} from "@/lib/domain/icsGenerator";
import type { Subscription } from "@/lib/domain/types";

const sampleSub: Subscription = {
  id: "11111111-2222-4333-8444-555555555555",
  name: "ChatGPT Plus, Team; Pro",
  category: "ai",
  amount: 20,
  currency: "USD",
  billingCycle: "monthly",
  isFreeTrial: true,
  nextRenewalDate: "2026-12-03",
  reminderDaysBefore: 3,
  cancelUrl: "https://chatgpt.com/#settings/Subscription",
  notes: "Cancel before trial converts\nCheck usage",
  status: "active",
  lastRemindedForDate: null,
  createdAt: "2026-11-29T00:00:00.000Z",
  updatedAt: "2026-11-29T00:00:00.000Z",
};

describe("icsGenerator", () => {
  it("escapes special RFC 5545 text characters", () => {
    expect(escapeIcsText("A, B; C\\D\nLine2")).toBe("A\\, B\\; C\\\\D\\nLine2");
  });

  it("generates valid RFC 5545 calendar content with VALARM", () => {
    const ics = generateSubscriptionIcs(sampleSub, {
      now: new Date("2026-11-29T12:00:00.000Z"),
    });

    // Unfold RFC 5545 continuation lines for structural assertions
    const unfolded = ics.replace(/\r\n /g, "");

    expect(ics.endsWith("\r\n")).toBe(true);
    expect(unfolded).toContain("BEGIN:VCALENDAR\r\n");
    expect(unfolded).toContain("BEGIN:VEVENT\r\n");
    expect(unfolded).toContain("UID:subguard-11111111-2222-4333-8444-555555555555@subguard.app");
    expect(unfolded).toContain("DTSTAMP:20261129T120000Z");
    expect(unfolded).toContain("DTSTART;VALUE=DATE:20261203");
    expect(unfolded).toContain("DTEND;VALUE=DATE:20261204");
    expect(unfolded).toContain("SUMMARY:[Free Trial Ends] ChatGPT Plus\\, Team\\; Pro (USD 20.00)");
    expect(unfolded).toContain("URL:https://chatgpt.com/#settings/Subscription");
    expect(unfolded).toContain("BEGIN:VALARM\r\nACTION:DISPLAY");
    expect(unfolded).toContain("TRIGGER:-P3D");
    expect(unfolded).toContain("END:VALARM\r\nEND:VEVENT\r\nEND:VCALENDAR");
  });

  it("omits unsafe non-http URLs and creates clean filenames", () => {
    const unsafeSub: Subscription = {
      ...sampleSub,
      name: "Netflix HD / 4K!",
      cancelUrl: "javascript:alert(1)",
    };
    const ics = generateSubscriptionIcs(unsafeSub);
    expect(ics).not.toContain("javascript:");
    expect(ics).not.toContain("URL:");
    expect(getIcsFilename(unsafeSub)).toBe("netflix-hd-4k-reminder.ics");
  });
});
