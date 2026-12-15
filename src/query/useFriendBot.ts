import { useQuery } from "@tanstack/react-query";
import { rpc as StellarRpc } from "@stellar/stellar-sdk";

import { EmptyObj, Network, NetworkHeaders } from "@/types/types";
import { shortenStellarAddress } from "@/helpers/shortenStellarAddress";

/**
 * Friendbot URLs for the preset test networks, so they don't need an RPC
 * `getNetwork` call. Custom networks get their Friendbot URL from RPC
 * `getNetwork`.
 */
const KNOWN_FRIENDBOT_URLS: Record<string, string> = {
  testnet: "https://friendbot.stellar.org/",
  futurenet: "https://friendbot-futurenet.stellar.org/",
};

/**
 * How many times to check RPC for the funding transaction, one second apart.
 * Friendbot only responds once its transaction is final, so RPC normally has it
 * on the first check; the retries cover an RPC that's a few ledgers behind.
 */
const FUNDING_POLL_ATTEMPTS = 10;

/** Reason a Friendbot request failed */
export type FriendbotErrorCode =
  | "no rpc"
  | "no friendbot url"
  | "unreachable"
  | "already funded"
  | "not confirmed"
  | "failed";

/**
 * Error thrown by `useFriendBot`. `code` gives the reason, so callers don’t
 * have to match on `message`, which is user-facing text.
 */
export class FriendbotError extends Error {
  code: FriendbotErrorCode;

  constructor(code: FriendbotErrorCode, message: string) {
    super(message);
    this.name = "FriendbotError";
    this.code = code;
  }
}

/**
 * Checks if a Friendbot error detail says the account already exists.
 * Friendbot reports this as "account already funded to starting balance";
 * older versions return a `createAccountAlreadyExist` result code.
 *
 * @param detail - `detail` from the Friendbot error response
 * @returns True if the account is already funded
 */
const isAlreadyFundedDetail = (detail: string) =>
  detail.includes("createAccountAlreadyExist") ||
  detail.includes("already funded");

/**
 * Gets the Friendbot URL for a network: the known URL for Testnet and
 * Futurenet, or the one RPC `getNetwork` returns.
 *
 * @param network - Selected network
 * @param rpcServer - RPC server of the selected network
 * @returns Friendbot URL
 * @throws {FriendbotError} When RPC can't be reached or has no Friendbot URL
 */
const getFriendbotUrl = async (
  network: Network | EmptyObj,
  rpcServer: StellarRpc.Server,
): Promise<string> => {
  const knownUrl = network.id ? KNOWN_FRIENDBOT_URLS[network.id] : undefined;

  if (knownUrl) {
    return knownUrl;
  }

  let friendbotUrl: string | undefined;

  try {
    ({ friendbotUrl } = await rpcServer.getNetwork());
  } catch {
    throw new FriendbotError(
      "unreachable",
      `Unable to reach the RPC server at ${network.rpcUrl}`,
    );
  }

  if (!friendbotUrl) {
    throw new FriendbotError(
      "no friendbot url",
      "Friendbot isn’t available on this network. The RPC server didn’t return a Friendbot URL.",
    );
  }

  return friendbotUrl;
};

/**
 * Asks Friendbot to fund an address.
 *
 * No headers are sent: the network headers are for RPC (often an API key) and
 * must not go to Friendbot.
 *
 * @param friendbotUrl - Friendbot URL
 * @param publicKey - Account or contract to fund
 * @returns Hash of the funding transaction
 * @throws {FriendbotError} With a `code` that gives the reason
 */
