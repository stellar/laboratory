import { StrKey } from "@stellar/stellar-sdk";

import { KnownAssetListRecord } from "@/types/types";

/**
 * Converts the SDF asset list JSON (https://assets.stellar.org/assetlist.json)
 * into rows for the Known assets table.
 *
 * Maps each asset's `code` → `assetCode`, `org` → `entity` and keeps
 * `contract`. Entries without a code or a valid contract ID are skipped, so a
 * bad entry in the remote file doesn't break the whole table.
 *
 * @param json - The parsed response body of the asset list.
 * @returns The table rows, in the order the list gives them.
 * @throws If the response has no `assets` array.
 */
export const parseStellarAssetList = (
  json: unknown,
): KnownAssetListRecord[] => {
  const assets = (json as { assets?: unknown } | null)?.assets;

  if (!Array.isArray(assets)) {
    throw new Error("The asset list response has no assets.");
  }

  return assets.reduce<KnownAssetListRecord[]>((res, asset) => {
    const { code, org, contract } = (asset ?? {}) as Record<string, unknown>;

    if (
      typeof code !== "string" ||
      !code ||
      typeof contract !== "string" ||
      !StrKey.isValidContract(contract)
    ) {
      return res;
    }

    res.push({
      assetCode: code,
      entity: typeof org === "string" ? org : "",
      contract,
    });

    return res;
  }, []);
};
