import { strFromU8, unzipSync } from "fflate";

import {
  generateBindings,
  toPackageName,
  zipBindings,
} from "@/helpers/generateBindings";

describe("toPackageName", () => {
  it("converts input to kebab-case", () => {
    expect(toPackageName("My Contract")).toBe("my-contract");
    expect(toPackageName("myToken_v2")).toBe("my-token-v2");
    expect(toPackageName("  --hello--  ")).toBe("hello");
    expect(toPackageName("!!!")).toBe("");
  });
});

describe("generateBindings", () => {
  it("generates the SAC package in the Stellar CLI layout", () => {
    const { files } = generateBindings({
      wasmBinary: null,
      isSacType: true,
      contractName: "stellar-asset-contract",
    });

    const paths = files.map((f) => f.path);

    expect(paths).toEqual(
      expect.arrayContaining([
        "src/index.ts",
        "src/client.ts",
        "package.json",
        "tsconfig.json",
        "README.md",
        ".gitignore",
      ]),
    );

    const client = files.find((f) => f.path === "src/client.ts")!.content;
    expect(client).toContain("transfer");
    expect(
      JSON.parse(files.find((f) => f.path === "package.json")!.content).name,
    ).toBe("stellar-asset-contract");
  });

  it("throws when a non-SAC contract has no Wasm", () => {
    expect(() =>
      generateBindings({
        wasmBinary: null,
        isSacType: false,
        contractName: "x",
      }),
    ).toThrow("Contract Wasm is not available.");
  });
});

describe("zipBindings", () => {
  it("nests files under the package folder", () => {
    const bytes = zipBindings({
      files: [
        { path: "src/index.ts", content: "export {};", language: "typescript" },
      ],
      packageName: "pkg",
    });
    const unzipped = unzipSync(bytes);

    expect(Object.keys(unzipped)).toEqual(["pkg/src/index.ts"]);
    expect(strFromU8(unzipped["pkg/src/index.ts"])).toBe("export {};");
  });
});
