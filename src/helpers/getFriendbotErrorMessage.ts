import { shortenStellarAddress } from "@/helpers/shortenStellarAddress";

/**
 * Checks if `rpc.Server.fundAddress()` failed only because RPC hasn't seen the
 * funding transaction yet.
 *
 * Friendbot responds only once its funding transaction is final. The SDK then
 * checks it with a single RPC `getTransaction` call, with no retry. NOT_FOUND
 * means this RPC hasn't ingested that ledger yet (it lags behind the node
 * Friendbot used), not that the funding failed.
 *
 * @param error - The error thrown while funding.
 * @returns True if Friendbot funded the address and only the RPC check failed.
 */
export const isUnconfirmedFundingError = (error: unknown): boolean =>
  error instanceof Error &&
  error.message.includes("transaction status NOT_FOUND");

/**
 * Turns an error thrown by `rpc.Server.fundAddress()` into a user-facing
 * message.
 *
 * The SDK rethrows a Friendbot 400 as `Error(detail)`, so the Friendbot
 * `detail` string is the error message.
 *
 * @param error - The error thrown while funding.
 * @param address - The account (G...) or contract (C...) address being funded.
 * @returns The message to show to the user.
 */
export const getFriendbotErrorMessage = (
  error: unknown,
  address: string,
): string => {
  const message = error instanceof Error ? error.message : String(error ?? "");
  const shortAddress = shortenStellarAddress(address);

  if (
    message.includes("createAccountAlreadyExist") ||
    message.toLowerCase().includes("already funded")
  ) {
    return `This account is already funded. Therefore, we are unable to fund ${shortAddress} on the test network.`;
  }

  if (message.includes("No friendbot URL configured")) {
    return "Friendbot isn’t available on this network. The RPC server didn’t return a Friendbot URL.";
  }

  return `Unable to fund ${shortAddress} on the test network.${
    message ? ` Details: ${message}` : ""
  }`;
};
