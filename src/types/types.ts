import React from "react";
import { NetworkError, rpc as StellarRpc, xdr } from "@stellar/stellar-sdk";
import type { JSONSchema7 } from "json-schema";
import { TransactionBuildParams } from "@/store/createStore";
import type { DiagnosticEventJson } from "@/helpers/formatDiagnosticEvents";

// =============================================================================
// Generic
// =============================================================================
export type AnyObject = { [key: string]: any };
export type EmptyObj = Record<PropertyKey, never>;
export type ThemeColorType = "sds-theme-dark" | "sds-theme-light";
export type LabSettings = Record<string, string>;

// =============================================================================
// Helpers
// =============================================================================
// Key union type from object keys
export type KeysOfUnion<T> = T extends infer P ? keyof P : never;

// =============================================================================
// Network
// =============================================================================
export type NetworkType = "testnet" | "mainnet" | "futurenet" | "custom";

export type Network = {
  id: NetworkType;
  label: string;
  horizonUrl: string;
  horizonHeaderName?: string;
  horizonHeaderValue?: string;
  rpcUrl: string;
  rpcHeaderName?: string;
  rpcHeaderValue?: string;
  passphrase: string;
};

export type NetworkHeaders = Record<string, string>;

export type StatusPageComponent = {
  [key: string]: any;
  id: string;
  name: string;
};

export type StatusPageIncident = {
  [key: string]: any;
  id: string;
  name: string;
  body: string;
};

export type StatusPageScheduled = {
  [key: string]: any;
  id: string;
  name: string;
  scheduled_for: string;
  components: StatusPageComponent[];
  incident_updates: StatusPageIncident[];
};

// =============================================================================
// Account
// =============================================================================
export type MuxedAccount = {
  id: string | undefined;
  baseAddress: string | undefined;
  muxedAddress: string | undefined;
};

export type MuxedAccountFieldType = MuxedAccount & {
  error: string;
};

// =============================================================================
// Asset
// =============================================================================
export type AssetType =
  | "native"
  | "issued"
  | "credit_alphanum4"
  | "credit_alphanum12"
  | "liquidity_pool_shares"
  | "pool_share";

export type AssetString = {
  id: AssetType;
  label: string;
  value: string | undefined;
};

export type AssetObjectValue = {
  type: AssetType | undefined;
  code: string;
  issuer: string;
};

export type AssetPoolShareObjectValue = {
  type: AssetType | undefined;
  asset_a: AssetObjectValue;
  asset_b: AssetObjectValue;
  fee: string;
};

export type AssetSinglePoolShareValue = {
  type: "pool_share";
  pool_share: string | undefined;
};

export type AssetObject = {
  id: AssetType;
  label: string;
  value:
    | AssetObjectValue
    | AssetPoolShareObjectValue
    | AssetSinglePoolShareValue;
};

export type AssetError = {
  code?: string;
  issuer?: string;
};

export type AssetPoolShareError = {
  asset_a?: AssetError;
  asset_b?: AssetError;
};

// =============================================================================
// Transaction
// =============================================================================
export type TimeBoundsValue = {
  min_time: number | string | undefined;
  max_time: number | string | undefined;
};

export type TxnOperation = {
  operation_type: string;
  params: AnyObject;
  source_account?: string;
};

export type OperationError = {
  operationType: string;
  error: { [key: string]: string };
  missingFields: string[];
  customMessage: string[];
};

export type OpBuildingError = { label?: string; errorList?: string[] };

export type LedgerErrorResponse = {
  message: string;
  errorCode: number;
};

export type PrepareRpcResponse = {
  transactionXdr: string;
};

export type PrepareRpcErrorResponse = {
  result: StellarRpc.Api.SimulateTransactionErrorResponse;
};

// Simulate Transaction
export type AuthModeType = "enforce" | "record" | "record_allow_nonroot";

