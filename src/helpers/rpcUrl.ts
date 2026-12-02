/**
 * Helpers for the RPC endpoint of the active network.
 *
 * Testnet and Futurenet have a public RPC endpoint, but Mainnet does not: the URL
 * starts out empty and the user has to point the Lab at an RPC node they trust.
 * Requests built against an empty URL used to fail deep inside the SDK with a raw
 * "Failed to construct 'URL'" TypeError, which says nothing about what the user
 * is supposed to do next.
 */

/** Hostnames that are allowed to be reached over plain http. */
export const LOCAL_HOSTNAMES = ["localhost", "127.0.0.1", "[::1]"];

/**
 * Whether the RPC URL is a URL the Lab can send requests to.
 *
 * Only http and https are accepted: the SDK expects a URL it can talk to, and a
 * typo like "soroban-testnet.stellar.org" (without a scheme) is rejected here
 * instead of failing later with a confusing network error.
 */
export const isValidRpcUrl = (url: string): boolean => {
  if (!url || !url.trim()) {
    return false;
  }

  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
};

/**
 * Whether the RPC URL points at a node running on the local machine.
 *
 * Plain http is only trustworthy for a local node, so this is what decides
 * whether the SDK is allowed to talk to the endpoint without TLS.
 */
export const isLocalRpcUrl = (url: string): boolean => {
  try {
    const { hostname } = new URL(url);
    return LOCAL_HOSTNAMES.includes(hostname.replace(/\.+$/, ""));
  } catch {
    return false;
  }
};

/**
 * The message to show when the RPC endpoint of the active network cannot be
 * used, or undefined when the URL is fine.
 *
 * The message names the network and says what to do about it, because the
 * alternative is a stack trace the user cannot act on.
 */
export const getRpcUrlError = (
  rpcUrl: string,
  networkLabel?: string,
  networkId?: string,
): string | undefined => {
  const network = networkLabel ? ` for ${networkLabel}` : "";
  const where =
    "open the network selector in the header and enter the URL of an RPC node you trust";

  if (!rpcUrl || !rpcUrl.trim()) {
    // Mainnet has no public RPC endpoint, so the user has to provide one. Saying
    // so explains why there is no default to copy.
    const reason =
      networkId === "mainnet"
        ? "Stellar does not publish a public Mainnet RPC endpoint, so "
        : "";

    return `No RPC URL is configured${network}. ${reason}${where} to build transactions.`;
  }

  if (!isValidRpcUrl(rpcUrl)) {
    return `"${rpcUrl}" is not a valid RPC URL${network}. ${where} to build transactions.`;
  }

  return undefined;
};
