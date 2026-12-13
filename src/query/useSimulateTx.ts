import { useMutation } from "@tanstack/react-query";

import { simulateTransaction } from "@/helpers/simulateTransaction";

type SimulateTxProps = {
  rpcUrl: string;
  transactionXdr: string;
  instructionLeeway?: string;
  headers: Record<string, string>;
  xdrFormat?: string;
  authMode?: string;
};

export const useSimulateTx = () => {
  const mutation = useMutation({
    mutationFn: async ({
      rpcUrl,
      transactionXdr,
      instructionLeeway,
      headers,
      xdrFormat,
      authMode,
    }: SimulateTxProps) => {
      try {
        return await simulateTransaction({
          rpcUrl,
          transactionXdr,
          instructionLeeway,
          headers,
          xdrFormat,
          authMode,
        });
      } catch (e) {
        throw {
          result: e,
        };
      }
    },
  });

  return mutation;
};
