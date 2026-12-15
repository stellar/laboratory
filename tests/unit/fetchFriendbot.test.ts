import { rpc as StellarRpc } from "@stellar/stellar-sdk";

import { fetchFriendbot, FriendbotError } from "@/query/useFriendBot";
import { Network } from "@/types/types";

const PUBLIC_KEY = "GBPIMUEJFYS7RT23QO2ACH2JMKGXLXZI4E5ACBSQMF32RKZ5H3SVNL5F";
const TX_HASH =
  "3a610323e49fb4d9845272066f3f6ef745dc2f9ba9fd9a1be6dcdc3b0cf16e6d";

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
  status: StellarRpc.Api.GetTransactionStatus.SUCCESS,
  txHash: TX_HASH,
} as unknown as StellarRpc.Api.GetTransactionResponse;

const fund = (network: Network, headers = {}) =>
  fetchFriendbot({ network, publicKey: PUBLIC_KEY, headers });

/** Calls `fetchFriendbot` and returns what it throws */
const getError = async (network: Network) => {
  try {
    await fund(network);
  } catch (e) {
    return e as FriendbotError;
  }

  throw new Error("Expected fetchFriendbot to throw");
};

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

describe("fetchFriendbot", () => {
  let fetchSpy: jest.SpyInstance;
  let getNetwork: jest.SpyInstance;
  let pollTransaction: jest.SpyInstance;

  beforeEach(() => {
    fetchSpy = jest
      .spyOn(global, "fetch")
      .mockResolvedValue(jsonResponse(200, { hash: TX_HASH }));
    getNetwork = jest
      .spyOn(StellarRpc.Server.prototype, "getNetwork")
      .mockResolvedValue({
        friendbotUrl: "http://localhost:8000/friendbot",
      } as StellarRpc.Api.GetNetworkResponse);
    pollTransaction = jest
      .spyOn(StellarRpc.Server.prototype, "pollTransaction")
      .mockResolvedValue(FUNDED_TX);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("funds with Friendbot and confirms the transaction with RPC", async () => {
    await expect(fund(TESTNET)).resolves.toBe(FUNDED_TX);

    expect(fetchSpy).toHaveBeenCalledWith(
      `https://friendbot.stellar.org/?addr=${PUBLIC_KEY}`,
    );
    expect(getNetwork).not.toHaveBeenCalled();
    expect(pollTransaction).toHaveBeenCalledWith(TX_HASH, { attempts: 10 });
  });

  it("doesn't send RPC headers to Friendbot", async () => {
    await fund(TESTNET, { "X-Api-Key": "secret" });

    expect(fetchSpy.mock.calls[0]).toHaveLength(1);
  });

  it("gets the Friendbot URL from RPC for custom networks", async () => {
    await fund(CUSTOM);

    expect(getNetwork).toHaveBeenCalled();
    expect(fetchSpy).toHaveBeenCalledWith(
      `http://localhost:8000/friendbot?addr=${PUBLIC_KEY}`,
    );
  });

  it("requires RPC", async () => {
    const error = await getError({ ...TESTNET, rpcUrl: "" });

    expect(error).toBeInstanceOf(FriendbotError);
    expect(error.code).toBe("no rpc");
    expect(error.message).toBe(
      "An RPC URL is required to fund an account. Add one in the network settings (top right corner dropdown).",
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns no friendbot url when RPC doesn't return one", async () => {
    getNetwork.mockResolvedValue({});

    const error = await getError(CUSTOM);

    expect(error.code).toBe("no friendbot url");
    expect(error.message).toBe(
      "Friendbot isn’t available on this network. The RPC server didn’t return a Friendbot URL.",
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns unreachable when RPC can't give the Friendbot URL", async () => {
    getNetwork.mockRejectedValue(new TypeError("Failed to fetch"));

    const error = await getError(CUSTOM);

    expect(error.code).toBe("unreachable");
    expect(error.message).toBe(
      "Unable to reach the RPC server at http://localhost:8000/rpc",
    );
  });

  it("returns unreachable when the Friendbot request fails", async () => {
    fetchSpy.mockRejectedValue(new TypeError("Failed to fetch"));

    const error = await getError(TESTNET);

    expect(error.code).toBe("unreachable");
    expect(error.message).toBe(
      "Unable to reach Friendbot server at https://friendbot.stellar.org/",
    );
    expect(pollTransaction).not.toHaveBeenCalled();
  });

  it.each([
    "account already funded to starting balance",
    "op_already_exists (createAccountAlreadyExist)",
  ])("returns already funded for %s", async (detail) => {
    fetchSpy.mockResolvedValue(jsonResponse(400, { status: 400, detail }));

    const error = await getError(TESTNET);

    expect(error.code).toBe("already funded");
    expect(error.message).toBe(
      "This account is already funded. Therefore, we are unable to fund GBPI...NL5F on the test network.",
    );
  });

  it("returns failed with the detail for other Friendbot errors", async () => {
    fetchSpy.mockResolvedValue(
      jsonResponse(500, { status: 500, detail: "internal error" }),
    );

    const error = await getError(TESTNET);

    expect(error.code).toBe("failed");
    expect(error.message).toBe(
      "Unable to fund GBPI...NL5F on the test network. Details: internal error",
    );
  });

  it("falls back to the HTTP status when the body isn't JSON", async () => {
    fetchSpy.mockResolvedValue(
      new Response("<html>Bad Gateway</html>", { status: 502 }),
    );

    const error = await getError(TESTNET);

    expect(error.code).toBe("failed");
    expect(error.message).toBe(
      "Unable to fund GBPI...NL5F on the test network. Details: HTTP 502",
    );
  });

  it("returns failed when Friendbot doesn't return a hash", async () => {
    fetchSpy.mockResolvedValue(jsonResponse(200, {}));

    const error = await getError(TESTNET);

    expect(error.code).toBe("failed");
    expect(error.message).toBe(
      "Unable to fund GBPI...NL5F on the test network. Details: Friendbot didn’t return a transaction hash",
    );
    expect(pollTransaction).not.toHaveBeenCalled();
  });

  it("returns not confirmed when RPC never finds the transaction", async () => {
    pollTransaction.mockResolvedValue({
      status: StellarRpc.Api.GetTransactionStatus.NOT_FOUND,
    });

    const error = await getError(TESTNET);

    expect(error.code).toBe("not confirmed");
    expect(error.message).toBe(
      "Friendbot funded GBPI...NL5F, but the RPC server can’t find the funding transaction. Check that the RPC URL is for the selected network.",
    );
  });

  it("returns failed when the funding transaction failed", async () => {
    pollTransaction.mockResolvedValue({
      status: StellarRpc.Api.GetTransactionStatus.FAILED,
    });

    const error = await getError(TESTNET);

    expect(error.code).toBe("failed");
    expect(error.message).toBe(
      "Unable to fund GBPI...NL5F on the test network. Details: transaction status FAILED",
    );
  });

  it("returns unreachable when RPC can't be reached to confirm", async () => {
    pollTransaction.mockRejectedValue(new TypeError("Failed to fetch"));

    const error = await getError(TESTNET);

    expect(error.code).toBe("unreachable");
    expect(error.message).toBe(
      "Friendbot funded GBPI...NL5F, but the RPC server at https://soroban-testnet.stellar.org couldn’t be reached to confirm it.",
    );
  });
});
