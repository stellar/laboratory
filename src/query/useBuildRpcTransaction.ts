import { useQuery } from "@tanstack/react-query";
import {
  BASE_FEE,
  rpc as StellarRpc,
  TransactionBuilder,
} from "@stellar/stellar-sdk";

import { NetworkHeaders } from "@/types/types";
import { getRpcUrlError, isLocalRpcUrl } from "@/helpers/rpcUrl";

// Default time (in seconds) the built transaction stays valid before its time
// bounds expire.
const DEFAULT_TX_TIMEOUT_SECONDS = 30;

export const useBuildRpcTransaction = ({
  publicKey,
  rpcUrl,
  headers,
  networkPassphrase,
  operation,
  networkLabel,
  networkId,
  timeoutInSeconds = DEFAULT_TX_TIMEOUT_SECONDS,
}: {
  publicKey: string | undefined;
  rpcUrl: string;
  headers: NetworkHeaders;
  networkPassphrase: string;
  operation: any;
  // The label of the active network. It is only used to make the error message
  // actionable when the network has no RPC endpoint configured.
  networkLabel?: string;
  // The id of the active network, used for the same reason.
  networkId?: string;
  // How long the built transaction stays valid before its time bounds expire.
  // Must be generous enough to cover the manual sign + submit steps (including
  // hardware wallets); otherwise the user gets a txTooLate error on submit.
  timeoutInSeconds?: number;
}) => {
  const query = useQuery({
    queryKey: [
      "buildRpcTransaction",
      publicKey,
      rpcUrl,
      operation,
      networkPassphrase,
      timeoutInSeconds,
      headers,
      rpcUrl,
      networkLabel,
      networkId,
    ],
    queryFn: async () => {
      if (!publicKey) {
        throw "Public key is required.";
      }

      if (!operation) {
        throw "Operation is required.";
      }

      // Mainnet has no public RPC endpoint, so the URL can legitimately be empty.
      // Say what is missing instead of letting the SDK fail with a raw
      // "Failed to construct 'URL'" TypeError.
      const rpcUrlError = getRpcUrlError(rpcUrl, networkLabel, networkId);
      if (rpcUrlError) {
        throw rpcUrlError;
      }

      try {
        const rpcServer = new StellarRpc.Server(rpcUrl, {
          headers,
          allowHttp: isLocalRpcUrl(rpcUrl),
        });

        const account = await rpcServer.getAccount(publicKey);

        const transaction = new TransactionBuilder(account, {
          fee: BASE_FEE,
          networkPassphrase,
        })
          .addOperation(operation)
          .setTimeout(timeoutInSeconds)
          .build();

        // TODO: handle CAP-71 v2 auth flag
        const preparedTxn = await rpcServer.prepareTransaction(transaction);

        return {
          preparedTxn,
          preparedXdr: preparedTxn.toEnvelope().toXdr("base64"),
        };
      } catch (error) {
        throw `Error building RPC transaction: ${error}.`;
      }
    },
    enabled: Boolean(publicKey) && Boolean(operation),
  });

  return query;
};
