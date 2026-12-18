import {
  MAINNET_XLM_KNOWN_ASSET,
  parseStellarAssetList,
} from "@/helpers/parseStellarAssetList";

const USDC_CONTRACT = "CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75";
const EURC_CONTRACT = "CDTKPWPLOURQA2SGTKTUQOWRCBZEORB4BWBOMJ3D3ZTQQSGE5F6JBQLV";

describe("parseStellarAssetList", () => {
  it("puts XLM first, then maps code, org and contract in list order", () => {
    const json = {
      name: "SDF Tracked Assets",
      network: "public",
      assets: [
        {
          code: "USDC",
          org: "Circle",
          contract: USDC_CONTRACT,
          issuer: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN",
          decimals: 7,
        },
        { code: "EURC", org: "Circle", contract: EURC_CONTRACT },
      ],
    };

    expect(parseStellarAssetList(json)).toEqual([
      MAINNET_XLM_KNOWN_ASSET,
      { assetCode: "USDC", entity: "Circle", contract: USDC_CONTRACT },
      { assetCode: "EURC", entity: "Circle", contract: EURC_CONTRACT },
    ]);
  });

  it("skips entries without a code or a valid contract ID", () => {
    const json = {
      assets: [
        { code: "USDC", org: "Circle", contract: USDC_CONTRACT },
        { code: "", org: "No code", contract: EURC_CONTRACT },
        { code: "BAD", org: "Bad contract", contract: "CNOTVALID" },
        { code: "NONE", org: "No contract" },
        null,
      ],
    };

    expect(parseStellarAssetList(json)).toEqual([
      MAINNET_XLM_KNOWN_ASSET,
      { assetCode: "USDC", entity: "Circle", contract: USDC_CONTRACT },
    ]);
  });

  it("doesn’t add XLM twice when the list already has it", () => {
    const json = {
      assets: [
        { code: "USDC", org: "Circle", contract: USDC_CONTRACT },
        {
          code: "XLM",
          org: "Stellar",
          contract: MAINNET_XLM_KNOWN_ASSET.contract,
        },
      ],
    };

    expect(parseStellarAssetList(json)).toEqual([
      MAINNET_XLM_KNOWN_ASSET,
      { assetCode: "USDC", entity: "Circle", contract: USDC_CONTRACT },
    ]);
  });

  it("returns only XLM when the list is empty", () => {
    expect(parseStellarAssetList({ assets: [] })).toEqual([
      MAINNET_XLM_KNOWN_ASSET,
    ]);
  });

  it("uses an empty entity when org is missing", () => {
    expect(
      parseStellarAssetList({
        assets: [{ code: "USDC", contract: USDC_CONTRACT }],
      }),
    ).toEqual([
      MAINNET_XLM_KNOWN_ASSET,
      { assetCode: "USDC", entity: "", contract: USDC_CONTRACT },
    ]);
  });

  it("throws when the response has no assets array", () => {
    expect(() => parseStellarAssetList({})).toThrow();
    expect(() => parseStellarAssetList(null)).toThrow();
    expect(() => parseStellarAssetList({ assets: {} })).toThrow();
  });
});
