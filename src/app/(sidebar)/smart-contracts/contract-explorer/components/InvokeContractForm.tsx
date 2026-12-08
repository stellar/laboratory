"use client";

import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Badge,
  Button,
  Card,
  Icon,
  Label,
  Text,
  Textarea,
  Tooltip,
  Toggle,
} from "@stellar/design-system";
import { BASE_FEE, contract } from "@stellar/stellar-sdk";
import { Api } from "@stellar/stellar-sdk/rpc";
import { JSONSchema7 } from "json-schema";
import { useRouter } from "next/navigation";

import { RpcErrorResponse } from "@/components/TxErrorResponse";

import { Box } from "@/components/layout/Box";
import { ErrorText } from "@/components/ErrorText";
import { JsonSchemaRenderer } from "@/components/SmartContractJsonSchema/JsonSchemaRenderer";
import { TransactionSuccessCard } from "@/components/TransactionSuccessCard";
import { WalletKitContext } from "@/components/WalletKit/WalletKitContextProvider";
import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit";
import { CodeEditor, SupportedLanguage } from "@/components/CodeEditor";

import { TransactionBuildParams } from "@/store/createStore";
import { useStore } from "@/store/useStore";
import { useBuildFlowStore } from "@/store/createTransactionFlowStore";
import { DereferencedSchemaType } from "@/constants/jsonSchema";
import { Routes } from "@/constants/routes";

import { useAccountSequenceNumber } from "@/query/useAccountSequenceNumber";
import { useRpcAssembleTx } from "@/query/useRpcAssembleTx";
import { useSimulateTx } from "@/query/useSimulateTx";
import { useSubmitRpcTx } from "@/query/useSubmitRpcTx";

import { isEmptyObject } from "@/helpers/isEmptyObject";
import { dereferenceSchema } from "@/helpers/dereferenceSchema";
import { getNetworkHeaders } from "@/helpers/getNetworkHeaders";
import { getTxnToSimulate, isEmptyArgValue } from "@/helpers/sorobanUtils";

import { SorobanInvokeValue, XdrFormatType, AnyObject } from "@/types/types";

import { trackEvent, TrackingEvent } from "@/metrics/tracking";
import {
  getSimulationErrorCode,
  getSubmitRpcErrorCode,
} from "@/metrics/errorCodes";

// Placeholder public key for simulation when no wallet is connected
// This is a valid Stellar public key format but doesn't need to exist or be funded for simulation
const SIMULATION_PLACEHOLDER_SOURCE =
  "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

type SimulatedResponseType = {
  fullResponse: Api.SimulateTransactionResponse;
  resultOnly: AnyObject;
};

export type SigningMethod = "wallet" | "another";

