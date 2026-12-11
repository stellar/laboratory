import { encodeMuxedContractAddress } from "@stellar/stellar-sdk";
import { isValidElement } from "react";

import { SdsLink } from "@/components/SdsLink";
import { ClassicOpPrettyJson } from "@/components/StellarDataRenderer";

jest.mock("@/store/useStore", () => ({
  useStore: () => ({ network: { id: "testnet" } }),
}));

jest.mock("@/components/SdsLink", () => ({
  SdsLink: (props: Record<string, unknown>) => props,
}));

jest.mock("@/helpers/StellarXdr", () => ({ decode: jest.fn() }));

jest.mock("../../src/components/StellarDataRenderer/styles.scss", () => ({}));

const CONTRACT = "CBHQGTSBJWA54K67RSG3JPXSZY5IXIZ4FSLJM4PQ33FA3FYCU5YZV7MZ";
const MUXED_CONTRACT = encodeMuxedContractAddress(CONTRACT, "42");

function allProps(node: any): any[] {
  if (Array.isArray(node)) {
    return node.flatMap(allProps);
  }
  if (!isValidElement(node)) {
    return [];
  }

  const el = node as any;

  return [el.props, ...allProps(el.props.children)];
}

function findElements(node: any, type: unknown): any[] {
  if (Array.isArray(node)) {
    return node.flatMap((item) => findElements(item, type));
  }
  if (!isValidElement(node)) {
    return [];
  }

  const el = node as any;

  return [
    ...(el.type === type ? [el.props] : []),
    ...findElements(el.props.children, type),
  ];
}

describe("ClassicOpPrettyJson (muxed contract address)", () => {
  beforeEach(() => {
    (global as any).window = {
      location: { search: "?$=network$id=testnet;;" },
    };
  });

  afterEach(() => {
    delete (global as any).window;
  });

  it("renders a W address as a base-contract link, not a quoted string", () => {
    const tree = ClassicOpPrettyJson({
      value: { to: MUXED_CONTRACT },
    });

    const links = findElements(tree, SdsLink);

    expect(links).toHaveLength(1);
    expect(links[0].href).toContain(CONTRACT);
    expect(links[0].href).not.toContain(MUXED_CONTRACT);
    expect(links[0].target).toBe("_blank");

    const props = allProps(tree);
    expect(props.some((p) => p.type === "address")).toBe(true);
    expect(
      props.some((p) => p.type === "string" && p.children === MUXED_CONTRACT),
    ).toBe(false);
  });
});