export type SubmitRpcResponse = {
  hash: string;
  result: StellarRpc.Api.GetSuccessfulTransactionResponse;
  operationCount: number;
  fee: string;
};

export type SubmitRpcErrorStatus =
  | "TIMEOUT"
  | "FAILED"
  | "DUPLICATE"
  | "TRY_AGAIN_LATER"
  | "ERROR";

export type SubmitRpcError = {
  status: SubmitRpcErrorStatus;
  result: {
    status: SubmitRpcErrorStatus;
    latestLedger: number;
    latestLedgerCloseTime: number;
    hash?: string;
    ledger?: number;
    createdAt?: number;
    applicationOrder?: number;
    feeBump?: boolean;
    envelopeXdr?: xdr.TransactionEnvelope;
    resultXdr?: xdr.TransactionResult;
    resultMetaXdr?: xdr.TransactionMeta;
    errorResult?: xdr.TransactionResult;
    diagnosticEvents?: xdr.DiagnosticEvent[];
  };
};

export type SubmitHorizonError = NetworkError & {
  response: {
    data?: {
      extras?: {
        result_codes?: string;
        result_xdr?: string;
      };
    };
  };
};

// =============================================================================
// Component
// =============================================================================
export type InfoCard = {
  id: string;
  title: string;
  description: string;
  buttonLabel: string;
  buttonIcon?: React.ReactNode;
  buttonAction: () => void;
};

// =============================================================================
// Operations
// =============================================================================
export type OptionFlag = {
  id: string;
  label: string;
  value: number;
};

export type OptionSigner = {
  type: string;
  key: string | undefined;
  weight: string | undefined;
};

export type NumberFractionValue = {
  type: string | undefined;
  value: string | FractionValue | undefined;
};

export type FractionValue = {
  n: string | undefined;
  d: string | undefined;
};

export type RevokeSponsorshipValue = {
  type: SponsorshipType | string;
  data: AnyObject;
};

export type SponsorshipType =
  | "account"
  | "trustline"
  | "offer"
  | "data"
  | "claimable_balance"
  | "signer";

// =============================================================================
// Soroban Operations
// =============================================================================
export type SorobanOpType =
  | "extend_footprint_ttl"
  | "restore_footprint"
  | "invoke_contract_function";

export type SorobanInvokeValue = {
  contract_id: string;
  function_name: string;
  args: AnyObject;
};

export type ScValPrimitiveType =
  | "U32"
  | "U64"
  | "U128"
  | "U256"
  | "I32"
  | "I64"
  | "I128"
  | "I256"
  | "Address"
  | "MuxedAddress"
  | "ScString"
  | "ScSymbol"
  | "DataUrl"
  | "Bool";

export type JsonSchemaFormProps = {
  name: string;
  schema: JSONSchema7;
  path?: string[];
  onChange: (value: SorobanInvokeValue) => void;
  index?: number;
  requiredFields?: string[];
  isOptional?: boolean;
  parsedSorobanOperation: SorobanInvokeValue;
  formError: AnyObject;
  setFormError: (error: AnyObject) => void;
};
// =============================================================================
// RPC
// =============================================================================
export type FiltersType = "system" | "contract";

export type FiltersObject = {
  type: FiltersType;
  contract_ids: string[];
  topics: string[];
};

export type XdrType = "TransactionEnvelope" | "LedgerKey" | "ScVal";

export type LedgerKeyPickerType = "ledgerKey" | "xdr";

export type LedgerKeyType =
  | "account"
  | "trustline"
  | "offer"
  | "data"
  | "claimable_balance"
  | "liquidity_pool"
  | "contract_data"
  | "contract_code"
  | "config_setting"
  | "ttl";

export type LedgerKeyEntryTypeProps =
  | "accountID"
  | "asset"
  | "sellerID"
  | "offerID"
  | "dataName"
  | "balanceID"
  | "liquidityPoolID"
  | "contract"
  | "key"
  | "durability"
  | "hash"
  | "configSettingID"
  | "keyHash";

