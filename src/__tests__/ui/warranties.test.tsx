import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import WarrantiesPage from "@/app/warranties/page";
import { AppProviders } from "@/context/AppProviders";

vi.mock("next/navigation", () => ({
  usePathname: () => "/warranties",
}));

describe("WarrantiesPage UI", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("creates a warranty with a receipt file, displays countdown bar, and opens Receipt Preview modal", async () => {
    const user = userEvent.setup();
    const createUrlSpy = vi.fn(() => "blob:test-receipt-preview");
    const revokeUrlSpy = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: createUrlSpy,
      revokeObjectURL: revokeUrlSpy,
    });

    try {
      render(
        <AppProviders>
          <WarrantiesPage />
        </AppProviders>,
      );

      const addButtons = await screen.findAllByRole("button", { name: /Add Warranty/i });
      await user.click(addButtons[0]);

      await user.type(screen.getByLabelText(/Product Name/i), "LG C4 OLED TV");
      await user.type(screen.getByLabelText(/Brand \/ Retailer/i), "Best Buy");
      await user.click(screen.getByRole("button", { name: "24m" }));
      await user.type(screen.getByLabelText(/Purchase Price/i), "1499");
      await user.type(screen.getByLabelText(/Serial Number/i), "LG-998877");

      const fileInput = screen.getByLabelText(/Upload Receipt Image/i);
      const receiptFile = new File(["img-content"], "receipt.webp", {
        type: "image/webp",
      });
      await user.upload(fileInput, receiptFile);

      await waitFor(() => {
        expect(screen.getByText(/Receipt attached/i)).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /^Save$/i }));

      await waitFor(() => {
        expect(screen.getByText("LG C4 OLED TV")).toBeInTheDocument();
      });
      expect(screen.getByRole("progressbar")).toBeInTheDocument();
      expect(screen.getByText(/S\/N: LG-998877/i)).toBeInTheDocument();

      // Open full-screen Receipt Preview modal
      await user.click(screen.getByRole("button", { name: /View Receipt/i }));

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });
      expect(screen.getByAltText("LG C4 OLED TV")).toHaveAttribute(
        "src",
        "blob:test-receipt-preview",
      );

      await user.click(screen.getByRole("button", { name: /Zoom in/i }));
      expect(screen.getByText("125%")).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
