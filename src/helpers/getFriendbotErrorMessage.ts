import { shortenStellarAddress } from "@/helpers/shortenStellarAddress";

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
