"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button, Card, Icon } from "@stellar/design-system";

import { useStore } from "@/store/useStore";

import {
  SETTINGS_SUBMIT_METHOD,
  XDR_TYPE_TRANSACTION_ENVELOPE,
} from "@/constants/settings";
import { Routes } from "@/constants/routes";

import { useSubmitRpcTx } from "@/query/useSubmitRpcTx";
import { useSubmitHorizonTx } from "@/query/useSubmitHorizonTx";

import { Box } from "@/components/layout/Box";
import { XdrPicker } from "@/components/FormElements/XdrPicker";
import { TransactionHashReadOnlyField } from "@/components/TransactionHashReadOnlyField";
import { ValidationResponseCard } from "@/components/ValidationResponseCard";
import { TxResponse } from "@/components/TxResponse";
import {
  RpcErrorResponse,
  HorizonErrorResponse,
} from "@/components/TxErrorResponse";
import { XdrLink } from "@/components/XdrLink";
import { TxHashLink } from "@/components/TxHashLink";
import { PrettyJsonTransaction } from "@/components/PrettyJsonTransaction";

import { getNetworkHeaders } from "@/helpers/getNetworkHeaders";
import { getBlockExplorerLink } from "@/helpers/getBlockExplorerLink";
import { openUrl } from "@/helpers/openUrl";
import { delayedAction } from "@/helpers/delayedAction";
import { localStorageSettings } from "@/helpers/localStorageSettings";
import * as StellarXdr from "@/helpers/StellarXdr";
import { buildEndpointHref } from "@/helpers/buildEndpointHref";
import { parseToLosslessJson } from "@/helpers/parseToLosslessJson";

import { useScrollIntoView } from "@/hooks/useScrollIntoView";

import { trackEvent, TrackingEvent } from "@/metrics/tracking";
import {
  getSubmitHorizonErrorCode,
  getSubmitRpcErrorCode,
} from "@/metrics/errorCodes";

import { TransactionStepHeader } from "./TransactionStepHeader";

const SUBMIT_OPTIONS = [
  {
    id: "rpc",
    title: "via RPC",
    description:
      "Submit the transaction via the Stellar RPC. Supports simulating Soroban invocations and all other transaction types.",
    note: "Not selectable because no RPC URL is configured",
  },
  {
    id: "horizon",
    title: "via Horizon",
    description:
      "Submit the transaction via the Horizon API. Does not support Soroban transactions that need simulating.",
  },
];

interface SubmitStepContentProps {
  xdrBlob: string;
  /** When true, forces RPC as the default submit method when RPC is available. */
  isSoroban?: boolean;
  xdrPickerDisabled?: boolean;
  onReset: () => void;
  /** Called with the stringified submit response on success. */
  onSuccess?: (result: string) => void;
}

/**
 * Submit step content shared by the build and fee-bump flows.
 *
 * Displays the transaction XDR alongside its hash and decoded JSON, then
 * submits via RPC or Horizon. On success, calls `onSuccess` with the
 * stringified response. On clear, calls `onReset`.
 *
 * @param xdrBlob - Base-64 encoded transaction envelope XDR to submit
 * @param isSoroban - Forces RPC as the default method when RPC is available
 * @param xdrPickerDisabled - Disables the XDR picker input (fee-bump flow)
 * @param onReset - Callback to reset the parent flow
 * @param onSuccess - Called with stringified response once submitted successfully
 */
