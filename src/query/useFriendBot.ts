import { useQuery } from "@tanstack/react-query";
import { rpc as StellarRpc } from "@stellar/stellar-sdk";

import { EmptyObj, Network, NetworkHeaders } from "@/types/types";
import {
  getFriendbotErrorMessage,
  isUnconfirmedFundingError,
} from "@/helpers/getFriendbotErrorMessage";

/**
 * Friendbot URLs for the preset test networks. Passing them to the SDK skips
 * the extra RPC `getNetwork` call. Custom networks get their Friendbot URL from
 * RPC `getNetwork`.
 */
const KNOWN_FRIENDBOT_URLS: Record<string, string> = {
  testnet: "https://friendbot.stellar.org/",
  futurenet: "https://friendbot-futurenet.stellar.org/",
};

/** Reason a Friendbot request failed */
export type FriendbotErrorCode =
  | "no rpc"
  | "no friendbot url"
  | "unreachable"
  | "already funded"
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
 * Gets the reason `rpc.Server.fundAddress()` failed.
 *
 * The SDK throws a plain `Error` in every case: a Friendbot 400 becomes
 * `Error(detail)`, and a request that couldn't be made is rethrown as is.
 *
 * @param error - The error thrown by `fundAddress()`
 * @returns The reason the funding failed
 */
const getFundAddressErrorCode = (error: unknown): FriendbotErrorCode => {
  const message = error instanceof Error ? error.message : "";

  if (
    message.includes("createAccountAlreadyExist") ||
    message.toLowerCase().includes("already funded")
  ) {
    return "already funded";
  }

  if (message.includes("No friendbot URL configured")) {
    return "no friendbot url";
  }

  // `fetch` throws a TypeError when the request couldn't be made (network
  // failure, CORS, bad URL), and the SDK turns a timeout into this message.
  // Either Friendbot or the RPC server (`getNetwork`, `getTransaction`) can be
  // the one that's unreachable.
  if (
    error instanceof TypeError ||
    /^timeout of \d+ms exceeded$/.test(message)
  ) {
    return "unreachable";
  }

  return "failed";
};

/**
 * Funds an account (G...) or contract (C...) address with Friendbot, using
 * the SDK's RPC `fundAddress()`. The SDK confirms the funding transaction with
 * RPC `getTransaction`. If that RPC hasn't seen the transaction yet, the
 * query still succeeds, with `null` data, since Friendbot did fund the address.
 *
 * @param params.network - Selected network
 * @param params.publicKey - Account or contract to fund
 * @param params.headers - Extra RPC request headers
 * @returns The funding transaction, or `null` when RPC hasn't seen it yet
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
}): Promise<StellarRpc.Api.GetSuccessfulTransactionResponse | null> => {
  if (!network.rpcUrl) {
    throw new FriendbotError(
      "no rpc",
      "Please use a network that supports RPC",
    );
  }

  const knownFriendbotUrl = network.id
    ? KNOWN_FRIENDBOT_URLS[network.id]
    : undefined;

  const rpcServer = new StellarRpc.Server(network.rpcUrl, {
    headers,
    allowHttp: new URL(network.rpcUrl).hostname === "localhost",
  });

  try {
    return await rpcServer.fundAddress(publicKey, knownFriendbotUrl);
  } catch (e) {
    // Friendbot funded the address; this RPC just hasn't caught up yet.
    // Report success rather than an error.
    if (isUnconfirmedFundingError(e)) {
      return null;
    }

    throw new FriendbotError(
      getFundAddressErrorCode(e),
      getFriendbotErrorMessage(e, publicKey),
    );
  }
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
