import { useQuery } from "@tanstack/react-query";

import { STELLAR_ASSET_LIST_URL } from "@/constants/settings";
import { parseStellarAssetList } from "@/helpers/parseStellarAssetList";
import { KnownAssetListRecord } from "@/types/types";

/**
 * Fetches the Mainnet known assets list SDF publishes at
 * `STELLAR_ASSET_LIST_URL`.
 *
 * The file changes rarely (it's served with a 1 hour cache), so the result is
 * kept fresh for an hour instead of refetching every time the tab opens.
 *
 * @param isEnabled - Fetch only when true (the list is Mainnet only).
 */
export const useStellarAssetList = ({ isEnabled }: { isEnabled: boolean }) => {
  const query = useQuery({
    queryKey: ["useStellarAssetList"],
    queryFn: async (): Promise<KnownAssetListRecord[]> => {
      try {
        const response = await fetch(STELLAR_ASSET_LIST_URL);

        if (!response.ok) {
          throw new Error(`Status ${response.status}`);
        }

        return parseStellarAssetList(await response.json());
      } catch (e: any) {
        throw `Something went wrong fetching the known assets list. ${e?.message || e}`;
      }
    },
    enabled: isEnabled,
    staleTime: 60 * 60 * 1000,
  });

  return query;
};
