import {
  getRpcUrlError,
  isLocalRpcUrl,
  isValidRpcUrl,
} from "@/helpers/rpcUrl";

describe("isValidRpcUrl", () => {
  it("accepts https urls", () => {
    expect(isValidRpcUrl("https://soroban-testnet.stellar.org")).toBe(true);
  });

  it("accepts http urls", () => {
    expect(isValidRpcUrl("http://localhost:8000/rpc")).toBe(true);
  });

  it("rejects an empty url", () => {
    expect(isValidRpcUrl("")).toBe(false);
  });

  it("rejects a url that is only whitespace", () => {
    expect(isValidRpcUrl("   ")).toBe(false);
  });

  it("rejects a url without a scheme", () => {
    expect(isValidRpcUrl("soroban-testnet.stellar.org")).toBe(false);
  });

  it("rejects a url with an unsupported scheme", () => {
    expect(isValidRpcUrl("ws://soroban-testnet.stellar.org")).toBe(false);
  });
});

describe("isLocalRpcUrl", () => {
  it("recognises localhost", () => {
    expect(isLocalRpcUrl("http://localhost:8000/rpc")).toBe(true);
  });

  it("recognises 127.0.0.1", () => {
    expect(isLocalRpcUrl("http://127.0.0.1:8000/rpc")).toBe(true);
  });

  it("does not treat a public host as local", () => {
    expect(isLocalRpcUrl("https://soroban-testnet.stellar.org")).toBe(false);
  });

  it("does not throw on an invalid url", () => {
    expect(isLocalRpcUrl("")).toBe(false);
  });
});

describe("getRpcUrlError", () => {
  it("returns undefined for a valid url", () => {
    expect(
      getRpcUrlError("https://soroban-testnet.stellar.org", "Testnet"),
    ).toBeUndefined();
  });

  it("explains that the url is missing and names the network", () => {
    const error = getRpcUrlError("", "Mainnet");
    expect(error).toContain("No RPC URL is configured for Mainnet");
    expect(error).toContain("network selector");
  });

  it("explains that the url is malformed", () => {
    const error = getRpcUrlError("not a url", "Mainnet");
    expect(error).toContain("not a valid RPC URL for Mainnet");
    expect(error).toContain("not a url");
  });

  it("works without a network label", () => {
    const error = getRpcUrlError("");
    expect(error).toContain("No RPC URL is configured");
  });

  it("explains that Mainnet has no public RPC endpoint", () => {
    const error = getRpcUrlError("", "Mainnet", "mainnet");
    expect(error).toContain(
      "Stellar does not publish a public Mainnet RPC endpoint",
    );
  });

  it("does not mention Mainnet for another network", () => {
    const error = getRpcUrlError("", "Custom", "custom");
    expect(error).not.toContain("Mainnet");
  });
});
