import { getFriendbotErrorMessage } from "@/helpers/getFriendbotErrorMessage";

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
