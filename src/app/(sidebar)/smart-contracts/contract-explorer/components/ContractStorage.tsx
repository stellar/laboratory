import { useEffect, useState } from "react";
import { Link, Loader, Text } from "@stellar/design-system";
import { useRouter } from "next/navigation";

import { useBuildFlowStore } from "@/store/createTransactionFlowStore";

import { ErrorText } from "@/components/ErrorText";
import { Box } from "@/components/layout/Box";
import { DataTable } from "@/components/DataTable";
import { ScValPrettyJson } from "@/components/StellarDataRenderer";
import { PoweredByStellarExpert } from "@/components/PoweredByStellarExpert";

import { useBackendContractStorage } from "@/query/external/useBackendContractStorage";
import { useSEContractStorage } from "@/query/external/useSEContractStorage";

import { formatEpochToDate } from "@/helpers/formatEpochToDate";
import { formatNumber } from "@/helpers/formatNumber";
import { capitalizeString } from "@/helpers/capitalizeString";
import { decodeScVal } from "@/helpers/decodeScVal";
import { getContractDataXDR } from "@/helpers/sorobanUtils";

import { useIsXdrInit } from "@/hooks/useIsXdrInit";
import { CONTRACT_STORAGE_MAX_ENTRIES } from "@/constants/settings";
import { Routes } from "@/constants/routes";

import { trackEvent, TrackingEvent } from "@/metrics/tracking";

import {
  ContractStorageProcessedItem,
  ContractStorageResponseItem,
  DataTablePageNav,
  NetworkType,
  SortDirection,
} from "@/types/types";

// Map DataTable column IDs to API sort_by param values
const SORT_BY_MAP: Record<string, string> = {
  durability: "durability",
  ttl: "ttl",
  updated: "updated_at",
};

