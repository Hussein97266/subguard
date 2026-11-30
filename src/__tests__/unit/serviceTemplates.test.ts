import { describe, expect, it } from "vitest";
import { isValidHttpUrl } from "@/lib/domain/dates";
import {
  getServiceTemplateById,
  searchServiceTemplates,
  SERVICE_TEMPLATES,
} from "@/lib/domain/serviceTemplates";
import {
  BILLING_CYCLES,
  SUBSCRIPTION_CATEGORIES,
  SUPPORTED_CURRENCIES,
} from "@/lib/domain/types";

describe("serviceTemplates catalog", () => {
  it("contains at least 20 well-formed global services with valid cancel URLs", () => {
    expect(SERVICE_TEMPLATES.length).toBeGreaterThanOrEqual(20);

    const ids = new Set<string>();
    for (const template of SERVICE_TEMPLATES) {
      expect(ids.has(template.id)).toBe(false);
      ids.add(template.id);

      expect(template.name.trim().length).toBeGreaterThan(0);
      expect(template.defaultAmount).toBeGreaterThan(0);
      expect(SUPPORTED_CURRENCIES).toContain(template.defaultCurrency);
      expect(BILLING_CYCLES).toContain(template.defaultCycle);
      expect(SUBSCRIPTION_CATEGORIES).toContain(template.category);
      expect(isValidHttpUrl(template.cancelUrl)).toBe(true);
      expect(template.brandColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(template.monogram.trim().length).toBeGreaterThanOrEqual(1);
    }
  });

  it("supports lookup by id, keyword, and category", () => {
    const netflix = getServiceTemplateById("netflix");
    expect(netflix?.name).toBe("Netflix");

    const aiResults = searchServiceTemplates("", "ai");
    expect(aiResults.some((t) => t.id === "chatgpt-plus")).toBe(true);
    expect(aiResults.some((t) => t.id === "claude-pro")).toBe(true);

    const claudeSearch = searchServiceTemplates("claude");
    expect(claudeSearch).toHaveLength(1);
    expect(claudeSearch[0].id).toBe("claude-pro");
  });
});
