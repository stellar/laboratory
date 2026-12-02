import { test, expect } from "@playwright/test";
import { baseURL } from "../../playwright.config";
import { SAVED_ACCOUNT_1 } from "./mock/localStorage";

/**
 * These tests cover the Deploy Contract page's pre-transaction UI states:
 * initial load, source account validation, file picker validation/reset, and
 * the Futurenet unsupported-network branch.
 *
 * They intentionally do not cover the full upload/deploy transaction workflow.
 * That path requires mocking RPC account lookup, transaction preparation,
 * Wasm lookup, signing, and submission responses; keeping those out of this
 * spec gives us stable page-level coverage without coupling these tests to
 * generated XDR details or Stellar RPC response internals.
 */

const DEPLOY_CONTRACT_ROUTE = `${baseURL}/smart-contracts/deploy-contract`;
const FUTURENET_ROUTE = `${DEPLOY_CONTRACT_ROUTE}?$=network$id=futurenet&label=Futurenet&horizonUrl=https:////horizon-futurenet.stellar.org&rpcUrl=https:////rpc-futurenet.stellar.org&passphrase=Test%20SDF%20Future%20Network%20/;%20October%202022;;`;

test.describe("Smart Contracts: Deploy Contract", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(DEPLOY_CONTRACT_ROUTE);
  });

  test("Loads the upload and deploy flow", async ({ page }) => {
    await expect(page.locator("h1")).toHaveText("Upload and deploy contract");
    await expect(page.getByLabel("Source account")).toHaveValue("");

    await expect(page.locator("#file-picker")).toBeDisabled();
    // Upload/deploy transaction paths are intentionally out of scope here.
    await expect(
      page.getByRole("button", { name: "Build upload transaction" }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Build deploy transaction" }),
    ).toBeDisabled();
  });

  test("Validates source account and file selection", async ({ page }) => {
    const sourceAccountInput = page.getByLabel("Source account");
    const fileInput = page.locator("#file-picker");
    const buildUploadButton = page.getByRole("button", {
      name: "Build upload transaction",
    });

    await sourceAccountInput.fill("not-a-public-key");
    await expect(page.getByText("Public key is invalid.")).toBeVisible();
    await expect(fileInput).toBeEnabled();

    await sourceAccountInput.fill(SAVED_ACCOUNT_1);
    await expect(page.getByText("Public key is invalid.")).toBeHidden();

    await fileInput.setInputFiles({
      name: "contract.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not a wasm file"),
    });
    await expect(
      page.getByText(
        "The uploaded file is not a valid Wasm file. Please upload a .wasm file.",
      ),
    ).toBeVisible();
    await expect(buildUploadButton).toBeDisabled();

    await page.getByRole("button", { name: "Clear", exact: true }).click();
    await expect(sourceAccountInput).toHaveValue("");
    await expect(page.getByText("Public key is invalid.")).toBeHidden();
    await expect(fileInput).toBeDisabled();
  });

  test("Shows Futurenet unsupported state", async ({ page }) => {
    await page.goto(FUTURENET_ROUTE);

    await expect(page.locator("h1")).toHaveText("Upload and deploy contract");
    await expect(
      page.getByText(
        "Upload and deploy contract is not supported on Futurenet. Please switch to Testnet or Mainnet to get started.",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Switch to testnet" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Switch to mainnet" }),
    ).toBeVisible();
    await expect(page.getByLabel("Source account")).toBeHidden();
  });

  test("Explains that Mainnet needs an RPC URL", async ({ page }) => {
    // Mainnet has no public RPC endpoint, so the stored network has no RPC URL.
    // Seeding it directly avoids the network settings review modal that only
    // shows on the first visit to a network.
    await page.addInitScript(() => {
      window.localStorage.setItem(
        "stellar_lab_network",
        JSON.stringify({
          id: "mainnet",
          label: "Mainnet",
          horizonUrl: "https://horizon.stellar.org",
          rpcUrl: "",
          passphrase: "Public Global Stellar Network ; September 2015",
        }),
      );
    });

    await page.goto(DEPLOY_CONTRACT_ROUTE);

    // Reproduce the reported flow: pick a source account, choose a Wasm file
    // and ask for the upload transaction.
    await page.getByLabel("Source account").fill(SAVED_ACCOUNT_1);
    await page.locator("#file-picker").setInputFiles({
      name: "contract.wasm",
      mimeType: "application/wasm",
      buffer: Buffer.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]),
    });

    const buildUploadButton = page.getByRole("button", {
      name: "Build upload transaction",
    });
    await expect(buildUploadButton).toBeEnabled();
    await buildUploadButton.click();

    // The user is told what is missing and what to do about it.
    await expect(
      page.getByText("No RPC URL is configured for Mainnet."),
    ).toBeVisible();
    await expect(
      page.getByText("open the network selector in the header"),
    ).toBeVisible();

    // The raw URL error the SDK used to throw must not reach the user.
    await expect(page.getByText(/Failed to construct 'URL'/)).toHaveCount(0);
  });
});
