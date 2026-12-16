import { baseURL } from "../../playwright.config";
import { test, expect } from "@playwright/test";

test.describe("Fee Bump Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${baseURL}/transaction/fee-bump`);
  });

  test("Loads", async ({ page }) => {
    await expect(page.locator("h1")).toHaveText("Fee bump transaction");
  });

  test.describe("Render", () => {
    let successCard: any;

    test.beforeEach(async ({ page }) => {
      await page
        .getByLabel("Fee-paying account")
        .fill("GA46LGGOLXJY5OSX6N4LHV4MWDFXNGLK76I4NDNKKYAXRRSKI5AJGMXG");
      await page
        .getByLabel("Base64 encoded XDR")
        .fill(
          "AAAAAgAAAAA55ZjOXdOOulfzeLPXjLDLdplq/5HGjapWAXjGSkdAkwAAAGQADQioAAAAAQAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAC7OH53UcxOpgzL8V6oMoe/fz8QrTsG/TE1hHiDWv0K/AAAAAJUC+QAAAAAAAAAAAA=",
        );

      successCard = page.getByTestId("fee-bump-success");
    });

    test("Base Fee validation + Success", async ({ page }) => {
      // Base fee not filled in yet
      await expect(page.getByLabel("Maximum fee")).toBeHidden();

      await page.getByLabel("Base Fee").fill("10");

      await expect(
        page.getByText("Invalid baseFee, it should be at least 100 stroops."),
      ).toBeVisible();
      await expect(page.getByLabel("Maximum fee")).toBeHidden();

      await page.getByLabel("Base Fee").fill(BASE_FEE);

      await expect(successCard).toBeVisible();
      await expect(
        successCard.getByText("Network Passphrase:").locator("+ div"),
      ).toHaveText("Test SDF Network ; September 2015");
      await expect(successCard.getByText("XDR:").locator("+ div")).toHaveText(
        MOCK_XDR,
      );
      await expect(page.getByLabel("Maximum fee")).toHaveValue(
        "200 stroops (0.00002 XLM)",
      );
      await expect(page.getByLabel("Maximum fee")).toBeDisabled();

      // Clear
      await page.getByTestId("clear-all-button").click();
      await page.getByText("Clear all").click();
      await expect(successCard).toBeHidden();
      await expect(page.getByLabel("Maximum fee")).toBeHidden();
    });

    test("Advance to Sign step", async ({ page }) => {
      await page.getByLabel("Base Fee").fill(BASE_FEE);

      const nextButton = page.getByRole("button", {
        name: "Sign transaction",
        exact: true,
      });

      await expect(nextButton).toBeVisible();
      await nextButton.click();

      await expect(page.locator("h1")).toHaveText("Sign transaction");
    });

    test("View in XDR viewer", async ({ page }) => {
      await page.getByLabel("Base Fee").fill(BASE_FEE);

      const viewButton = page.getByRole("button", {
        name: "View in XDR viewer",
        exact: true,
      });

      await expect(viewButton).toBeVisible();
      await viewButton.click();

      await page.waitForURL("**/xdr/view");

      await expect(page.locator("h1")).toHaveText("View XDR");
      await expect(page.getByLabel("Base64 encoded XDR")).toHaveText(MOCK_XDR);
    });
  });

  test("Maximum fee includes the inner Soroban resource fee", async ({
    page,
  }) => {
    await page
      .getByLabel("Fee-paying account")
      .fill("GA46LGGOLXJY5OSX6N4LHV4MWDFXNGLK76I4NDNKKYAXRRSKI5AJGMXG");
    await page.getByLabel("Base64 encoded XDR").fill(MOCK_SOROBAN_INNER_XDR);
    await page.getByLabel("Base Fee").fill(BASE_FEE);

    // Base fee 100 x (1 operation + 1) + resource fee 10000000
    await expect(page.getByLabel("Maximum fee")).toHaveValue(
      "10000200 stroops (1.00002 XLM)",
    );
    await expect(
      page.getByText(
        "Includes the inner transaction's resource fee of 10000000 stroops (1 XLM)",
      ),
    ).toBeVisible();
  });
});

// =============================================================================
// Mock data
// =============================================================================
const MOCK_XDR =
  "AAAABQAAAAA55ZjOXdOOulfzeLPXjLDLdplq/5HGjapWAXjGSkdAkwAAAAAAAADIAAAAAgAAAAA55ZjOXdOOulfzeLPXjLDLdplq/5HGjapWAXjGSkdAkwAAAGQADQioAAAAAQAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAC7OH53UcxOpgzL8V6oMoe/fz8QrTsG/TE1hHiDWv0K/AAAAAJUC+QAAAAAAAAAAAAAAAAAAAAAAA==";
// Testnet inner transaction with one ExtendFootprintTtl operation and a
// declared resource fee of 10000000 stroops (1 XLM)
const MOCK_SOROBAN_INNER_XDR =
  "AAAAAgAAAADoM8NU3tAi6JAjCnNVWh952Uij7zLQ3V4lz56zUz3ekACYluQAAAAAAAAAAgAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAGQAAAAAAAAPoAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAmJaAAAAAAVM93pAAAABARxWCMsb/ExYP3KNXTNOoYPBRst4Jel0wb++VY/qyR1VT9Rh+i1eXNFFk5ZUeA+au1yPOjAoNDEGqJAv4RggWBw==";
const BASE_FEE = "100";