export type LedgerKeyFieldsType = {
  id: LedgerKeyType;
  label: string;
  fields: string;
  custom?: AnyObject;
};

export type ConfigSettingIdType =
  | "contract_max_size_bytes"
  | "contract_compute_v0"
  | "contract_ledger_cost_v0"
  | "contract_historical_data_v0"
  | "contract_events_v0"
  | "contract_bandwidth_v0"
  | "contract_cost_params_cpu_instructions"
  | "contract_cost_params_memory_bytes"
  | "contract_data_key_size_bytes"
  | "contract_data_entry_size_bytes"
  | "state_archival"
  | "contract_execution_lanes"
  | "live_soroban_state_size_window"
  | "eviction_iterator"
  | "contract_parallel_compute_v0"
  | "contract_ledger_cost_ext_v0"
  | "scp_timing";

export type XdrFormatType = "json" | "base64";

// =============================================================================
// Local storage items
// =============================================================================
export type LocalStorageSavedNetwork = {
  id: NetworkType;
  label: string;
  horizonUrl?: string;
  rpcUrl?: string;
  passphrase?: string;
};

export interface LocalStorageSavedItem {
  timestamp: number;
  network: LocalStorageSavedNetwork;
  name: string;
}

export interface SavedKeypair extends LocalStorageSavedItem {
  publicKey: string;
  secretKey: string;
  recoveryPhrase?: string;
}

export interface SavedTransaction extends LocalStorageSavedItem {
  params?: TransactionBuildParams;
  operations?: TxnOperation[];
  xdr: string;
  page: SavedTransactionPage;
  shareableUrl: string | undefined;
}

export interface SavedContract extends LocalStorageSavedItem {
  /** The contract ID (C...). For a muxed contract, its base contract. */
  contractId: string;
  shareableUrl: string;
  /** Set when a muxed contract (W...) address was saved */
  muxedAddress?: string;
  /** The muxed ID of `muxedAddress` */
  muxedId?: string;
}

export interface SavedWallet {
  id: string;
  network: LocalStorageSavedNetwork;
}

export type SavedTransactionPage = "build" | "sign" | "simulate" | "submit";

export interface SavedEndpointHorizon extends LocalStorageSavedItem {
  url: string;
  method: string;
  route: string;
  params: AnyObject;
  shareableUrl: string | undefined;
}

export interface SavedRpcMethod extends LocalStorageSavedItem {
  url: string;
  method: string;
  rpcMethod: string;
  route: string;
  params: AnyObject;
  shareableUrl: string | undefined;
  payload: AnyObject;
}

// =============================================================================
// Smart Contract Explorer
// =============================================================================
/**
 * StellarExpert `GET /contract/{address}` response.
 * Optional fields are omitted when they don't apply to the contract type
 * (WASM vs SAC vs SEP-41) or when the value is zero.
 */
export type ContractInfoApiResponse = {
  contract: string;
  created: number;
  creator?: string;
  // Number of top-level contract invocations
  invocations?: number;
  // Number of times the contract was invoked by other contracts (singular key)
  subinvocation?: number;
  events?: number;
  // Number of failed invocations
  errors?: number;
  // WASM-based contracts only
  wasm?: string;
  // Stellar Asset Contracts only
  asset?: string;
  // Contracts created from an issuer account with a salt
  issuer?: string;
  salt?: string;
  // Custom SEP-41 token contracts only
  code?: string;
  token_name?: string;
  // Detected contract interface features (e.g. "sep41")
  features?: string[];
  // Present only when greater than zero
  storage_entries?: number;
  // Number of WASM updates; present only if upgraded at least once
  versions?: number;
  // WASM-based contracts only
  validation?: {
    status?: "verified" | "unverified";
    ts?: number;
    repository?: string;
    commit?: string;
  };
};