export const ContractStorage = ({
  isActive,
  contractId,
  networkId,
  totalEntriesCount,
  isSourceStellarExpert,
}: {
  isActive: boolean;
  contractId: string;
  networkId: NetworkType;
  totalEntriesCount: number | undefined;
  isSourceStellarExpert: boolean;
}) => {
  const isXdrInit = useIsXdrInit();
  const { resetAll, setBuildSorobanOperation } = useBuildFlowStore();
  const router = useRouter();

  const [currentHref, setCurrentHref] = useState<string | undefined>();
  const [currentPage, setCurrentPage] = useState(1);
  const [sortBy, setSortBy] = useState<string>("updated_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Backend data source (used when backend is healthy)
  const backendResult = useBackendContractStorage({
    isActive: isActive && !isSourceStellarExpert,
    networkId,
    contractId,
    paginationHref: currentHref,
    sortBy,
    order: sortOrder,
  });

  // `isSourceStellarExpert` only reflects the backend health check, which
  // doesn't touch the storage query path. Also fall back to Stellar Expert when
  // the backend storage request itself fails. That needs SE’s entry count
  // (from SE contract info), so without it we show the backend error instead.
  const isBackendStorageFailed =
    !isSourceStellarExpert &&
    backendResult.isError &&
    totalEntriesCount !== undefined;
  const isUsingStellarExpert = isSourceStellarExpert || isBackendStorageFailed;
  const dataSource = isUsingStellarExpert ? "stellar_expert" : "backend";

  // Stellar Expert data source (fallback)
  const seResult = useSEContractStorage({
    isActive: isActive && isUsingStellarExpert,
    networkId,
    contractId,
    totalEntriesCount,
  });

  useEffect(() => {
    // Reset when contractId or networkId changes
    setCurrentHref(undefined);
    setCurrentPage(1);
    setSortBy("updated_at");
    setSortOrder("desc");
  }, [contractId, networkId]);

  const activeResult = isUsingStellarExpert ? seResult : backendResult;

  useEffect(() => {
    if (isActive && activeResult.isSuccess && activeResult.data) {
      trackEvent(TrackingEvent.SMART_CONTRACTS_EXPLORER_STORAGE_LOADED, {
        source: dataSource,
        ...(isBackendStorageFailed ? { fallback: "backend_error" } : {}),
      });
    }
    // Fire once per load: only when isSuccess changes. Adding `data` would
    // re-fire on every sort/page change (those have their own events).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, activeResult.isSuccess]);

  useEffect(() => {
    if (isActive && backendResult.isError) {
      trackEvent(TrackingEvent.SMART_CONTRACTS_EXPLORER_STORAGE_ERROR, {
        source: "backend",
        error: backendResult.error?.message,
      });
    }
  }, [isActive, backendResult.isError]);

  const { error: storageError, isLoading: isStorageLoading } = activeResult;

  // Normalize data from both sources
  const storageData = (() => {
    if (isUsingStellarExpert) {
      const data = seResult.data;

      return data;
    }
    return backendResult.data?.results;
  })();

  // Pagination cursors (only available from backend)
  const nextCursor = !isUsingStellarExpert
    ? backendResult.data?._links?.next?.href
    : undefined;
  const prevCursor = !isUsingStellarExpert
    ? backendResult.data?._links?.prev?.href
    : undefined;

  // Loading, error, and no data states
  if (isStorageLoading) {
    return (
      <Box gap="sm" direction="row" justify="center">
        <Loader />
      </Box>
    );
  }

  if (storageError) {
    return <ErrorText errorMessage={storageError.toString()} size="sm" />;
  }

  if (!storageData || storageData.length === 0) {
    return (
      <Text as="div" size="sm">
        No contract storage
      </Text>
    );
  }

  const parsedKeyValueData = () => {
    return storageData.map((i) => ({
      ...i,
      keyJson: i.key ? decodeScVal(i.key) : undefined,
      valueJson: i.value ? decodeScVal(i.value) : undefined,
    }));
  };

  const parsedData = parsedKeyValueData();

  const getKeyValueFilters = () => {
    return parsedData.reduce(
      (
        res: {
          key: string[];
          value: string[];
        },
        cur,
      ) => {
        // Key
        if (cur.keyJson && Array.isArray(cur.keyJson)) {
          const keyFilter = cur.keyJson[0];

          if (!res.key.includes(keyFilter)) {
            res.key = [...res.key, keyFilter];
          }
        }

        // Value
        if (cur.valueJson && typeof cur.valueJson === "object") {
          // Excluding keys that start with _ because on the UI structure is
          // different. For example, for Instance type.
          const valueFilters = Object.keys(cur.valueJson).filter(
            (f) => !f.startsWith("_"),
          );

          valueFilters.forEach((v) => {
            if (!res.value.includes(v)) {
              res.value = [...res.value, v];
            }
          });
        }

        return res;
      },
      { key: [], value: [] },
    );
  };

  const keyValueFilters = getKeyValueFilters();

  /**
   * Tracks a sort change. Backend sorts on the server, so it also updates the
   * query. Stellar Expert data is sorted inside DataTable.
   * @param headerId - Sorted column ID (`durability`, `ttl`, or `updated`)
   * @param dir - New sort direction; `default` means the sort was cleared
   */
  const handleSortChange = (headerId: string, dir: SortDirection) => {
    trackEvent(TrackingEvent.SMART_CONTRACTS_EXPLORER_STORAGE_SORT, {
      source: dataSource,
      column: headerId,
      direction: dir,
    });

    if (isUsingStellarExpert) {
      return;
    }

    if (dir === "default") {
      setSortBy("updated_at");
      setSortOrder("desc");
    } else {
      setSortBy(SORT_BY_MAP[headerId]);
      setSortOrder(dir);
    }
    // Reset pagination on sort change
    setCurrentHref(undefined);
    setCurrentPage(1);
  };

  /**
   * Tracks a move to another page of storage entries.
   * @param page - The page moved to (1-based)
   * @param nav - The control used
   */
  const trackPageChange = (page: number, nav: DataTablePageNav) => {
    trackEvent(TrackingEvent.SMART_CONTRACTS_EXPLORER_STORAGE_PAGE, {
      source: dataSource,
      page,
      nav,
    });
  };

  const handleRestore = (key: string, durability: string) => {
    // Reset the flow store to a clean state
    resetAll();

    const contractDataXdr = getContractDataXDR({
      contractAddress: contractId,
      dataKey: key,
      durability: durability,
    })?.toXdr("base64");

    trackEvent(TrackingEvent.SMART_CONTRACTS_EXPLORER_STORAGE_RESTORE, {
      contractId,
    });

    if (contractDataXdr) {
      setBuildSorobanOperation({
        operation_type: "restore_footprint",
        params: {
          contractDataLedgerKey: contractDataXdr,
        },
        source_account: "",
      });
    }

    router.push(Routes.BUILD_TRANSACTION);
  };

  return (
    <Box gap="lg">
      <Box gap="sm">
        <DataTable
          key={`contract-storage-${isUsingStellarExpert ? "se" : "be"}`}
          tableId="contract-storage"
          tableData={parsedData}
          hideFirstLastPageNav={!isUsingStellarExpert}
          hidePageCount={!isUsingStellarExpert}
          tableHeaders={[
            {
              id: "key",
              value: "Key",
              isSortable: false,
              // @TODO add backend filtering for SE source as well when it's ready
              filter: isUsingStellarExpert ? keyValueFilters.key : undefined,
            },
            {
              id: "value",
              value: "Value",
              isSortable: false,
              // @TODO add backend filtering for SE source as well when it's ready
              filter: isUsingStellarExpert ? keyValueFilters.value : undefined,
            },
            { id: "durability", value: "Durability", isSortable: true },
            { id: "ttl", value: "TTL", isSortable: true },
            { id: "updated", value: "Updated", isSortable: true },
          ]}
          formatDataRow={(
            vh: ContractStorageProcessedItem<ContractStorageResponseItem>,
          ) => [
            {
              value: (
                <div className="CodeBox">
                  <ScValPrettyJson
                    xdrString={vh.key}
                    isReady={isXdrInit}
                    addressLinkSource="contract explorer: storage"
                  />
                </div>
              ),
            },
            {
              value: (
                <div className="CodeBox">
                  <ScValPrettyJson
                    xdrString={vh.value}
                    isReady={isXdrInit}
                    addressLinkSource="contract explorer: storage"
                  />
                </div>
              ),
            },
            { value: capitalizeString(vh.durability) },
            {
              value: (
                <div className="TtlBox">
                  <span
                    className="TtlBox__value"
                    {...(vh.expired ? { "data-style": "expired" } : {})}
                  >
                    {formatNumber(vh.ttl)}
                  </span>
                  {vh.expired && vh.durability !== "temporary" ? (
                    <span>
                      <Link
                        onClick={() => handleRestore(vh.key, vh.durability)}
                      >
                        Restore
                      </Link>
                    </span>
                  ) : null}
                </div>
              ),
            },
            {
              value: formatEpochToDate(vh.updated, "short") || "-",
              isWrap: true,
            },
          ]}
          cssGridTemplateColumns="minmax(210px, 2fr) minmax(210px, 2fr) minmax(100px, 0.8fr) minmax(110px, 0.8fr) minmax(114px, 0.7fr)"
          csvFileName={contractId}
          onSortChange={handleSortChange}
          {...(isUsingStellarExpert
            ? { onPageChange: trackPageChange }
            : {
                pageNavConfig: {
                  prev: {
                    onClick: () => {
                      if (prevCursor) {
                        const page = Math.max(currentPage - 1, 1);

                        setCurrentHref(prevCursor);
                        setCurrentPage(page);
                        trackPageChange(page, "prev");
                      }
                    },
                    disabled:
                      !prevCursor || currentPage === 1 || isStorageLoading,
                  },
                  next: {
                    onClick: () => {
                      if (nextCursor) {
                        const page = currentPage + 1;

                        setCurrentHref(nextCursor);
                        setCurrentPage(page);
                        trackPageChange(page, "next");
                      }
                    },
                    disabled: !nextCursor || isStorageLoading,
                  },
                },
              })}
        />

        {/* Max entries message (SE only) */}
        {isUsingStellarExpert &&
        totalEntriesCount &&
        totalEntriesCount > parsedData.length ? (
          <Box
            gap="md"
            addlClassName="FieldNote FieldNote--note FieldNote--md"
            direction="row"
            justify="end"
          >
            {`Showing the last ${CONTRACT_STORAGE_MAX_ENTRIES} entries`}
          </Box>
        ) : null}
      </Box>

      {isUsingStellarExpert ? <PoweredByStellarExpert /> : null}
    </Box>
  );
};
