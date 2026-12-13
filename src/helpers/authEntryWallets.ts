import { WALLET_CONNECT_ID } from "@/components/WalletKit/walletConnect";

/**
 * Wallets that can sign a Soroban auth entry through the Stellar Wallets
 * Kit's `signAuthEntry`.
 *
 * The other wallets Lab registers reject the call: Albedo, xBull, Fordefi,
 * LOBSTR and Rabet don't implement it, and neither does the Ledger module —
 * signing an auth entry with a device needs `signSorobanAuthorization` from
 * `@ledgerhq/hw-app-str`, which the kit doesn't use.
 *
 * WalletConnect depends on the wallet behind the session.
 */
export const AUTH_ENTRY_SIGNING_WALLET_IDS = [
  "freighter",
  "cactuslink",
  "hana",
  "hot-wallet",
  WALLET_CONNECT_ID,
];

/**
 * Returns true when the connected wallet can sign an auth entry.
 *
 * @param walletId - The product id of the connected wallet
 */
export const canSignAuthEntry = (walletId?: string | null): boolean =>
  Boolean(walletId && AUTH_ENTRY_SIGNING_WALLET_IDS.includes(walletId));
