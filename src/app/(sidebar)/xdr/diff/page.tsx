"use client";

import { useEffect, useMemo, useState } from "react";
import { Text, Button, Icon } from "@stellar/design-system";
import { DiffEditor } from "@monaco-editor/react";

import { Box } from "@/components/layout/Box";
import { XdrPicker } from "@/components/FormElements/XdrPicker";
import { XdrTypeSelect } from "@/components/XdrTypeSelect";
import { PageCard } from "@/components/layout/PageCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { ErrorText } from "@/components/ErrorText";
import { CopyJsonPayloadButton } from "@/components/CopyJsonPayloadButton";

import { prettifyJsonString } from "@/helpers/prettifyJsonString";
import { decodeXdr } from "@/helpers/decodeXdr";
import { getSignerChangeLines } from "@/helpers/signerChanges";

import { useIsXdrInit } from "@/hooks/useIsXdrInit";
import { useStore } from "@/store/useStore";
import { trackEvent, TrackingEvent } from "@/metrics/tracking";
import { XDR_TYPE_TRANSACTION_ENVELOPE } from "@/constants/settings";

import "@/components/CodeEditor/styles.scss";
import "./styles.scss";

export default function DiffXdr() {
  const { theme } = useStore();
  const isXdrInit = useIsXdrInit();

  const [isExpanded, setIsExpanded] = useState(false);

  const [xdrOne, setXdrOne] = useState("");
  const [jsonOne, setJsonOne] = useState("");
  const [jsonOneError, setJsonOneError] = useState("");

  const [xdrTwo, setXdrTwo] = useState("");
  const [jsonTwo, setJsonTwo] = useState("");
  const [jsonTwoError, setJsonTwoError] = useState("");

  const [xdrType, setXdrType] = useState(XDR_TYPE_TRANSACTION_ENVELOPE);

  // The signer and threshold changes between the two transactions, in plain
  // language. A raw JSON diff doesn't make it obvious that a signer was
  // removed or that a threshold didn't change.
  const signerChanges = useMemo(() => {
    if (!jsonOne || !jsonTwo) {
      return [];
    }

    try {
      return getSignerChangeLines(JSON.parse(jsonOne), JSON.parse(jsonTwo));
    } catch {
      return [];
    }
  }, [jsonOne, jsonTwo]);

  const ERROR_MESSAGE_NOTE = "Make sure the XDR value and type are valid.";
  const DEFAULT_JSON_ONE = JSON.stringify(
    { value: "Original XDR JSON" },
    null,
    2,
  );
  const DEFAULT_JSON_TWO = JSON.stringify(
    { value: "Changed XDR JSON" },
    null,
    2,
  );

  useEffect(() => {
    if (isXdrInit && xdrOne && xdrType) {
      const xdrJsonDecodedOne = decodeXdr({
        xdrType,
        xdrBlob: xdrOne,
        isReady: isXdrInit,
        customErrorMessage: ERROR_MESSAGE_NOTE,
      });

      if (xdrJsonDecodedOne?.jsonString) {
        setJsonOne(xdrJsonDecodedOne.jsonString);
        setJsonOneError("");
      }

      if (xdrJsonDecodedOne?.error) {
        setJsonOneError(xdrJsonDecodedOne.error);
        setJsonOne("");

        trackEvent(TrackingEvent.XDR_DIFF_ERROR, {
          xdrType,
          errorType: "json",
          xdr: "one",
        });
      }
    } else {
      setJsonOneError("");
      setJsonOne("");
    }
  }, [xdrOne, xdrType, isXdrInit]);

  useEffect(() => {
    if (jsonOne && xdrTwo) {
      const xdrJsonDecodedTwo = decodeXdr({
        xdrType,
        xdrBlob: xdrTwo,
        isReady: isXdrInit,
        customErrorMessage: ERROR_MESSAGE_NOTE,
      });

      if (xdrJsonDecodedTwo?.jsonString) {
        setJsonTwo(xdrJsonDecodedTwo.jsonString);
        setJsonTwoError("");
      }

      if (xdrJsonDecodedTwo?.error) {
        setJsonTwoError(xdrJsonDecodedTwo.error);
        setJsonTwo("");

        trackEvent(TrackingEvent.XDR_DIFF_ERROR, {
          xdrType,
          errorType: "json",
          xdr: "two",
        });
      }
    } else {
      setJsonTwoError("");
      setJsonTwo("");
    }
  }, [isXdrInit, jsonOne, xdrTwo, xdrType]);

  useEffect(() => {
    if (jsonOne && jsonTwo) {
      trackEvent(TrackingEvent.XDR_DIFF_SUCCESS, {
        xdrType,
      });
    }
  }, [jsonOne, jsonTwo, xdrType]);

  return (
    <Box gap="md">
      <PageHeader heading="Diff XDRs" />
      <Text as="div" size="sm">
        Enter two Base-64 encoded XDRs to compare their JSON.
      </Text>
      <PageCard>
        <Box gap="lg" direction="row">
          <XdrPicker
            id="diff-xdr-one"
            label="Original XDR"
            value={xdrOne}
            hasCopyButton
            onChange={(e) => {
              setXdrOne(e.target.value);
            }}
          />

          <XdrPicker
            id="diff-xdr-two"
            label="Changed XDR"
            value={xdrTwo}
            hasCopyButton
            onChange={(e) => {
              setXdrTwo(e.target.value);
            }}
            disabled={!jsonOne}
          />
        </Box>

        <XdrTypeSelect
          xdrType={xdrType}
          xdrBlob={xdrOne}
          onUpdateXdrType={(type) => {
            setXdrType(type);
          }}
        />

        <Box gap="lg" direction="row" align="center" justify="end">
          <Button
            size="md"
            variant="error"
            icon={<Icon.RefreshCw01 />}
            onClick={() => {
              setXdrOne("");
              setXdrTwo("");

              trackEvent(TrackingEvent.XDR_DIFF_CLEAR);
            }}
            disabled={!(xdrOne || xdrTwo)}
          >
            Clear XDR
          </Button>
        </Box>

        {jsonOneError || jsonTwoError ? (
          <Box gap="xs">
            {jsonOneError ? (
              <ErrorText
                errorMessage={`Original XDR error: ${jsonOneError}`}
                size="sm"
              />
            ) : null}

            {jsonTwoError ? (
              <ErrorText
                errorMessage={`Changed XDR error: ${jsonTwoError}`}
                size="sm"
              />
            ) : null}
          </Box>
        ) : null}

        {signerChanges.length > 0 ? (
          <Box
            gap="xs"
            addlClassName="DiffXdr__signerChanges"
            data-testid="diff-xdr-signer-changes"
          >
            <Text as="h3" size="sm" weight="medium">
              Signer and threshold changes
            </Text>

            {signerChanges.map((change) => (
              <Text as="div" size="xs" key={change}>
                {change}
              </Text>
            ))}
          </Box>
        ) : null}

        <div
          className={`CodeEditor ${isExpanded ? "CodeEditor--expanded" : ""}`}
          data-testid="diff-xdr-editor"
        >
          <div className="CodeEditor__header">
            {/* Title */}
            <div className="CodeEditor__header__title">Diff in JSON</div>

            {/* Actions */}
            <Box
              gap="xs"
              direction="row"
              align="center"
              justify="end"
              addlClassName="CodeEditor__actions"
            >
              <Button
                variant="tertiary"
                size="sm"
                icon={isExpanded ? <Icon.X /> : <Icon.Expand06 />}
                title={isExpanded ? "Close" : "Expand"}
                onClick={(e) => {
                  e.preventDefault();
                  setIsExpanded(!isExpanded);
                }}
              ></Button>
            </Box>
          </div>

          {/* Content / editor */}
          <div
            className="CodeEditor__content"
            // Container must have a set height (43 px header height)
            style={{ height: `calc(100% - 43px)` }}
          >
            <DiffEditor
              language="json"
              original={prettifyJsonString(jsonOne || DEFAULT_JSON_ONE)}
              modified={prettifyJsonString(jsonTwo || DEFAULT_JSON_TWO)}
              keepCurrentModifiedModel={true}
              keepCurrentOriginalModel={true}
              options={{
                minimap: { enabled: false },
                readOnly: true,
                scrollBeyondLastLine: false,
                padding: { top: 8, bottom: 8 },
                wordWrap: "off",
              }}
              theme={theme === "sds-theme-light" ? "light" : "vs-dark"}
            />
          </div>
        </div>

        <Box gap="md" direction="row" align="center" justify="space-between">
          <CopyJsonPayloadButton
            label="Copy Original JSON"
            jsonString={prettifyJsonString(jsonOne)}
            isDisabled={!jsonOne}
          />
          <CopyJsonPayloadButton
            label="Copy Changed JSON"
            jsonString={prettifyJsonString(jsonTwo)}
            isDisabled={!jsonTwo}
          />
        </Box>
      </PageCard>
    </Box>
  );
}