export type ContractVersionHistoryResponseItem = {
  operation: string;
  paging_token: string;
  ts: number;
  wasm: string;
};

export type ContractStorageDurability = "instance" | "persistent" | "temporary";

export type BEContractStorageResponse = {
  _links: {
    self: { href: string };
    next?: { href: string };
    prev?: { href: string };
  };
  results: ContractStorageResponseItem[];
};

/**
 * Soroban network limits and resource fees from the backend
 * `/api/network_limits` endpoint. `normalizeNetworkLimits()` converts the
 * numeric string fields to numbers.
 */
export type NetworkLimits = {
  // Per-transaction limits
  tx_max_instructions: number;
  tx_memory_limit: number;
  tx_max_footprint_entries: number;
  tx_max_disk_read_entries: number;
  tx_max_write_ledger_entries: number;
  tx_max_disk_read_bytes: number;
  tx_max_write_bytes: number;
  tx_max_size_bytes: number;
  tx_max_contract_events_size_bytes: number;
  contract_data_key_size_bytes: number;
  contract_data_entry_size_bytes: number;
  contract_max_size_bytes: number;

  // Ledger-wide limits
  ledger_max_instructions: number;
  ledger_max_disk_read_entries: number;
  ledger_max_disk_read_bytes: number;
  ledger_max_write_ledger_entries: number;
  ledger_max_write_bytes: number;
  ledger_max_txs_size_bytes: number;
  ledger_max_dependent_tx_clusters: number;

  // State archival TTL extension parameters
  max_entry_ttl: number;
  min_temporary_ttl: number;
  min_persistent_ttl: number;

  // Resource fees (in stroops)
  fee_rate_per_instructions_increment: number;
  fee_disk_read_ledger_entry: string;
  fee_write_ledger_entry: string;
  fee_disk_read_1kb: string;
  fee_write_1kb: string;
  fee_tx_size_1kb: string;
  fee_historical_1kb: string;
  fee_contract_events_1kb: string;
  persistent_rent_rate_denominator: string;
  temp_rent_rate_denominator: string;
  live_soroban_state_size_window: string[];

  // Rent-related config parameters for computing fee_per_rent_1kb
  state_target_size_bytes: string;
  rent_fee_1kb_state_size_low: string;
  rent_fee_1kb_state_size_high: string;
  state_size_rent_fee_growth_factor: number;

  network_passphrase: string;
  rpc_url: string;
};

/**
 * Raw response from the backend `/api/network_limits` endpoint.
 * The backend sends some 64-bit values as strings.
 */
export type BENetworkLimitsResponse = Omit<
  NetworkLimits,
  | "tx_max_instructions"
  | "ledger_max_instructions"
  | "fee_rate_per_instructions_increment"
> & {
  tx_max_instructions: string | number;
  ledger_max_instructions: string | number;
  fee_rate_per_instructions_increment: string | number;
};

export type ContractStorageResponseItem = {
  durability: ContractStorageDurability;
  key: string;
  // StellarExpert `contract-state` only: hash of `key`, also used as
  // `paging_token`
  keyHash?: string;
  // StellarExpert `contract-state` only: contract that owns the entry
  owner?: string;
  paging_token: string;
  ttl: number;
  updated: number;
  value: any;
  expired?: boolean;
};

export type ContractStorageProcessedItem<T> = T & {
  keyJson?: AnyObject | null;
  valueJson?: AnyObject | null;
};

/**
 * A record from StellarExpert `GET /contract` (all contracts list).
 * Note: `paging_token` is the contract address, so the list is ordered by
 * contract ID, not by creation time.
 */
export type ContractListRecord = {
  contract: string;
  created: number;
  creator?: string;
  wasm?: string;
  invocations?: number;
  // Number of times the contract was invoked by other contracts (singular key)
  subinvocation?: number;
  events?: number;
  errors?: number;
  paging_token: string;
};

export type PopularContractListRecord = {
  name: string;
  contract: string;
};

