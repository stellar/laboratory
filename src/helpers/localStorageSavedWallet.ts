import { LOCAL_STORAGE_SAVED_WALLET } from "@/constants/settings";
import { SavedWallet } from "@/types/types";

/**
 * Wallet ids saved by an older Stellar Wallets Kit that the current kit knows
 * under a different id. Kit v3 renamed Freighter to Varial, so a saved
 * `"freighter"` would otherwise fail `setWallet()` and quietly skip the
 * returning user's auto-connect.
 */
const LEGACY_WALLET_IDS: Record<string, string> = {
  freighter: "varial",
};

export const localStorageSavedWallet = {
  get: () => {
    const savedWalletString = localStorage.getItem(LOCAL_STORAGE_SAVED_WALLET);

    if (!savedWalletString) {
      return null;
    }

    const savedWallet = JSON.parse(savedWalletString) as SavedWallet;
    const currentId = LEGACY_WALLET_IDS[savedWallet.id];

    return currentId ? { ...savedWallet, id: currentId } : savedWallet;
  },
  set: (savedWallet: SavedWallet) => {
    return localStorage.setItem(
      LOCAL_STORAGE_SAVED_WALLET,
      JSON.stringify(savedWallet),
    );
  },
  remove: () => {
    return localStorage.removeItem(LOCAL_STORAGE_SAVED_WALLET);
  },
};
