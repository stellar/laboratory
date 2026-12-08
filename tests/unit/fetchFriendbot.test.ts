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

/** Calls `fetchFriendbot` and returns what it throws */
const getError = async (network: Network) => {
  try {
    await fetchFriendbot({ network, publicKey: PUBLIC_KEY, headers: {} });
  } catch (e) {
    return e as FriendbotError;
  }

  throw new Error("Expected fetchFriendbot to throw");
};

const mockFetch = (impl: () => Promise<Response>) => {
  global.fetch = jest.fn(impl) as jest.Mock;
};

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

describe("fetchFriendbot", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("returns the response on success", async () => {
    mockFetch(async () => new Response("{}", { status: 200 }));

    const response = await fetchFriendbot({
      network: TESTNET,
      publicKey: PUBLIC_KEY,
      headers: {},
    });

    expect(response.ok).toBe(true);
    expect(global.fetch).toHaveBeenCalledWith(
      `https://friendbot.stellar.org/?addr=${PUBLIC_KEY}`,
      { headers: {} },
    );
  });

  it("uses Horizon for custom networks", async () => {
    mockFetch(async () => new Response("{}", { status: 200 }));

    await fetchFriendbot({
      network: CUSTOM,
      publicKey: PUBLIC_KEY,
      headers: {},
    });

    expect(global.fetch).toHaveBeenCalledWith(
      `http://localhost:8000/friendbot?addr=${PUBLIC_KEY}`,
      { headers: {} },
    );
  });

  it("requires Horizon only for custom networks", async () => {
    mockFetch(async () => new Response("{}", { status: 200 }));

    await expect(
      fetchFriendbot({
        network: { ...TESTNET, horizonUrl: "" },
        publicKey: PUBLIC_KEY,
        headers: {},
      }),
    ).resolves.toBeDefined();

    const error = await getError({ ...CUSTOM, horizonUrl: "" });

    expect(error.code).toBe("no horizon");
    expect(error.message).toBe("Please use a network that supports Horizon");
  });

  it("returns unreachable when the request fails", async () => {
    mockFetch(async () => {
      throw new TypeError("Failed to fetch");
    });

    const error = await getError(TESTNET);

    expect(error).toBeInstanceOf(FriendbotError);
    expect(error.code).toBe("unreachable");
    expect(error.message).toBe(
      "Unable to reach Friendbot server at https://friendbot.stellar.org/",
    );
  });

  it("returns already funded for the current Friendbot detail", async () => {
    mockFetch(async () =>
      jsonResponse(400, {
        status: 400,
        detail: "account already funded to starting balance",
      }),
    );

    const error = await getError(TESTNET);

    expect(error.code).toBe("already funded");
    // Keeps the message the fund page shows today
    expect(error.message).toBe(
      "Unable to fund GBPI...NL5F on the test network. Details: account already funded to starting balance",
    );
  });

  it("returns already funded for createAccountAlreadyExist", async () => {
    mockFetch(async () =>
      jsonResponse(400, {
        status: 400,
        detail: "op_already_exists (createAccountAlreadyExist)",
      }),
    );

    const error = await getError(TESTNET);

    expect(error.code).toBe("already funded");
    expect(error.message).toBe(
      "This account is already funded. Therefore, we are unable to fund GBPI...NL5F on the test network.",
    );
  });

  it("returns failed with the detail for other errors", async () => {
    mockFetch(async () =>
      jsonResponse(500, { status: 500, detail: "internal error" }),
    );

    const error = await getError(TESTNET);

    expect(error.code).toBe("failed");
    expect(error.message).toBe(
      "Unable to fund GBPI...NL5F on the test network. Details: internal error",
    );
  });

  it("falls back to the HTTP status when the body isn't JSON", async () => {
    mockFetch(
      async () => new Response("<html>Bad Gateway</html>", { status: 502 }),
    );

    const error = await getError(TESTNET);

    expect(error.code).toBe("failed");
    expect(error.message).toBe(
      "Unable to fund GBPI...NL5F on the test network. Details: HTTP 502",
    );
  });
});