export type KnownAssetListRecord = {
  assetCode: string;
  entity: string;
  contract: string;
};

export type BuildAttestation = {
  sourceRepo: string;
  build: {
    attestation: string;
    attestationUrl: string;
    commit: any;
    commitUrl: string;
    summary: any;
    summaryUrl: any;
    workflowFile: any;
    workflowFileUrl: string;
  };
};

export type BuildVerificationStatus =
  | "built_in"
  | "verified_build"
  | "unverified_build"
  | "source_code_unverified";

export type BuildVerificationResponse = {
  status: BuildVerificationStatus;
  payload?: any;
  sourceRepo?: string;
  attestationUrl?: string;
};

export type ContractListTabId = "defi" | "known-assets" | "recent";

// =============================================================================
// Data table
// =============================================================================
export type SortDirection = "default" | "asc" | "desc";

/** Which pagination control moved a DataTable to another page. */
export type DataTablePageNav = "first" | "prev" | "next" | "last";

export type DataTableHeader = {
  id: string;
  value: string;
  isSortable?: boolean;
  filter?: string[];
};

export type DataTableCell = {
  value: React.ReactNode;
  isBold?: boolean;
  isWrap?: boolean;
  isOverflow?: boolean;
};

// =============================================================================
// Smart contract Wasm binary
// =============================================================================
export const CONTRACT_SECTIONS = [
  "contractmetav0",
  "contractenvmetav0",
  "contractspecv0",
  "sac",
] as const;

export type ContractSectionName = (typeof CONTRACT_SECTIONS)[number];

export type ContractData = {
  // Base64 encoded stream of all section entries, as stored in the Wasm
  xdr?: string;
  json?: string[];
  text?: string[];
};
export type ContractSections = Record<ContractSectionName, ContractData>;

// =============================================================================
// Smart contract transaction dashboard
// =============================================================================
export type RpcTxJsonResponseTxEvent = {
  body: {
    [version: string]: {
      data: any;
      topics: [{ [key: string]: any }];
    };
  };
  contract_id: string;
  // XDR JSON v27 names this key `type_`; v28 renames it to `type`.
  type?: string;
  type_?: string;
  ext: string;
};

export type RpcTxJsonResponseContractEventsJson = [RpcTxJsonResponseTxEvent[]];
export type RpcTxJsonResponseTransactionEventsJson = {
  event: RpcTxJsonResponseTxEvent;
  stage: string;
}[];

export type RpcTxJsonResponse = {
  applicationOrder: number;
  createdAt: string;
  events?: {
    contractEventsJson?: RpcTxJsonResponseContractEventsJson;
    transactionEventsJson?: RpcTxJsonResponseTransactionEventsJson;
  };
  feeBump: boolean;
  ledger: number;
  latestLedger: number;
  latestLedgerCloseTime: string;
  oldestLedger: number;
  oldestLedgerCloseTime: string;
  status: string;
  txHash: string;
  envelopeJson: AnyObject;
  resultJson: AnyObject;
  resultMetaJson: AnyObject;
  diagnosticEventsJson: DiagnosticEventJson[] | AnyObject | undefined;
};

// =============================================================================
// Transaction: State Change
// =============================================================================
export type ChangeStateItemOpType =
  | "state"
  | "updated"
  | "removed"
  | "created"
  | "restored";

export type ChangeStateEntityType =
  | "account"
  | "trustline"
  | "offer"
  | "data"
  | "claimable_balance"
  | "liquidity_pool"
  | "contract_data"
  | "contract_code"
  | "config_setting"
  | "ttl";

export type ChangeStateItem = {
  title: string;
  before: {
    itemType: ChangeStateItemOpType;
    entityType: ChangeStateEntityType;
    data: AnyObject;
  };
  after?: {
    itemType: ChangeStateItemOpType;
    entityType: ChangeStateEntityType;
    data: AnyObject;
  };
};
