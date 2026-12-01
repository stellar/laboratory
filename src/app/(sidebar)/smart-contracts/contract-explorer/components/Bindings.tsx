import { useState } from "react";
import {
  Button,
  Icon,
  Input,
  Loader,
  Notification,
  Select,
} from "@stellar/design-system";

import { Box } from "@/components/layout/Box";
import { CodeEditor } from "@/components/CodeEditor";
import { ErrorText } from "@/components/ErrorText";
import { SdsLink } from "@/components/SdsLink";

import { downloadFile } from "@/helpers/downloadFile";
import {
  generateBindings,
  toPackageName,
  BindingsResult,
  zipBindings,
} from "@/helpers/generateBindings";

const DEFAULT_CONTRACT_NAME = "my-contract";

/**
 * Generates the bindings, catching errors so the component can render them.
 *
 * @param params.wasmBinary - Contract Wasm (ignored for SAC)
 * @param params.isSacType - Whether the contract is a Stellar Asset Contract
 * @param params.packageName - Kebab-case package name
 * @returns Generated bindings, an error message, or `null` when there is no
 * Wasm to generate from
 */
const getBindingsResult = ({
  wasmBinary,
  isSacType,
  packageName,
}: {
  wasmBinary: Uint8Array | null | undefined;
  isSacType: boolean | undefined;
  packageName: string;
}): BindingsResult | { error: string } | null => {
  if (!isSacType && !wasmBinary) {
    return null;
  }

  try {
    return generateBindings({
      wasmBinary,
      isSacType,
      contractName: packageName,
    });
  } catch (e) {
    return {
      error: `Couldn’t generate bindings: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
};

/**
 * Generates a typed TypeScript client package for the loaded contract in the
 * browser (same output as `stellar contract bindings typescript`), with a
 * per-file viewer and a ZIP download.
 */
export const Bindings = ({
  wasmBinary,
  isWasmBinaryLoading,
  wasmBinaryError,
  isSacType,
}: {
  wasmBinary: Uint8Array | null | undefined;
  isWasmBinaryLoading: boolean;
  wasmBinaryError: Error | null;
  isSacType: boolean | undefined;
}) => {
  const [contractNameInput, setContractNameInput] = useState(
    isSacType ? "stellar-asset-contract" : DEFAULT_CONTRACT_NAME,
  );
  const [selectedPath, setSelectedPath] = useState("src/client.ts");
  const [zipError, setZipError] = useState("");

  const packageName = toPackageName(contractNameInput) || DEFAULT_CONTRACT_NAME;

  const result = getBindingsResult({
    wasmBinary,
    isSacType,
    packageName,
  });

  if (!isSacType && isWasmBinaryLoading) {
    return (
      <Box gap="sm" direction="row" justify="center">
        <Loader />
      </Box>
    );
  }

  if (!isSacType && wasmBinaryError) {
    return (
      <Notification variant="error" title="There was an error">
        <ErrorText errorMessage={wasmBinaryError.message} size="sm" />
      </Notification>
    );
  }

  if (!result) {
    return (
      <Notification variant="error" title="Contract Wasm is not available">
        TypeScript bindings are generated from the contract’s Wasm, which
        couldn’t be loaded.
      </Notification>
    );
  }

  if ("error" in result) {
    return (
      <Notification variant="error" title="There was an error">
        <ErrorText errorMessage={result.error} size="sm" />
      </Notification>
    );
  }

  const { files, diagnostics } = result;
  const selectedFile = files.find((f) => f.path === selectedPath) ?? files[0];

  const handleDownloadZip = () => {
    setZipError("");

    try {
      const zipBytes = zipBindings({ files, packageName });

      downloadFile({
        value: zipBytes,
        fileType: "application/zip",
        fileName: packageName,
        fileExtension: "zip",
      });
    } catch (e) {
      setZipError(
        `Couldn’t create ZIP file: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  };

  return (
    <Box gap="md">
      <Notification variant="success" title="TypeScript bindings">
        A fully typed npm package for this contract, generated in your browser
        using{" "}
        <SdsLink href="https://stellar.github.io/js-stellar-sdk/reference/contracts-bindings/">
          the Stellar SDK’s BindingGenerator
        </SdsLink>
        .
      </Notification>

      <Box gap="md" direction="row" wrap="wrap" justify="end">
        <Input
          id="bindings-contract-name"
          fieldSize="md"
          label="Package name"
          value={contractNameInput}
          onChange={(e) => setContractNameInput(e.target.value)}
        />

        <Button
          variant="tertiary"
          size="sm"
          icon={<Icon.Download01 />}
          iconPosition="left"
          onClick={handleDownloadZip}
        >
          Download ZIP
        </Button>
      </Box>

      {zipError ? (
        <Box gap="md" direction="row" justify="end">
          <ErrorText errorMessage={zipError} size="sm" />
        </Box>
      ) : null}

      {diagnostics.length > 0 ? (
        <Notification variant="warning" title="Event name collisions">
          <Box gap="xs">
            {diagnostics.map((d) => (
              <div key={`${d.rawName}-${d.occurrence}`}>
                Event <code>{d.rawName}</code> ({d.occurrence + 1} of{" "}
                {d.declarations}) generated as <code>{d.interfaceName}</code> /{" "}
                <code>{d.filterMethodName}</code>
                {d.interfaceRenamed || d.filterMethodRenamed
                  ? " (renamed to avoid a collision)"
                  : ""}
              </div>
            ))}
          </Box>
        </Notification>
      ) : null}

      <CodeEditor
        title={selectedFile.path}
        value={selectedFile.content}
        selectedLanguage={selectedFile.language}
        heightInRem="40"
        customEl={
          <Select
            id="bindings-file"
            fieldSize="sm"
            value={selectedFile.path}
            onChange={(e) => setSelectedPath(e.target.value)}
          >
            {files.map((f) => (
              <option key={f.path} value={f.path}>
                {f.path}
              </option>
            ))}
          </Select>
        }
      />
    </Box>
  );
};
