import { baseURL } from "../../playwright.config";
import { test, expect } from "@playwright/test";

type GuardWindow = Window & {
  NeevaiChat?: unknown;
  __cspViolations?: string[];
};

const ROUTES = [
  "/",
  "/account/create",
  "/transaction/build",
  "/xdr/view",
  "/endpoints",
  "/network-limits",
];

// Guards against the removed NeevAI chat widget coming back: no requests to
// its hosts, no global, no script tag, and no CSP violations on load.
test.describe("No third-party chat widget", () => {
  for (const route of ROUTES) {
    test(`No chat widget or CSP violations on ${route}`, async ({ page }) => {
      const chatRequests: string[] = [];

      page.on("request", (req) => {
        if (/neevai/i.test(req.url())) {
          chatRequests.push(req.url());
        }
      });

      await page.addInitScript(() => {
        const win = window as GuardWindow;
        win.__cspViolations = [];
        document.addEventListener("securitypolicyviolation", (e) =>
          win.__cspViolations?.push(`${e.violatedDirective} ${e.blockedURI}`),
        );
      });

      await page.goto(`${baseURL}${route}`);
      await expect(page.locator("h1").first()).toBeVisible();
      await page.waitForLoadState("networkidle");

      expect(chatRequests).toEqual([]);
      await expect(page.locator("script#neevai-chat")).toHaveCount(0);
      expect(
        await page.evaluate(() => typeof (window as GuardWindow).NeevaiChat),
      ).toBe("undefined");
      expect(
        await page.evaluate(() => (window as GuardWindow).__cspViolations),
      ).toEqual([]);
    });
  }
});