const requestFunding = async (
  friendbotUrl: string,
  publicKey: string,
): Promise<string> => {
  const shortAddress = shortenStellarAddress(publicKey);
  const unreachableError = new FriendbotError(
    "unreachable",
    `Unable to reach Friendbot server at ${friendbotUrl}`,
  );

  let response: Response;

  try {
    response = await fetch(
      `${friendbotUrl}?addr=${encodeURIComponent(publicKey)}`,
    );
  } catch {
    // `fetch` only throws when the request couldn't be made (network failure,
    // CORS, bad URL)
    throw unreachableError;
  }

  // Friendbot returns JSON (`{ hash, ... }` or `{ status, detail }`), but a
  // proxy or gateway can return HTML or nothing
  const body: { hash?: string; status?: number; detail?: string } | undefined =
    await response.json().catch(() => undefined);

  if (response.ok) {
    if (!body?.hash) {
      throw new FriendbotError(
        "failed",
        `Unable to fund ${shortAddress} on the test network. Details: Friendbot didn’t return a transaction hash`,
      );
    }

    return body.hash;
  }

  if (body?.status === 0) {
    throw unreachableError;
  }

  const detail = body?.detail || `HTTP ${response.status}`;

  if (isAlreadyFundedDetail(detail)) {
    throw new FriendbotError(
      "already funded",
      `This account is already funded. Therefore, we are unable to fund ${shortAddress} on the test network.`,
    );
  }

  throw new FriendbotError(
    "failed",
    `Unable to fund ${shortAddress} on the test network. Details: ${detail}`,
  );
};

/**
 * Funds an account (G...) or contract (C...) address with Friendbot, then
 * waits for the selected network's RPC to see the funding transaction.
 *
 * Friendbot only returns a hash once its funding transaction succeeded. If RPC
 * still can't find it after polling, RPC isn't on Friendbot's network (or has
 * stopped ingesting), so it's reported as `"not confirmed"` rather than as a
 * success.
 *
 * @param params.network - Selected network
 * @param params.publicKey - Account or contract to fund
 * @param params.headers - RPC request headers (not sent to Friendbot)
 * @returns The funding transaction
 * @throws {FriendbotError} With a `code` that gives the reason
 */
export const fetchFriendbot = async ({
  network,
  publicKey,
  headers,
}: {
  network: Network | EmptyObj;
  publicKey: string;
  headers: NetworkHeaders;
}): Promise<StellarRpc.Api.GetSuccessfulTransactionResponse> => {
  if (!network.rpcUrl) {
    throw new FriendbotError(
      "no rpc",
      "An RPC URL is required to fund an account. Add one in the network settings (top right corner dropdown).",
    );
  }

  const rpcServer = new StellarRpc.Server(network.rpcUrl, {
    headers,
    allowHttp: new URL(network.rpcUrl).hostname === "localhost",
  });

  const friendbotUrl = await getFriendbotUrl(network, rpcServer);
  const hash = await requestFunding(friendbotUrl, publicKey);
  const shortAddress = shortenStellarAddress(publicKey);

  let tx: StellarRpc.Api.GetTransactionResponse;

  try {
    tx = await rpcServer.pollTransaction(hash, {
      attempts: FUNDING_POLL_ATTEMPTS,
    });
  } catch {
    throw new FriendbotError(
      "unreachable",
      `Friendbot funded ${shortAddress}, but the RPC server at ${network.rpcUrl} couldn’t be reached to confirm it.`,
    );
  }

  if (tx.status === StellarRpc.Api.GetTransactionStatus.SUCCESS) {
    return tx;
  }

  if (tx.status === StellarRpc.Api.GetTransactionStatus.NOT_FOUND) {
    throw new FriendbotError(
      "not confirmed",
      `Friendbot funded ${shortAddress}, but the RPC server can’t find the funding transaction. Check that the RPC URL is for the selected network.`,
    );
  }

  throw new FriendbotError(
    "failed",
    `Unable to fund ${shortAddress} on the test network. Details: transaction status ${tx.status}`,
  );
};

/**
 * Funds an address with Friendbot. See `fetchFriendbot`.
 *
 * The query is disabled; call `refetch()` to fund.
 */
export const useFriendBot = ({
  network,
  publicKey,
  key,
  headers,
}: {
  network: Network | EmptyObj;
  publicKey: string;
  key: { type: string };
  headers: NetworkHeaders;
}) => {
  const query = useQuery({
    queryKey: ["friendBot", publicKey, key, network, headers],
    queryFn: () => fetchFriendbot({ network, publicKey, headers }),
    enabled: false,
  });

  return query;
};
