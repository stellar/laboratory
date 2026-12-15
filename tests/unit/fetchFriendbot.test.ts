import { rpc as StellarRpc } from "@stellar/stellar-sdk";

import { fetchFriendbot, FriendbotError } from "@/query/useFriendBot";
import { Network } from "@/types/types";

const PUBLIC_KEY = "GBPIMUEJFYS7RT23QO2ACH2JMKGXLXZI4E5ACBSQMF32RKZ5H3SVNL5F";

const TESTNET: Network = {
  id: "testnet",
  label: "Testnet",
  horizonUrl: "https://horizon-testnet.stellar.org",
  rpcUrl: "https://soroban-testnet.stellar.org",
  passphrase: "Test SDF Network ; September 2015",
};

const CUSTOM: Network = {
  id: "custom",
  label: "Custom",
  horizonUrl: "http://localhost:8000",
  rpcUrl: "http://localhost:8000/rpc",
  passphrase: "Standalone Network ; February 2017",
};

const FUNDED_TX = {
  status: "SUCCESS",
  txHash: "abc",
} as unknown as StellarRpc.Api.GetSuccessfulTransactionResponse;

/** Calls `fetchFriendbot` and returns what it throws */
const getError = async (network: Network) => {
  try {
    await fetchFriendbot({ network, publicKey: PUBLIC_KEY, headers: {} });
  } catch (e) {
    return e as FriendbotError;
  }

  throw new Error("Expected fetchFriendbot to throw");
};

describe("fetchFriendbot", () => {
  let fundAddress: jest.SpyInstance;

  beforeEach(() => {
    fundAddress = jest
      .spyOn(StellarRpc.Server.prototype, "fundAddress")
      .mockResolvedValue(FUNDED_TX);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns the funding transaction on success", async () => {
    await expect(
      fetchFriendbot({ network: TESTNET, publicKey: PUBLIC_KEY, headers: {} }),
    ).resolves.toBe(FUNDED_TX);

    expect(fundAddress).toHaveBeenCalledWith(
      PUBLIC_KEY,
      "https://friendbot.stellar.org/",
    );
  });

  it("lets RPC find the Friendbot URL for custom networks", async () => {
    await fetchFriendbot({
      network: CUSTOM,
      publicKey: PUBLIC_KEY,
      headers: {},
    });

    expect(fundAddress).toHaveBeenCalledWith(PUBLIC_KEY, undefined);
  });

  it("succeeds without the transaction when RPC hasn't seen it yet", async () => {
    fundAddress.mockRejectedValue(
      new Error(
        `Funding address ${PUBLIC_KEY} failed: transaction status NOT_FOUND`,
      ),
    );

    await expect(
      fetchFriendbot({ network: TESTNET, publicKey: PUBLIC_KEY, headers: {} }),
    ).resolves.toBeNull();
  });

  it("requires RPC", async () => {
    const error = await getError({ ...TESTNET, rpcUrl: "" });

    expect(error).toBeInstanceOf(FriendbotError);
    expect(error.code).toBe("no rpc");
    expect(error.message).toBe("Please use a network that supports RPC");
    expect(fundAddress).not.toHaveBeenCalled();
  });

  it.each([
    ["the request fails", new TypeError("Failed to fetch")],
    ["the request times out", new Error("timeout of 30000ms exceeded")],
  ])("returns unreachable when %s", async (_, thrown) => {
    fundAddress.mockRejectedValue(thrown);

    const error = await getError(TESTNET);

    expect(error.code).toBe("unreachable");
    expect(error.message).toBe(
      `Unable to fund GBPI...NL5F on the test network. Details: ${thrown.message}`,
    );
  });

  it.each([
    "account already funded to starting balance",
    "op_already_exists (createAccountAlreadyExist)",
  ])("returns already funded for %s", async (detail) => {
    fundAddress.mockRejectedValue(new Error(detail));

    const error = await getError(TESTNET);

    expect(error.code).toBe("already funded");
    expect(error.message).toBe(
      "This account is already funded. Therefore, we are unable to fund GBPI...NL5F on the test network.",
    );
  });

  it("returns no friendbot url when RPC doesn't return one", async () => {
    fundAddress.mockRejectedValue(
      new Error("No friendbot URL configured for current network"),
    );

    const error = await getError(CUSTOM);

    expect(error.code).toBe("no friendbot url");
    expect(error.message).toBe(
      "Friendbot isn’t available on this network. The RPC server didn’t return a Friendbot URL.",
    );
  });

  it.each([
    ["an HTTP error", "Request failed with status code 502"],
    [
      "a failed funding transaction",
      `Funding address ${PUBLIC_KEY} failed: transaction status FAILED`,
    ],
  ])("returns failed with the details for %s", async (_, message) => {
    fundAddress.mockRejectedValue(new Error(message));

    const error = await getError(TESTNET);

    expect(error.code).toBe("failed");
    expect(error.message).toBe(
      `Unable to fund GBPI...NL5F on the test network. Details: ${message}`,
    );
  });
});
