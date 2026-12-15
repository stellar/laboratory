import {
  getFriendbotErrorMessage,
  isUnconfirmedFundingError,
} from "@/helpers/getFriendbotErrorMessage";

const ADDRESS = "GBIPXRJY4MRSO7IFGTS7KTJOAC2TUKPBOUDY7BF7NOR6WINCZ7FOBMEH";

describe("getFriendbotErrorMessage", () => {
  it("reports an already funded account (current Friendbot detail)", () => {
    expect(
      getFriendbotErrorMessage(
        new Error("account already funded to starting balance"),
        ADDRESS,
      ),
    ).toContain("This account is already funded");
  });

  it("reports an already funded account (createAccountAlreadyExist)", () => {
    expect(
      getFriendbotErrorMessage(
        new Error("op_already_exists (createAccountAlreadyExist)"),
        ADDRESS,
      ),
    ).toContain("This account is already funded");
  });

  it("reports a failed funding transaction", () => {
    expect(
      getFriendbotErrorMessage(
        new Error(
          `Funding address ${ADDRESS} failed: transaction status FAILED`,
        ),
        ADDRESS,
      ),
    ).toBe(
      `Unable to fund GBIP...BMEH on the test network. Details: Funding address ${ADDRESS} failed: transaction status FAILED`,
    );
  });

  it("reports a network without a Friendbot URL", () => {
    expect(
      getFriendbotErrorMessage(
        new Error("No friendbot URL configured for current network"),
        ADDRESS,
      ),
    ).toBe(
      "Friendbot isn’t available on this network. The RPC server didn’t return a Friendbot URL.",
    );
  });

  it("includes the details for other errors", () => {
    expect(getFriendbotErrorMessage(new Error("Network Error"), ADDRESS)).toBe(
      "Unable to fund GBIP...BMEH on the test network. Details: Network Error",
    );
  });

  it("handles a non-Error value", () => {
    expect(getFriendbotErrorMessage(undefined, ADDRESS)).toBe(
      "Unable to fund GBIP...BMEH on the test network.",
    );
  });
});

describe("isUnconfirmedFundingError", () => {
  it("is true when RPC hasn't seen the funding transaction yet", () => {
    expect(
      isUnconfirmedFundingError(
        new Error(
          `Funding address ${ADDRESS} failed: transaction status NOT_FOUND`,
        ),
      ),
    ).toBe(true);
  });

  it.each([
    [
      "a failed funding transaction",
      new Error(`Funding address ${ADDRESS} failed: transaction status FAILED`),
    ],
    [
      "an already funded account",
      new Error("account already funded to starting balance"),
    ],
    ["a network error", new Error("Network Error")],
    ["a non-Error value", "transaction status NOT_FOUND"],
  ])("is false for %s", (_, error) => {
    expect(isUnconfirmedFundingError(error)).toBe(false);
  });
});