export const SubmitStepContent = ({
  xdrBlob,
  isSoroban = false,
  xdrPickerDisabled = false,
  onReset,
  onSuccess,
}: SubmitStepContentProps) => {
  const { network } = useStore();

  const [submitMethod, setSubmitMethod] = useState<"horizon" | "rpc" | string>(
    "",
  );
  const [isDropdownActive, setIsDropdownActive] = useState(false);
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const responseSuccessEl = useRef<HTMLDivElement | null>(null);
  const responseErrorEl = useRef<HTMLDivElement | null>(null);

  const {
    data: submitRpcResponse,
    mutate: submitRpc,
    error: submitRpcError,
    isPending: isSubmitRpcPending,
    isSuccess: isSubmitRpcSuccess,
    reset: resetSubmitRpc,
  } = useSubmitRpcTx();

  const {
    data: submitHorizonResponse,
    mutate: submitHorizon,
    error: submitHorizonError,
    isPending: isSubmitHorizonPending,
    isSuccess: isSubmitHorizonSuccess,
    reset: resetSubmitHorizon,
  } = useSubmitHorizonTx();

  const isRpcAvailable = Boolean(network.rpcUrl);
  const isSubmitInProgress = isSubmitRpcPending || isSubmitHorizonPending;

  const IS_BLOCK_EXPLORER_ENABLED =
    network.id === "testnet" || network.id === "mainnet";

  const isSuccess = Boolean(
    (isSubmitRpcSuccess && submitRpcResponse) ||
      (isSubmitHorizonSuccess && submitHorizonResponse),
  );

  // Decode XDR to JSON for the transaction envelope display
  const getXdrJson = useCallback(() => {
    if (!xdrBlob) return null;

    try {
      const jsonString = StellarXdr.decode(
        XDR_TYPE_TRANSACTION_ENVELOPE,
        xdrBlob,
      );
      return {
        jsonString: JSON.stringify(JSON.parse(jsonString), null, 2),
        jsonObject: parseToLosslessJson(jsonString),
        error: "",
      };
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (e) {
      return {
        jsonString: "",
        jsonObject: null,
        error: "Unable to decode XDR",
      };
    }
  }, [xdrBlob]);

  const [xdrJson, setXdrJson] = useState<{
    jsonString: string;
    jsonObject: Record<string, unknown> | null;
    error: string;
  } | null>(null);

  // Initialize XDR decoding
  useEffect(() => {
    const init = async () => {
      await StellarXdr.initialize();
      setXdrJson(getXdrJson());
    };
    init();
  }, [getXdrJson]);

  // Set default submit method — force RPC for Soroban operations since
  // Horizon doesn't support them.
  useEffect(() => {
    if (isSoroban && isRpcAvailable) {
      setSubmitMethod("rpc");
      return;
    }

    const localStorageMethod = localStorageSettings.get(SETTINGS_SUBMIT_METHOD);
    setSubmitMethod(localStorageMethod || "horizon");
  }, [isRpcAvailable, isSoroban]);

  const isError = Boolean(submitRpcError || submitHorizonError);

  // Scroll to success/error response
  useScrollIntoView(isSuccess, responseSuccessEl);
  useScrollIntoView(isError, responseErrorEl);

  // Track submit events
  useEffect(() => {
    if (isSubmitRpcSuccess) {
      trackEvent(TrackingEvent.TRANSACTION_SUBMIT_SUCCESS, { method: "rpc" });
    }

    if (submitRpcError) {
      trackEvent(TrackingEvent.TRANSACTION_SUBMIT_ERROR, {
        method: "rpc",
        errorCode: getSubmitRpcErrorCode(submitRpcError),
      });
    }
  }, [isSubmitRpcSuccess, submitRpcError]);

  useEffect(() => {
    if (isSubmitHorizonSuccess) {
      trackEvent(TrackingEvent.TRANSACTION_SUBMIT_SUCCESS, {
        method: "horizon",
      });
    }

    if (submitHorizonError) {
      trackEvent(TrackingEvent.TRANSACTION_SUBMIT_ERROR, {
        method: "horizon",
        errorCode: getSubmitHorizonErrorCode(submitHorizonError),
      });
    }
  }, [isSubmitHorizonSuccess, submitHorizonError]);

  useEffect(() => {
    if (isSubmitRpcSuccess && submitRpcResponse) {
      onSuccess?.(JSON.stringify(submitRpcResponse));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSubmitRpcSuccess, submitRpcResponse]);

  useEffect(() => {
    if (isSubmitHorizonSuccess && submitHorizonResponse) {
      onSuccess?.(JSON.stringify(submitHorizonResponse));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSubmitHorizonSuccess, submitHorizonResponse]);

  // Close dropdown when clicked outside
  const handleClickOutside = useCallback((event: MouseEvent) => {
    if (dropdownRef?.current?.contains(event.target as Node)) {
      return;
    }
    toggleDropdown(false);
  }, []);

  useLayoutEffect(() => {
    if (isDropdownVisible) {
      document.addEventListener("pointerup", handleClickOutside);
    } else {
      document.removeEventListener("pointerup", handleClickOutside);
    }

    return () => {
      document.removeEventListener("pointerup", handleClickOutside);
    };
  }, [isDropdownVisible, handleClickOutside]);

  const toggleDropdown = (show: boolean) => {
    const delay = 100;

    if (show) {
      setIsDropdownActive(true);
      delayedAction({
        action: () => {
          setIsDropdownVisible(true);
        },
        delay,
      });
    } else {
      setIsDropdownVisible(false);
      delayedAction({
        action: () => {
          setIsDropdownActive(false);
        },
        delay,
      });
    }
  };

  const resetSubmitState = () => {
    if (submitRpcError || submitRpcResponse) {
      resetSubmitRpc();
    }
    if (submitHorizonError || submitHorizonResponse) {
      resetSubmitHorizon();
    }
  };

  const handleSubmit = () => {
    resetSubmitState();

    delayedAction({
      action: () => {
        if (submitMethod === "rpc") {
          submitRpc({
            rpcUrl: network.rpcUrl,
            transactionXdr: xdrBlob,
            networkPassphrase: network.passphrase,
            headers: getNetworkHeaders(network, submitMethod),
          });
        } else if (submitMethod === "horizon") {
          submitHorizon({
            horizonUrl: network.horizonUrl,
            transactionXdr: xdrBlob,
            networkPassphrase: network.passphrase,
            headers: getNetworkHeaders(network, submitMethod),
          });
        }
      },
      delay: 300,
    });
  };

  const getButtonLabel = () => {
    return (
      SUBMIT_OPTIONS.find((s) => s.id === submitMethod)?.title ||
      "Select submit method"
    );
  };

  const isSubmitDisabled = !submitMethod || !xdrBlob;

  const renderSuccess = () => {
    if (isSubmitRpcSuccess && submitRpcResponse && network.id) {
      return (
        <div ref={responseSuccessEl}>
          <ValidationResponseCard
            variant="success"
            title="Transaction submitted!"
            subtitle={`Transaction successfully submitted with ${submitRpcResponse.operationCount} operation(s)`}
            footerLeftEl={
              <Button
                size="md"
                variant="secondary"
                icon={<Icon.ArrowUpRight />}
                onClick={() => {
                  const href = buildEndpointHref(Routes.TRANSACTION_DASHBOARD, {
                    transactionHash: submitRpcResponse.hash,
                  });
                  // openUrl's sanitizeUrl breaks the encoding which prevents the
                  // dashboard page from parsing the hash out of the URL
                  window.open(
                    `${window.location.origin}${href}`,
                    "_blank",
                    "noopener,noreferrer",
                  );
                }}
              >
                View in transaction dashboard
              </Button>
            }
            footerRightEl={
              IS_BLOCK_EXPLORER_ENABLED ? (
                <>
                  <Button
                    size="md"
                    variant="tertiary"
                    icon={<Icon.LinkExternal01 />}
                    iconPosition="right"
                    onClick={() => {
                      const BLOCK_EXPLORER_LINK =
                        getBlockExplorerLink("stellar.expert")[network.id];
                      openUrl(
                        `${BLOCK_EXPLORER_LINK}/tx/${submitRpcResponse.hash}`,
                      );
                    }}
                  >
                    View on Stellar.Expert
                  </Button>
                  <Button
                    size="md"
                    variant="tertiary"
                    icon={<Icon.LinkExternal01 />}
                    iconPosition="right"
                    onClick={() => {
                      const BLOCK_EXPLORER_LINK =
                        getBlockExplorerLink("stellarchain.io")[network.id];
                      openUrl(
                        `${BLOCK_EXPLORER_LINK}/transactions/${submitRpcResponse.hash}`,
                      );
                    }}
                  >
                    View on Stellarchain.io
                  </Button>
                </>
              ) : null
            }
            response={
              <Box gap="xs">
                <TxResponse
                  label="Hash:"
                  item={<TxHashLink txHash={submitRpcResponse.hash} />}
                />
                <TxResponse
                  label="Ledger number:"
                  value={submitRpcResponse.result.ledger.toString()}
                />
                <TxResponse
                  label="Envelope XDR:"
                  item={
                    <XdrLink
                      xdr={submitRpcResponse.result.envelopeXdr
                        .toXdr("base64")
                        .toString()}
                      type="TransactionEnvelope"
                    />
                  }
                />
                <TxResponse
                  label="Result XDR:"
                  item={
                    <XdrLink
                      xdr={submitRpcResponse.result.resultXdr
                        .toXdr("base64")
                        .toString()}
                      type="TransactionResult"
                    />
                  }
                />
                <TxResponse
                  label="Result Meta XDR:"
                  item={
                    <XdrLink
                      xdr={submitRpcResponse.result.resultMetaXdr
                        .toXdr("base64")
                        .toString()}
                      type="TransactionMeta"
                    />
                  }
                />
                <TxResponse label="Fee:" value={submitRpcResponse.fee} />
              </Box>
            }
          />
        </div>
      );
    }

    if (isSubmitHorizonSuccess && submitHorizonResponse) {
      return (
        <div ref={responseSuccessEl}>
          <ValidationResponseCard
            variant="success"
            title="Transaction submitted!"
            subtitle={`Transaction successfully submitted with ${submitHorizonResponse.operation_count} operation(s)`}
            footerLeftEl={
              <Button
                size="md"
                variant="secondary"
                onClick={() => {
                  const href = buildEndpointHref(Routes.TRANSACTION_DASHBOARD, {
                    transactionHash: submitHorizonResponse.hash,
                  });
                  // openUrl's sanitizeUrl breaks the encoding which prevents the
                  // dashboard page from parsing the hash out of the URL
                  window.open(
                    `${window.location.origin}${href}`,
                    "_blank",
                    "noopener,noreferrer",
                  );
                }}
              >
                View in transaction dashboard
              </Button>
            }
            footerRightEl={
              IS_BLOCK_EXPLORER_ENABLED ? (
                <>
                  <Button
                    size="md"
                    variant="tertiary"
                    icon={<Icon.LinkExternal01 />}
                    iconPosition="right"
                    onClick={() => {
                      const BLOCK_EXPLORER_LINK =
                        getBlockExplorerLink("stellar.expert")[network.id];
                      openUrl(
                        `${BLOCK_EXPLORER_LINK}/tx/${submitHorizonResponse.hash}`,
                      );
                    }}
                  >
                    View on Stellar.Expert
                  </Button>
                  <Button
                    size="md"
                    variant="tertiary"
                    icon={<Icon.LinkExternal01 />}
                    iconPosition="right"
                    onClick={() => {
                      const BLOCK_EXPLORER_LINK =
                        getBlockExplorerLink("stellarchain.io")[network.id];
                      openUrl(
                        `${BLOCK_EXPLORER_LINK}/transactions/${submitHorizonResponse.hash}`,
                      );
                    }}
                  >
                    View on Stellarchain.io
                  </Button>
                </>
              ) : null
            }
            response={
              <Box gap="xs">
                <TxResponse
                  label="Hash:"
                  item={<TxHashLink txHash={submitHorizonResponse.hash} />}
                />
                <TxResponse
                  label="Ledger number:"
                  value={submitHorizonResponse.ledger}
                />
                <TxResponse
                  label="Envelope XDR:"
                  item={
                    <XdrLink
                      xdr={submitHorizonResponse.envelope_xdr}
                      type="TransactionEnvelope"
                    />
                  }
                />
                <TxResponse
                  label="Result XDR:"
                  item={
                    <XdrLink
                      xdr={submitHorizonResponse.result_xdr}
                      type="TransactionResult"
                    />
                  }
                />
                <TxResponse
                  label="Result Meta XDR:"
                  item={
                    <XdrLink
                      xdr={submitHorizonResponse.result_meta_xdr}
                      type="TransactionMeta"
                    />
                  }
                />
                <TxResponse
                  label="Fee charged:"
                  value={submitHorizonResponse.fee_charged}
                />
              </Box>
            }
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

    if (submitHorizonError) {
      return (
        <div ref={responseErrorEl}>
          <HorizonErrorResponse error={submitHorizonError} />
        </div>
      );
    }

    return null;
  };

  return (
    <Box gap="md">
      <TransactionStepHeader
        heading="Submit transaction"
        headingAs="h1"
        onClearAll={() => {
          onReset();
          resetSubmitState();
        }}
        xdr={xdrBlob}
      />

      <Card>
        <Box gap="xl">
          <Box gap="md">
            <XdrPicker
              id="submit-tx-xdr"
              label="Base-64 encoded XDR"
              value={xdrBlob}
              error=""
              readOnly
              disabled={xdrPickerDisabled}
              hasCopyButton
            />

            <TransactionHashReadOnlyField
              xdr={xdrBlob}
              networkPassphrase={network.passphrase}
            />

            <div className="PageBody__content">
              {xdrJson?.jsonObject ? (
                <PrettyJsonTransaction
                  json={xdrJson.jsonObject}
                  xdr={xdrBlob}
                  isCodeWrapped={true}
                />
              ) : null}
            </div>
          </Box>
          <Box gap="sm" direction="row" align="center" justify="left">
            <Button
              disabled={isSubmitDisabled}
              isLoading={isSubmitInProgress}
              size="md"
              variant="secondary"
              onClick={handleSubmit}
            >
              Submit transaction
            </Button>

            <div className="SubmitTx__dropdownContainer">
              <Button
                disabled={isSubmitInProgress}
                size="md"
                variant="tertiary"
                icon={<Icon.ChevronDown />}
                onClick={() => {
                  if (!isDropdownActive) {
                    toggleDropdown(true);
                  }
                }}
              >
                {getButtonLabel()}
              </Button>
              <div
                className="SubmitTx__floater SubmitTx__floater--up Floater__content Floater__content--light"
                data-is-active={isDropdownActive}
                data-is-visible={isDropdownVisible}
                ref={dropdownRef}
                tabIndex={0}
              >
                <div className="SubmitTx__floater__body">
                  {SUBMIT_OPTIONS.map((s) => (
                    <div
                      key={`submit-method-${s.id}`}
                      className="SubmitTx__floater__item"
                      data-is-selected={s.id === submitMethod}
                      data-is-disabled={s.id === "rpc" && !isRpcAvailable}
                      onClick={() => {
                        if (s.id === "rpc" && !isRpcAvailable) {
                          return;
                        }

                        setSubmitMethod(s.id);
                        toggleDropdown(false);
                        resetSubmitState();

                        localStorageSettings.set({
                          key: SETTINGS_SUBMIT_METHOD,
                          value: s.id,
                        });
                      }}
                    >
                      <div className="SubmitTx__floater__item__title">
                        {s.title}
                        {s.id === submitMethod ? <Icon.Check /> : null}
                      </div>
                      <div className="SubmitTx__floater__item__description">
                        {s.description}
                      </div>
                      {s.note && s.id === "rpc" && !isRpcAvailable ? (
                        <div className="SubmitTx__floater__item__warning">
                          {s.note}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Box>
        </Box>
      </Card>

      {renderSuccess()}
      {renderError()}
    </Box>
  );
};
