import { useQuery } from "@tanstack/react-query";
import { EmptyObj, Network, NetworkHeaders } from "@/types/types";

import { shortenStellarAddress } from "@/helpers/shortenStellarAddress";

/** Reason a Friendbot request failed */
export type FriendbotErrorCode =
  | "no horizon"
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
 * Gets the Friendbot URL for a network. Custom networks reach Friendbot
 * through Horizon; Testnet and Futurenet use the known Friendbot URLs.
 *
 * @param network - Selected network
 * @returns Friendbot base URL
 */
const getFriendbotUrl = (network: Network | EmptyObj) => {
  if (network.id === "custom") {
    return `${network.horizonUrl}/friendbot`;
  }

  return network.id === "futurenet"
    ? "https://friendbot-futurenet.stellar.org/"
    : "https://friendbot.stellar.org/";
};

/**
 * Asks Friendbot to fund an account.
 *
 * @param params.network - Selected network
 * @param params.publicKey - Account or contract to fund
 * @param params.headers - Extra request headers
 * @returns Friendbot response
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
}): Promise<Response> => {
  if (network.id === "custom" && !network.horizonUrl) {
    throw new FriendbotError(
      "no horizon",
      "Please use a network that supports Horizon",
    );
  }

  const url = getFriendbotUrl(network);
  const unreachableError = new FriendbotError(
    "unreachable",
    `Unable to reach Friendbot server at ${url}`,
  );

  let response: Response;

  try {
    response = await fetch(`${url}?addr=${publicKey}`, { headers });
  } catch {
    // `fetch` only throws when the request couldn't be made (network failure,
    // CORS, bad URL)
    throw unreachableError;
  }

  if (response.ok) {
    return response;
  }

  // The error body is usually JSON (`{ status, detail }`), but a proxy or
  // gateway can return HTML or nothing
  const errorBody: { status?: number; detail?: string } | undefined =
    await response.json().catch(() => undefined);
  const detail = errorBody?.detail || `HTTP ${response.status}`;

  if (errorBody?.status === 0) {
    throw unreachableError;
  }

  if (detail.includes("createAccountAlreadyExist")) {
    throw new FriendbotError(
      "already funded",
      `This account is already funded. Therefore, we are unable to fund ${shortenStellarAddress(publicKey)} on the test network.`,
    );
  }

  throw new FriendbotError(
    isAlreadyFundedDetail(detail) ? "already funded" : "failed",
    `Unable to fund ${shortenStellarAddress(publicKey)} on the test network. Details: ${detail}`,
  );
};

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
