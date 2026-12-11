import { encodeMuxedContractAddress } from "@stellar/stellar-sdk";
import { isValidElement } from "react";

jest.mock("@/components/SdsLink", () => ({
  SdsLink: (props: Record<string, unknown>) => props,
}));

import { renderStellarAddress } from "@/helpers/renderStellarAddress";

const CONTRACT = "CBHQGTSBJWA54K67RSG3JPXSZY5IXIZ4FSLJM4PQ33FA3FYCU5YZV7MZ";
const ACCOUNT = "GDVOT2ALMUF3G54RBHNJUEV6LOAZCQQCARHEVNUPKGMVPWFC4PFN33QR";
const MUXED_CONTRACT = encodeMuxedContractAddress(CONTRACT, "42");

beforeEach(() => {
  (global as any).window = {
    location: { search: "?$=network$id=testnet;;" },
  };
});

afterEach(() => {
  delete (global as any).window;
});

describe("renderStellarAddress", () => {
  it("renders a W muxed contract as a base-contract link", () => {
    const el = renderStellarAddress({
      value: MUXED_CONTRACT,
      networkId: "testnet",
    });

    expect(isValidElement(el)).toBe(true);
    expect(el).toMatchObject({
      type: expect.any(Function),
      props: {
        href: expect.stringContaining(CONTRACT),
        target: "_blank",
        title: MUXED_CONTRACT,
        variant: "secondary",
        isUnderline: true,
      },
    });
  });

  it("renders an account with no Stellar Expert network as plain text", () => {
    const el = renderStellarAddress({ value: ACCOUNT, networkId: "custom" });

    expect(isValidElement(el)).toBe(false);
    expect(el).not.toContain(ACCOUNT);
  });
});
