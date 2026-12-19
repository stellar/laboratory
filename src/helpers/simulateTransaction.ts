import { NetworkHeaders } from "@/types/types";

type SimulateTransactionParams = {
  rpcUrl: string;
  transactionXdr: string;
  headers: NetworkHeaders;
  instructionLeeway?: string;
  xdrFormat?: string;
  authMode?: string;
};

/** The raw JSON-RPC response of a `simulateTransaction` call. */
export type SimulateTransactionResponse = Record<string, any>;

/**
 * Simulates a transaction against an RPC endpoint.
 *
 * The response is returned as-is — an RPC error is part of the response, not
 * an exception, so callers have to check `error` / `result.error` themselves.
 *
 * @param params - The RPC URL, the transaction XDR and the request options
 * @returns The JSON-RPC response
 */
export const simulateTransaction = async ({
  rpcUrl,
  transactionXdr,
  headers,
  instructionLeeway,
  xdrFormat,
  authMode,
}: SimulateTransactionParams): Promise<any> => {
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "simulateTransaction",
      params: {
        xdrFormat: xdrFormat || "base64",
        transaction: transactionXdr,
        authMode: authMode || "",
        ...(instructionLeeway
          ? {
              resourceConfig: {
                instructionLeeway: Number(instructionLeeway),
              },
            }
          : {}),
      },
    }),
  });

  return await res.json();
};
