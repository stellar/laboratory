/**
 * Helpers that reduce an error to a short, stable code for analytics.
 *
 * Only short codes are sent, never free-text messages: those can contain
 * user data (addresses, contract arguments) and every message would become
 * its own value in Amplitude. A code that doesn't match the allowed pattern
 * falls back to "unknown".
 */

import { FriendbotError, FriendbotErrorCode } from "@/query/useFriendBot";

// Letters, digits, spaces and a few separators, e.g. "tx_bad_seq",
// "HostError: Error(Contract, #6)", "rpc -32602"
const SAFE_CODE = /^[\w#,.:()\- ]{1,64}$/;

const UNKNOWN = "unknown";

const toSafeCode = (code: unknown): string => {
  const value = String(code ?? "").trim();
  return SAFE_CODE.test(value) ? value : UNKNOWN;
};

/**
 * Gets the error code from a Soroban simulation error.
 *
 * Simulation errors are host errors like
 * `HostError: Error(Contract, #6)` followed by an event log. We keep only
 * the first line, `HostError: Error(Contract, #6)`.
 * JSON-RPC errors (`{ code, message }`) become `rpc <code>`.
 *
 * @param error - `result.error` string, JSON-RPC error, or thrown error
 * @returns Short error code, or "unknown"
 */
export const getSimulationErrorCode = (error: unknown): string => {
  if (!error) {
    return UNKNOWN;
  }

  if (typeof error === "object" && "code" in error) {
    return toSafeCode(`rpc ${(error as { code: unknown }).code}`);
  }

  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  const match = message.match(/(HostError:\s*)?Error\((\w+),\s*(#?\w+)\)/);

  if (!match) {
    return UNKNOWN;
  }

  const [, hostError, type, code] = match;

  return toSafeCode(`${hostError ? "HostError: " : ""}Error(${type}, ${code})`);
};

/**
 * `TransactionResult` decoded to JSON by `stellar-xdr-json`, e.g.
 * `{ fee_charged: "100", result: "tx_bad_seq" }`.
 *
 * This is plain JSON, not an `xdr.TransactionResult` instance, so it has no
 * XDR methods like `.result()`.
 */
type TxResultJson = {
  fee_charged: string;
  // A string for results without a body (`"tx_bad_seq"`), or an object with
  // a single key for results with one (`{ "tx_failed": [...] }`)
  result: string | Record<string, unknown>;
};

/**
 * Gets the transaction result code (e.g. `tx_bad_seq`) from a decoded
 * `TransactionResult` JSON object.
 *
 * @param txResult - Decoded `TransactionResult` JSON
 * @returns Result code, or undefined if there is none
 */
const getTxResultCode = (
  txResult: TxResultJson | undefined,
): string | undefined => {
  const result = txResult?.result;

  if (typeof result === "string") {
    return result;
  }

  if (result && typeof result === "object") {
    return Object.keys(result)[0];
  }

  return undefined;
};

/**
 * Gets the error code from an RPC submit error (`useSubmitRpcTx`).
 *
 * The hook wraps every error as `{ status: "ERROR", result: { errorResult } }`,
 * where `errorResult` is the original error. That can be another
 * `{ status, result }` from RPC (with a decoded `errorResult`), or a thrown
 * exception.
 *
 * @param error - Error from `useSubmitRpcTx`
 * @returns Result code (e.g. `tx_bad_seq`), RPC status (e.g. `TIMEOUT`), or
 * "unknown"
 */
export const getSubmitRpcErrorCode = (error: unknown): string => {
  const inner = (error as { result?: { errorResult?: unknown } })?.result
    ?.errorResult as
    | { status?: string; result?: { errorResult?: TxResultJson } }
    | undefined;

  const txCode = getTxResultCode(inner?.result?.errorResult);

  if (txCode) {
    return toSafeCode(txCode);
  }

  if (inner?.status) {
    return toSafeCode(inner.status);
  }

  return UNKNOWN;
};

/**
 * Gets the error code from a Horizon submit error (`useSubmitHorizonTx`).
 *
 * @param error - Error from `useSubmitHorizonTx`
 * @returns `extras.result_codes.transaction` (e.g. `tx_failed`), the HTTP
 * status, or "unknown"
 */
export const getSubmitHorizonErrorCode = (error: unknown): string => {
  const response = (
    error as {
      response?: {
        status?: number;
        data?: { extras?: { result_codes?: { transaction?: string } } };
      };
    }
  )?.response;

  const txCode = response?.data?.extras?.result_codes?.transaction;

  if (txCode) {
    return toSafeCode(txCode);
  }

  if (response?.status) {
    return toSafeCode(`http ${response.status}`);
  }

  return UNKNOWN;
};

/**
 * Gets a reason category from a Friendbot error (`useFriendBot`).
 *
 * @param error - Error from `useFriendBot`
 * @returns "already funded", "no rpc", "no friendbot url", "unreachable",
 *   "not confirmed", or "failed"
 */
export const getFriendbotErrorCode = (error: unknown): FriendbotErrorCode =>
  error instanceof FriendbotError ? error.code : "failed";

/**
 * Gets the error code from an Endpoints page response (`useEndpoint`).
 *
 * @param response - `useEndpoint` data (`{ isError, json }`)
 * @param error - `useEndpoint` query error (network failure)
 * @returns `rpc <code>`, `http <status>`, "network", or undefined when the
 * request succeeded
 */
export const getEndpointErrorCode = (
  response: { isError?: boolean; json?: any } | undefined,
  error: unknown,
): string | undefined => {
  if (error) {
    return "network";
  }

  const rpcError = response?.json?.error;

  if (rpcError) {
    return toSafeCode(`rpc ${rpcError.code ?? ""}`.trim());
  }

  if (response?.isError) {
    return toSafeCode(`http ${response.json?.status ?? ""}`.trim());
  }

  return undefined;
};
