import { KnownAssetListRecord } from "@/types/types";

/**
 * Filters the Known assets rows by a search query.
 *
 * A row matches when its asset code, entity or contract ID contains the query.
 * The match ignores case and surrounding whitespace. An empty query returns the
 * list unchanged.
 *
 * @param assets - The Known assets rows.
 * @param query - The text the user typed in the search field.
 * @returns The matching rows, in their original order.
 */
export const filterKnownAssets = (
  assets: KnownAssetListRecord[],
  query: string,
): KnownAssetListRecord[] => {
  const q = query.trim().toLowerCase();

  if (!q) {
    return assets;
  }

  return assets.filter((a) =>
    [a.assetCode, a.entity, a.contract].some((v) =>
      v.toLowerCase().includes(q),
    ),
  );
};
