"use client";

import { useState } from "react";
import { Icon, Input, Link, Loader, Text } from "@stellar/design-system";
import { useRouter } from "next/navigation";

import { Box } from "@/components/layout/Box";
import { DataTable } from "@/components/DataTable";
import { MessageField } from "@/components/MessageField";
import { SwitchNetworkButtons } from "@/components/SwitchNetworkButtons";

import { useStore } from "@/store/useStore";
import { useStellarAssetList } from "@/query/external/useStellarAssetList";

import { Routes } from "@/constants/routes";

import { delayedAction } from "@/helpers/delayedAction";
import { filterKnownAssets } from "@/helpers/filterKnownAssets";
import { shortenStellarAddress } from "@/helpers/shortenStellarAddress";

import { KnownAssetListRecord, SortDirection } from "@/types/types";

export const KnownAssetsList = () => {
  const { network, smartContracts } = useStore();
  const router = useRouter();
  const [sortState, setSortState] = useState<{
    id: string;
    direction: SortDirection;
  }>({ id: "", direction: "default" });
  const [searchQuery, setSearchQuery] = useState("");

  const isMainnet = network.id === "mainnet";

  const {
    data: knownAssets,
    error: knownAssetsError,
    isLoading: isKnownAssetsLoading,
  } = useStellarAssetList({ isEnabled: isMainnet });

  const filteredAssets = knownAssets
    ? filterKnownAssets(knownAssets, searchQuery)
    : [];

  const handleNavigateToContractExplorer = (contractId: string) => {
    smartContracts.updateExplorerContractId(contractId);

    delayedAction({
      action: () => {
        router.push(Routes.SMART_CONTRACTS_CONTRACT_EXPLORER);
      },
      delay: 0,
    });
  };

  const renderContent = () => {
    // In case the user is on Known assets tab on Mainnet and switches to another network
    if (!isMainnet) {
      return (
        <div>
          <Text size="sm" as="p">
            The known assets list is only available on Mainnet at the moment.
            Please switch to Mainnet to view available assets.
          </Text>

          <Box gap="md" direction="row">
            <SwitchNetworkButtons
              includedNetworks={["mainnet"]}
              buttonSize="md"
              page="contract list"
            />
          </Box>
        </div>
      );
    }

    if (isKnownAssetsLoading) {
      return (
        <Box gap="sm" align="center" justify="center">
          <Loader />
        </Box>
      );
    }

    if (knownAssetsError || !knownAssets) {
      return (
        <MessageField
          message={
            knownAssetsError?.toString() ||
            "Something went wrong fetching the known assets list."
          }
          isError={true}
        />
      );
    }

    const getEntityLabel = () => {
      if (sortState.id === "entity" && sortState.direction === "desc") {
        return "Entity (Z-A)";
      }
      return "Entity (A-Z)";
    };

    return (
      <Box gap="md">
        <Input
          id="known-assets-search"
          fieldSize="md"
          type="search"
          placeholder="Search by asset code, entity, or contract ID"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          leftElement={<Icon.SearchSm />}
          spellCheck="false"
          autoComplete="off"
        />

        <DataTable
          tableId="known-assets-list"
          tableData={filteredAssets}
          emptyMessage={
            searchQuery.trim()
              ? "No assets match your search"
              : "There are no known assets"
          }
          tableHeaders={[
            { id: "assetCode", value: "Asset code", isSortable: true },
            { id: "entity", value: getEntityLabel(), isSortable: true },
            { id: "contract", value: "Contract ID", isSortable: false },
          ]}
          formatDataRow={(r: KnownAssetListRecord) => [
            { value: r.assetCode },
            { value: r.entity },
            {
              value: (
                <Link
                  addlClassName="ContractLink--withIcon"
                  onClick={() => handleNavigateToContractExplorer(r.contract)}
                >
                  {shortenStellarAddress(r.contract)}
                </Link>
              ),
            },
          ]}
          cssGridTemplateColumns="1fr 1fr 1fr"
          hideFirstLastPageNav={true}
          hidePageCount={true}
          onSortChange={(id, direction) => setSortState({ id, direction })}
        />
      </Box>
    );
  };

  return <Box gap="lg">{renderContent()}</Box>;
};
