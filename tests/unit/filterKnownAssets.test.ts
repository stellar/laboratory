import { filterKnownAssets } from "@/helpers/filterKnownAssets";

const USDC = {
  assetCode: "USDC",
  entity: "Circle",
  contract: "CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75",
};
const EURC = {
  assetCode: "EURC",
  entity: "Circle",
  contract: "CDTKPWPLOURQA2SGTKTUQOWRCBZEORB4BWBOMJ3D3ZTQQSGE5F6JBQLV",
};
const AQUA = {
  assetCode: "AQUA",
  entity: "Aquarius",
  contract: "CAUIKL3IYGMERDRUN6YSCLWVAKIFG5Q4YJHUKM4S4NJZQIA3BAS6OJPK",
};

const ASSETS = [USDC, EURC, AQUA];

describe("filterKnownAssets", () => {
  it("returns the list unchanged for an empty or blank query", () => {
    expect(filterKnownAssets(ASSETS, "")).toBe(ASSETS);
    expect(filterKnownAssets(ASSETS, "   ")).toBe(ASSETS);
  });

  it("matches the asset code, ignoring case", () => {
    expect(filterKnownAssets(ASSETS, "usd")).toEqual([USDC]);
  });

  it("matches the entity", () => {
    expect(filterKnownAssets(ASSETS, "circle")).toEqual([USDC, EURC]);
  });

  it("matches part of the contract ID", () => {
    expect(filterKnownAssets(ASSETS, "cdtkpwpl")).toEqual([EURC]);
  });

  it("trims the query", () => {
    expect(filterKnownAssets(ASSETS, "  aqua ")).toEqual([AQUA]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(filterKnownAssets(ASSETS, "xyz")).toEqual([]);
  });
});