export const InvokeContractForm = ({
  contractId,
  funcName,
  contractSpec,
  signingMethod = "wallet",
}: {
  contractId: string;
  funcName: string;
  contractSpec: contract.Spec;
  signingMethod?: SigningMethod;
}) => {
  const { network, walletKit } = useStore();
  const { resetAll, setBuildParams, setBuildSorobanOperation } =
    useBuildFlowStore();
  const router = useRouter();
  const [invokeError, setInvokeError] = useState<{
    message: string;
    methodType: string;
  } | null>(null);
  const [isExtensionLoading, setIsExtensionLoading] = useState(false);
  const [xdrFormat, setXdrFormat] = useState<XdrFormatType>("json");
  const [formValue, setFormValue] = useState<SorobanInvokeValue>({
    contract_id: contractId,
    function_name: funcName,
    args: {},
  });
  const [formError, setFormError] = useState<AnyObject>({});

  const [jsonResponse, setJsonResponse] =
    useState<SimulatedResponseType | null>(null);
  const [base64Response, setBase64Response] =
    useState<SimulatedResponseType | null>(null);
  const [isFullResponseEnabled, setIsFullResponseEnabled] =
    useState<boolean>(false);

  // Based on reads and writes to the contract
  // Can only be determined based on the simulation result
  const [isWriteFn, setIsWriteFn] = useState<boolean | undefined>(undefined);
  const [dereferencedSchema, setDereferencedSchema] =
    useState<DereferencedSchemaType | null>(null);
  const [isBadgeTooltipVisible, setIsBadgeTooltipVisible] = useState(false);
  const hasNoFormErrors = isEmptyObject(formError);

  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const handleClickOutside = useCallback((event: MouseEvent) => {
    if (buttonRef?.current?.contains(event.target as Node)) {
      return;
    }

    setIsBadgeTooltipVisible(false);
  }, []);

  // Close tooltip when clicked outside
  useLayoutEffect(() => {
    if (isBadgeTooltipVisible) {
      document.addEventListener("pointerup", handleClickOutside);
    } else {
      document.removeEventListener("pointerup", handleClickOutside);
    }

    return () => {
      document.removeEventListener("pointerup", handleClickOutside);
    };
  }, [handleClickOutside, isBadgeTooltipVisible]);

  const {
    data: sequenceNumberData,
    isFetching: isFetchingSequenceNumber,
    isLoading: isLoadingSequenceNumber,
    refetch: fetchSequenceNumber,
    error: sequenceNumberError,
  } = useAccountSequenceNumber({
    publicKey: walletKit?.publicKey || "",
    horizonUrl: network.horizonUrl,
    headers: getNetworkHeaders(network, "horizon"),
    uniqueId: funcName,
    enabled: !!walletKit?.publicKey,
  });

  const {
    mutateAsync: simulateTx,
    data: simulateTxData,
    isError: isSimulateTxError,
    isPending: isSimulateTxPending,
    reset: resetSimulateTx,
  } = useSimulateTx();

  const {
    mutateAsync: assembleTx,
    isPending: isAssembleTxPending,
    reset: resetAssembleTx,
  } = useRpcAssembleTx();

  const {
    data: submitRpcResponse,
    mutate: submitRpc,
    error: submitRpcError,
    isPending: isSubmitRpcPending,
    isSuccess: isSubmitRpcSuccess,
    isError: isSubmitRpcError,
    reset: resetSubmitRpc,
  } = useSubmitRpcTx();

  const walletKitInstance = useContext(WalletKitContext);

  const IS_BLOCK_EXPLORER_ENABLED =
    network.id === "testnet" || network.id === "mainnet";

  const responseSuccessEl = useRef<HTMLDivElement | null>(null);
  const responseErrorEl = useRef<HTMLDivElement | null>(null);

  const signTx = async (xdr: string): Promise<string | null> => {
    if (!walletKitInstance.isInitialized || !walletKit?.publicKey) {
      return null;
    }

    let timeout: NodeJS.Timeout | null = null;

    setIsExtensionLoading(true);

    if (walletKit?.publicKey) {
      try {
        // Add timeout to prevent endless loading
        // when user exits out of the extension
        const timeoutPromise = new Promise<never>((_, reject) => {
          timeout = setTimeout(() => {
            reject(
              new Error("Transaction signing timed out. Please try again."),
            );
          }, 180000);
        });

        const signPromise = StellarWalletsKit.signTransaction(xdr || "", {
          address: walletKit.publicKey,
          networkPassphrase: network.passphrase,
        });

        const result = await Promise.race([signPromise, timeoutPromise]);

        if (result.signedTxXdr && result.signedTxXdr !== "") {
          return result.signedTxXdr;
        }
      } catch (error: any) {
        if (error?.message) {
          setInvokeError({ message: error?.message, methodType: "Sign" });
        }
      } finally {
        setIsExtensionLoading(false);

        if (timeout) {
          clearTimeout(timeout);
        }
      }
    }
    return null;
  };

  useEffect(() => {
    if (isSubmitRpcSuccess) {
      trackEvent(
        TrackingEvent.SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SUBMIT_SUCCESS,
        {
          funcName: formValue.function_name,
        },
      );
    }
  }, [isSubmitRpcSuccess, formValue.function_name]);

  useEffect(() => {
    if (isSubmitRpcError) {
      trackEvent(
        TrackingEvent.SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SUBMIT_ERROR,
        {
          funcName: formValue.function_name,
          errorCode: getSubmitRpcErrorCode(submitRpcError),
        },
      );
    }
    // Only track when the error state flips, not when the error object changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSubmitRpcError, formValue.function_name]);

  useEffect(() => {
    if (contractSpec) {
      const schema = dereferenceSchema(
        contractSpec?.jsonSchema(funcName) as JSONSchema7,
        funcName,
      );

      setDereferencedSchema(schema);
    }
  }, [contractSpec, funcName]);

  useEffect(() => {
    const isSuccessfulSimulation =
      simulateTxData && Boolean(!simulateTxData?.result?.error);

    const isFailedSimulation =
      simulateTxData && Boolean(simulateTxData?.result.error);

    if (isSuccessfulSimulation) {
      const result =
        simulateTxData.result as Api.RawSimulateTransactionResponse;
      const simulationChangesState =
        result.stateChanges && result.stateChanges.length > 0;

      setIsWriteFn(Boolean(simulationChangesState));
      return;
    }

    if (isFailedSimulation) {
      setIsWriteFn(undefined);
    }
  }, [simulateTxData]);

  const handleChange = (value: SorobanInvokeValue) => {
    setInvokeError(null);
    setFormValue(value);
  };

  const isSimulating =
    isLoadingSequenceNumber ||
    isFetchingSequenceNumber ||
    isSimulateTxPending ||
    isAssembleTxPending;

  const resetSubmitState = () => {
    if (submitRpcError || submitRpcResponse) {
      resetSubmitRpc();
    }
  };

  const resetSimulateState = () => {
    if (isSimulateTxError || simulateTxData?.result) {
      resetSimulateTx();
    }
  };

  const handleSimulateAndSubmit = async (): Promise<void> => {
    const xdr = await getXdrToSimulate();

    if (xdr) {
      await handleSimulate(xdr);
      const prepareResult = await handleAssembleTx(xdr);

      if (prepareResult?.transactionXdr) {
        await handleSubmit(prepareResult.transactionXdr);
      }
    }
  };

  const getInvokeValue = (): SorobanInvokeValue => ({
    ...formValue,
    contract_id: contractId,
  });

  const handleRedirectToBuildFlow = () => {
    resetAll();

    setBuildParams({
      source_account: "",
      fee: BASE_FEE,
      seq_num: "",
      cond: { time: { min_time: "", max_time: "" } },
      memo: {},
    });

    setBuildSorobanOperation({
      operation_type: "invoke_contract_function",
      params: {
        invoke_contract: JSON.stringify(getInvokeValue()),
      },
      source_account: "",
    });

    router.push(Routes.BUILD_TRANSACTION);
  };

  const getXdrToSimulate = async () => {
    reset();

    try {
      // Use wallet public key if connected, otherwise use placeholder for simulation
      const sourceAccount =
        walletKit?.publicKey || SIMULATION_PLACEHOLDER_SOURCE;

      let sequenceNumber = walletKit?.publicKey ? "0" : "1";

      // Only fetch sequence number if wallet is connected
      if (walletKit?.publicKey) {
        const sequenceResult = await fetchSequenceNumber();

        if (!sequenceResult?.data || sequenceNumberError) {
          const errorMessage =
            sequenceNumberError ||
            "Failed to fetch sequence number. Please try again.";

          throw errorMessage;
        }

        sequenceNumber = sequenceResult?.data || sequenceNumberData || "0";
      }

      trackEvent(
        TrackingEvent.SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SIMULATE,
        {
          funcName: formValue.function_name,
        },
      );

      const txnParams: TransactionBuildParams = {
        source_account: sourceAccount,
        fee: BASE_FEE,
        seq_num: sequenceNumber,
        cond: {
          time: {
            min_time: "0",
            max_time: "0",
          },
        },
        memo: {},
      };

      const invokeValue = getInvokeValue();

      const sorobanOperation = {
        operation_type: "invoke_contract_function",
        params: {
          contract_id: invokeValue.contract_id,
          function_name: invokeValue.function_name,
          args: invokeValue.args,
        },
      };

      const { xdr, error } = getTxnToSimulate(
        invokeValue,
        txnParams,
        sorobanOperation,
        network.passphrase,
        dereferencedSchema?.argOrder || [],
        dereferencedSchema?.required || [],
        dereferencedSchema?.properties || {},
      );

      if (xdr) {
        return xdr;
      }

      if (error) {
        setInvokeError({ message: error, methodType: "Get TX to Simulate" });
      }

      return null;
    } catch (error: any) {
      setInvokeError({
        message: error,
        methodType: "Get TX to Simulate",
      });
      return null;
    }
  };

  const handleSimulate = async (xdr: string) => {
    try {
      const [simJsonResponse, simBase64Response] = await Promise.all([
        simulateTx({
          rpcUrl: network.rpcUrl,
          transactionXdr: xdr,
          headers: getNetworkHeaders(network, "rpc"),
          xdrFormat: "json",
        }),
        simulateTx({
          rpcUrl: network.rpcUrl,
          transactionXdr: xdr,
          headers: getNetworkHeaders(network, "rpc"),
          xdrFormat: "base64",
        }),
      ]);

      if (simJsonResponse?.result) {
        setJsonResponse({
          fullResponse: simJsonResponse?.result,
          resultOnly: simJsonResponse?.result?.results,
        });
      }

      if (simBase64Response?.result) {
        setBase64Response({
          fullResponse: simBase64Response?.result,
          resultOnly: simBase64Response?.result?.results,
        });
      }

      // RPC returns simulation failures inside a successful response
      const simError =
        simBase64Response?.error || simBase64Response?.result?.error;

      if (simError) {
        trackEvent(
          TrackingEvent.SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SIMULATE_ERROR,
          {
            funcName: formValue.function_name,
            errorCode: getSimulationErrorCode(simError),
          },
        );
      } else {
        trackEvent(
          TrackingEvent.SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SIMULATE_SUCCESS,
          {
            funcName: formValue.function_name,
          },
        );
      }
    } catch (error: any) {
      trackEvent(
        TrackingEvent.SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SIMULATE_ERROR,
        {
          funcName: formValue.function_name,
          errorCode: getSimulationErrorCode(error),
        },
      );

      setInvokeError({
        message: error?.message || "Failed to simulate transaction",
        methodType: "Simulate",
      });
    }
  };

  const handleAssembleTx = async (xdr: string) => {
    if (!xdr) {
      return null;
    }

    try {
      const assembleResult = await assembleTx({
        transactionXdr: xdr,
        networkPassphrase: network.passphrase,
        simulatedTx: simulateTxData.result,
      });

      return assembleResult;
    } catch (error: any) {
      setInvokeError({
        message: error?.result?.message || "Failed to prepare transaction",
        methodType: "Prepare",
      });
      return null;
    }
  };

  const handleSubmit = async (xdr: string) => {
    if (!xdr) {
      setInvokeError({
        message: "No transaction data available to sign",
        methodType: "Submit",
      });
      return;
    }

    resetSimulateState();
    resetSubmitState();

    trackEvent(TrackingEvent.SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SUBMIT, {
      funcName: formValue.function_name,
    });

    try {
      const signedTxXdr = await signTx(xdr);

      if (!signedTxXdr) {
        throw new Error(
          "Transaction signing failed - no signed transaction received",
        );
      }

      submitRpc({
        rpcUrl: network.rpcUrl,
        transactionXdr: signedTxXdr,
        networkPassphrase: network.passphrase,
        headers: getNetworkHeaders(network, "rpc"),
      });
    } catch (error: any) {
      setInvokeError({
        message: error?.message || "Failed to sign transaction",
        methodType: "Submit",
      });
    }
  };

  const reset = () => {
    setInvokeError(null);
    resetSimulateState();
    resetSubmitState();
    resetAssembleTx();

    setJsonResponse(null);
    setBase64Response(null);
  };

  const renderTitle = (name: string, description?: string) => (
    <>
      <Box gap="sm" direction="row">
        <Text size="sm" as="div" weight="bold">
          {name}
        </Text>
        {renderReadWriteBadge(isWriteFn)}
      </Box>
      {description ? (
        <Textarea
          id={`invoke-contract-description-${name}`}
          fieldSize="md"
          disabled
          rows={description.length > 100 ? 7 : 1}
          value={description}
          spellCheck="false"
        >
          {description}
        </Textarea>
      ) : null}
    </>
  );

  const renderReadWriteBadge = (isWriteFn: boolean | undefined) => {
    if (isWriteFn === undefined) return null;

    const badge = (
      <button
        ref={buttonRef}
        className="ContractInfo__badgeButton"
        onClick={() => {
          setIsBadgeTooltipVisible(!isBadgeTooltipVisible);
        }}
        type="button"
      >
        <Badge
          icon={isWriteFn ? <Icon.Pencil01 /> : <Icon.Eye />}
          variant={isWriteFn ? "secondary" : "success"}
          iconPosition="left"
        >
          {isWriteFn ? "Write" : "Read"}
        </Badge>
      </button>
    );

    return !isWriteFn ? (
      <div style={{ cursor: "pointer" }}>
        <Tooltip
          isVisible={isBadgeTooltipVisible}
          isContrast
          title="Read Only"
          placement="right-end"
          triggerEl={badge}
        >
          {`When a transaction doesn't change the state of the contract, it is
               considered a read operation. \nIn this scenario, it is not
               necessary to submit the transaction to the network, as it does not
               modify any data. \nYou can simply simulate the transaction to see
               the results without incurring any costs.`}
        </Tooltip>
      </div>
    ) : (
      badge
    );
  };

  const renderSchema = () => {
    if (!contractSpec || !dereferencedSchema) {
      return null;
    }

    return (
      <Box gap="md">
        {renderTitle(funcName, dereferencedSchema?.description)}
        {formValue.contract_id &&
          formValue.function_name &&
          dereferencedSchema && (
            <JsonSchemaRenderer
              formError={formError}
              setFormError={setFormError}
              name={funcName}
              schema={dereferencedSchema as JSONSchema7}
              onChange={handleChange}
              parsedSorobanOperation={formValue}
            />
          )}
      </Box>
    );
  };

  const renderResponse = () => {
    if (jsonResponse?.fullResponse || base64Response?.fullResponse) {
      return (
        <SimulatedResponse
          xdrFormat={xdrFormat}
          result={xdrFormat === "json" ? jsonResponse : base64Response}
          isFullResponseEnabled={isFullResponseEnabled}
          onFullResponseChange={setIsFullResponseEnabled}
          funcName={funcName}
          onLanguageChange={(id) => {
            const selectedValue = id === "xdr" ? "base64" : "json";

            setXdrFormat(selectedValue);
            trackEvent(
              TrackingEvent.SMART_CONTRACTS_EXPLORER_INVOKE_CONTRACT_SELECTED_XDR_FORMAT,
              {
                xdrFormat: selectedValue,
              },
            );
          }}
        />
      );
    }
    return null;
  };

  const renderSuccess = () => {
    if (isSubmitRpcSuccess && submitRpcResponse && network.id) {
      return (
        <div ref={responseSuccessEl}>
          <TransactionSuccessCard
            response={submitRpcResponse}
            network={network.id}
            isBlockExplorerEnabled={IS_BLOCK_EXPLORER_ENABLED}
          />
        </div>
      );
    }

    return null;
  };

  const renderError = () => {
    if (submitRpcError) {
      return (
        <div ref={responseErrorEl}>
          <RpcErrorResponse error={submitRpcError} />
        </div>
      );
    }

    if (invokeError?.message) {
      return (
        <div ref={responseErrorEl}>
          <ErrorText
            errorMessage={`${invokeError.methodType}: ${invokeError.message}`}
            size="sm"
          />
        </div>
      );
    }

    return null;
  };

  /*
    isSubmitDisabled is true if:
    - there is an invoke error from simulation or signing
    - there is a submit rpc error
    - the transaction is simulating
    - the wallet is not connected
    - there are form validation errors
    - the transaction data from simulation is not available (needed to submit)
  */

  const simulatedResultResponse =
    simulateTxData?.result?.transactionData ||
    simulateTxData?.result?.transactionDataJson;

  const isSimulationDisabled = () => {
    // Optional (Option<T>) args are not in the schema's required list and can
    // be left empty; only missing required args block simulation.
    const hasMissingRequiredArgs = (dereferencedSchema?.required ?? []).some(
      (field) => isEmptyArgValue(formValue.args[field]),
    );

    return !dereferencedSchema || !hasNoFormErrors || hasMissingRequiredArgs;
  };

  const isAnotherSigningMethod = signingMethod === "another";

  // When redirecting to /transaction/build, only form validity is required:
  // simulation, wallet connection, and prior submit errors don't apply.
  const isSubmitDisabled = isAnotherSigningMethod
    ? isSimulationDisabled()
    : !!invokeError?.message ||
      isSubmitRpcError ||
      isSimulating ||
      !walletKit?.publicKey ||
      !hasNoFormErrors ||
      !simulatedResultResponse;

  return (
    <Card>
      <Box gap="md">
        {renderSchema()}

        <Box gap="sm" direction="row" align="end" justify="end" wrap="wrap">
          <Button
            size="md"
            variant="tertiary"
            disabled={isSimulationDisabled()}
            isLoading={isSimulating}
            onClick={async () => {
              const xdr = await getXdrToSimulate();

              if (xdr) {
                await handleSimulate(xdr);
              }
            }}
          >
            Simulate
          </Button>

          <Button
            size="md"
            variant="secondary"
            icon={isAnotherSigningMethod ? <Icon.ArrowRight /> : null}
            isLoading={
              isAnotherSigningMethod
                ? false
                : isExtensionLoading || isSubmitRpcPending
            }
            disabled={isSubmitDisabled}
            onClick={
              isAnotherSigningMethod
                ? handleRedirectToBuildFlow
                : handleSimulateAndSubmit
            }
          >
            {isAnotherSigningMethod ? "Build transaction" : "Simulate & submit"}
          </Button>
        </Box>

        <>{renderResponse()}</>
        <>{renderSuccess()}</>
        <>{renderError()}</>
      </Box>
    </Card>
  );
};

export const FullResponseToggle = ({
  isChecked,
  onChange,
  id,
}: {
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
  id: string;
}) => {
  return (
    <Box gap="sm" direction="row" align="center">
      <Label htmlFor="full-response-toggle" size="sm">
        Show full response
      </Label>
      <Toggle
        id={`full-response-toggle-${id}`}
        fieldSize="sm"
        title="Show full response"
        onChange={() => {
          const newValue = !isChecked;

          onChange(newValue);
        }}
        checked={isChecked}
      />
    </Box>
  );
};

export const SimulatedResponse = ({
  result,
  isFullResponseEnabled = false,
  onFullResponseChange,
  funcName,
  xdrFormat,
  onLanguageChange,
}: {
  result: SimulatedResponseType | null;
  isFullResponseEnabled: boolean;
  onFullResponseChange: (isChecked: boolean) => void;
  funcName: string;
  xdrFormat: XdrFormatType;
  onLanguageChange: (format: string) => void;
}) => {
  if (!result) {
    return null;
  }

  const hasSimulationError = Api.isSimulationError(result.fullResponse);

  const json =
    isFullResponseEnabled || hasSimulationError
      ? result.fullResponse
      : (result?.resultOnly && { results: result?.resultOnly }) || {};

  // Map xdrFormat to SupportedLanguage ("base64" -> "xdr")
  const selectedLanguage: SupportedLanguage =
    xdrFormat === "base64" ? "xdr" : (xdrFormat as SupportedLanguage);

  return (
    <Box gap="md">
      <div data-testid="invoke-contract-simulate-tx-response">
        <CodeEditor
          title="Simulated result"
          languages={["json", "xdr"]}
          onLanguageChange={onLanguageChange}
          selectedLanguage={selectedLanguage}
          customEl={
            <FullResponseToggle
              isChecked={isFullResponseEnabled}
              onChange={onFullResponseChange}
              id={funcName}
            />
          }
          key={`code-editor-${isFullResponseEnabled}`}
          isAutoHeight={!isFullResponseEnabled}
          value={JSON.stringify(json, null, 2)}
          maxHeightInRem="20"
        />
      </div>
    </Box>
  );
};
