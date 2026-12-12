import { baseURL } from "../../playwright.config";
import { test, expect, Page } from "@playwright/test";
import {
  Address,
  Networks,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { STELLAR_EXPERT_API } from "@/constants/settings";
import {
  MOCK_SAC_CONTRACT_ID,
  MOCK_SAC_CONTRACT_TYPE_RESPONSE,
} from "./mock/smartContracts";
import { mockRpcRequest } from "./mock/helpers";

// A second, valid contract ID. The getLedgerEntries mock returns the same SAC
// entry for any ID, so both contracts load as SACs and share `SAC_SPEC`.
const SECOND_SAC_CONTRACT_ID =
  "CADQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQP5KR";

/**
 * Regression test: switching the Contract ID to a contract that is already
 * cached keeps the Invoke contract tab mounted. The transaction the tab builds
 * must call the contract on screen, not the one open when the tab mounted.
 */
test.describe("Smart Contracts: Invoke Contract — switching contracts", () => {
  test.beforeEach(async ({ page }) => {
    await mockRpcRequest({
      page,
      rpcMethod: "getLedgerEntries",
      bodyJsonResponse: MOCK_SAC_CONTRACT_TYPE_RESPONSE,
    });

    // SE Contract Info isn't relevant here; fail fast instead of going live.
    await page.route(`${STELLAR_EXPERT_API}/testnet/contract/*`, (route) =>
      route.fulfill({
        status: 404,
        contentType: "application/json",
        body: "{}",
      }),
    );
  });

  /**
   * Caches contract `first`, opens contract `second` on the Invoke tab, then
   * switches the Contract ID back to `first` in one input event (like a paste
   * or a pick from the saved contracts dropdown). Returns the `decimals` card.
   */
  const switchToCachedContract = async ({
    page,
    first,
    second,
  }: {
    page: Page;
    first: string;
    second: string;
  }) => {
    await page.goto(`${baseURL}/smart-contracts/contract-explorer`);

    const contractIdInput = page.getByLabel("Contract ID");

    // Load `first` so it is in the query cache. The page writes the ID to the
    // URL once the contract has loaded.
    await contractIdInput.fill(first);
    await expect(page).toHaveURL(new RegExp(first));

    // Load `second` and open its Invoke tab.
    await contractIdInput.fill(second);
    await expect(page).toHaveURL(new RegExp(second));
    await page.getByTestId("contract-invoke").click();
    await expect(page.getByTestId("contract-invoke")).toHaveAttribute(
      "data-is-active",
      "true",
    );

    const invokeContainer = page.getByTestId("invoke-contract-container");
    await expect(
      invokeContainer.getByText("decimals", { exact: true }),
    ).toBeVisible();

    // Switch back to the cached `first` in one step.
    await contractIdInput.fill(first);
    await expect(contractIdInput).toHaveValue(first);

    const decimalsTitle = invokeContainer.getByText("decimals", {
      exact: true,
    });
    await expect(decimalsTitle).toBeVisible();

    return decimalsTitle.locator(
      'xpath=ancestor::*[contains(@class, "Card")][1]',
    );
  };

  test("Simulate calls the contract on screen", async ({ page }) => {
    let simulatedEnvelope: string | undefined;

    await page.route("https://soroban-testnet.stellar.org", async (route) => {
      const postData = route.request().postDataJSON();

      if (postData?.method === "simulateTransaction") {
        simulatedEnvelope ??= postData.params.transaction;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: postData.id,
            result: { error: "mock", latestLedger: 1 },
          }),
        });
      } else {
        await route.fallback();
      }
    });

    const decimalsCard = await switchToCachedContract({
      page,
      first: MOCK_SAC_CONTRACT_ID,
      second: SECOND_SAC_CONTRACT_ID,
    });

    await decimalsCard
      .getByRole("button", { name: "Simulate", exact: true })
      .click();

    await expect.poll(() => simulatedEnvelope).toBeTruthy();

    const tx = TransactionBuilder.fromXdr(
      simulatedEnvelope as string,
      Networks.TESTNET,
    );
    const op = tx.operations[0] as Operation.InvokeHostFunction;

    expect(op.type).toBe("invokeHostFunction");

    expect(op.func.type).toBe("hostFunctionTypeInvokeContract");

    const invokeArgs = op.func.value as {
      contractAddress: Parameters<typeof Address.fromScAddress>[0];
      functionName: { toString: () => string };
    };

    expect(invokeArgs.functionName.toString()).toBe("decimals");
    expect(Address.fromScAddress(invokeArgs.contractAddress).toString()).toBe(
      MOCK_SAC_CONTRACT_ID,
    );
  });

  test("'Use another signing method' prefills the contract on screen", async ({
    page,
  }) => {
    // Client-side navigation to /transaction/build compiles on demand in CI.
    test.slow();

    const decimalsCard = await switchToCachedContract({
      page,
      first: MOCK_SAC_CONTRACT_ID,
      second: SECOND_SAC_CONTRACT_ID,
    });

    await page.locator('label[for="invoke-contract-signing-another"]').click();
    await decimalsCard
      .getByRole("button", { name: "Build transaction" })
      .click();

    await page.waitForURL("**/transaction/build**");

    const stored = await page.evaluate(() =>
      sessionStorage.getItem("stellar_lab_tx_flow_build"),
    );
    const parsed = JSON.parse(stored as string);
    const invokeParam = JSON.parse(
      parsed.state.build.soroban.operation.params.invoke_contract,
    );

    expect(invokeParam.contract_id).toBe(MOCK_SAC_CONTRACT_ID);
    expect(invokeParam.function_name).toBe("decimals");
  });
});
