import { BindingGenerator } from "@stellar/stellar-sdk";
import { strToU8, zipSync } from "fflate";

import { SAC_SPEC } from "@/helpers/sacSpec";

type EventDiagnostic = ReturnType<
  BindingGenerator["generate"]
>["diagnostics"][number];

export type BindingFileLanguage = "typescript" | "json" | "markdown" | "text";

export type BindingFile = {
  path: string;
  content: string;
  language: BindingFileLanguage;
};

export type BindingsResult = {
  files: BindingFile[];
  diagnostics: EventDiagnostic[];
};

/**
 * Turns any string into a kebab-case npm package name.
 *
 * @param name - Raw name entered by the user
 * @returns Kebab-case name, or an empty string if nothing usable is left
 */
export const toPackageName = (name: string): string =>
  name
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/**
 * Generates TypeScript bindings (a typed npm package) for a contract using the
 * SDK’s `BindingGenerator`. Output matches deprecated `stellar contract bindings
 * typescript`. The SAC uses the Lab’s committed SAC spec, because it has no
 * Wasm.
 *
 * @param params.wasmBinary - Contract Wasm (ignored for SAC)
 * @param params.isSacType - Whether the contract is a Stellar Asset Contract
 * @param params.contractName - Package and client name (kebab-case)
 * @returns Generated files in CLI layout plus event-name diagnostics
 * @throws If the Wasm has no valid contract spec
 */
export const generateBindings = ({
  wasmBinary,
  isSacType,
  contractName,
}: {
  wasmBinary: Uint8Array | null | undefined;
  isSacType: boolean | undefined;
  contractName: string;
}): BindingsResult => {
  let generator: BindingGenerator;

  if (isSacType) {
    generator = BindingGenerator.fromSpec(SAC_SPEC);
  } else if (wasmBinary) {
    generator = BindingGenerator.fromWasm(wasmBinary);
  } else {
    throw new Error("Contract Wasm is not available.");
  }

  const generated = generator.generate({ contractName });

  const files: BindingFile[] = [
    { path: "src/index.ts", content: generated.index, language: "typescript" },
    {
      path: "src/client.ts",
      content: generated.client,
      language: "typescript",
    },
    // The CLI skips types.ts when the contract defines no custom types
    ...(generated.types.trim()
      ? [
          {
            path: "src/types.ts",
            content: generated.types,
            language: "typescript" as const,
          },
        ]
      : []),
    { path: "package.json", content: generated.packageJson, language: "json" },
    { path: "tsconfig.json", content: generated.tsConfig, language: "json" },
    { path: "README.md", content: generated.readme, language: "markdown" },
    { path: ".gitignore", content: generated.gitignore, language: "text" },
  ];

  return { files, diagnostics: generated.diagnostics };
};

/**
 * Bundles generated binding files into a ZIP, nested in a folder named after
 * the package.
 *
 * @param params.files - Files from `generateBindings`
 * @param params.packageName - Root folder name inside the ZIP
 * @returns ZIP archive bytes
 */
export const zipBindings = ({
  files,
  packageName,
}: {
  files: BindingFile[];
  packageName: string;
}): Uint8Array =>
  zipSync(
    Object.fromEntries(
      files.map((f) => [`${packageName}/${f.path}`, strToU8(f.content)]),
    ),
  );
