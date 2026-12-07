import {
  Account,
  Asset,
  encodeMuxedContractAddress,
  MuxedAccount,
  Networks,
} from "@stellar/stellar-sdk";

import { getTokenEvents } from "../../src/helpers/getTokenEvents";
import { RpcTxJsonResponse } from "../../src/types/types";

const FROM = "GBQXC7ZQHOUAM5JBU5YEC7VE2AT3GUQKK5ACH47HM77CDC7QBU5VZEEV";
const ACCOUNT = "GC4NTEZTULYHWOCW6YSLZWAEED6ATRVX2BPKTSWZUKQKUJIMG3SLDMXU";
const CONTRACT = "CBHQGTSBJWA54K67RSG3JPXSZY5IXIZ4FSLJM4PQ33FA3FYCU5YZV7MZ";
const PASSPHRASE = Networks.TESTNET;
const NATIVE_SAC = Asset.native().contractId(PASSPHRASE);

// CAP-67 topic layouts:
// transfer: [transfer, from, to, asset]
// mint:     [mint, to, asset]
// burn:     [burn, from, asset]
// clawback: [clawback, from, asset]
const transferEvent = (
  to: string,
  data: any,
  contractId: string = NATIVE_SAC,
) => ({
  contract_id: contractId,
  body: {
    v0: {
      topics: [
        { symbol: "transfer" },
        { address: FROM },
        { address: to },
        { string: "native" },
      ],
      data,
    },
  },
});

const mintEvent = (
  to: string,
  data: any,
  contractId: string = NATIVE_SAC,
) => ({
  contract_id: contractId,
  body: {
    v0: {
      topics: [{ symbol: "mint" }, { address: to }, { string: "native" }],
      data,
    },
  },
});

const burnEvent = (
  from: string,
  data: any,
  contractId: string = NATIVE_SAC,
) => ({
  contract_id: contractId,
  body: {
    v0: {
      topics: [{ symbol: "burn" }, { address: from }, { string: "native" }],
      data,
    },
  },
});

const clawbackEvent = (
  from: string,
  data: any,
  contractId: string = NATIVE_SAC,
) => ({
  contract_id: contractId,
  body: {
    v0: {
      topics: [{ symbol: "clawback" }, { address: from }, { string: "native" }],
      data,
    },
  },
});

const txWithEvents = (events: any[]) =>
  ({ events: { contractEventsJson: [events] } }) as RpcTxJsonResponse;

const muxedData = (toMuxedId: any) => ({
  map: [
    { key: { symbol: "amount" }, val: { i128: "1000000" } },
    { key: { symbol: "to_muxed_id" }, val: toMuxedId },
  ],
});

describe("getTokenEvents", () => {
  it("reads a plain transfer with no muxed ID", () => {
    const [event] = getTokenEvents(
      txWithEvents([transferEvent(ACCOUNT, { i128: "250" })]),
      PASSPHRASE,
    );

    expect(event).toEqual({
      type: "transfer",
      addressFrom: FROM,
      addressTo: ACCOUNT,
      amount: "250",
      assetCode: "XLM",
      assetIssuer: "native",
    });
  });

  it("reads a mint, which has a recipient but no sender", () => {
    const [event] = getTokenEvents(
      txWithEvents([mintEvent(ACCOUNT, { i128: "500" })]),
      PASSPHRASE,
    );

    expect(event).toEqual({
      type: "mint",
      addressTo: ACCOUNT,
      amount: "500",
      assetCode: "XLM",
      assetIssuer: "native",
    });
    expect(event.addressFrom).toBeUndefined();
  });

  it("reads a burn, which has a sender but no recipient", () => {
    const [event] = getTokenEvents(
      txWithEvents([burnEvent(FROM, { i128: "75" })]),
      PASSPHRASE,
    );

    expect(event).toEqual({
      type: "burn",
      addressFrom: FROM,
      amount: "75",
      assetCode: "XLM",
      assetIssuer: "native",
    });
    expect(event.addressTo).toBeUndefined();
  });

  it("reads a clawback, which has a sender but no recipient", () => {
    const [event] = getTokenEvents(
      txWithEvents([clawbackEvent(FROM, { i128: "25" })]),
      PASSPHRASE,
    );

    expect(event).toEqual({
      type: "clawback",
      addressFrom: FROM,
      amount: "25",
      assetCode: "XLM",
      assetIssuer: "native",
    });
    expect(event.addressTo).toBeUndefined();
  });

  it("skips events that move no tokens", () => {
    const event = (symbol: string) => ({
      contract_id: NATIVE_SAC,
      body: {
        v0: {
          topics: [
            { symbol },
            { address: ACCOUNT },
            { string: "native" },
          ],
          data: { i128: "1" },
        },
      },
    });

    expect(
      getTokenEvents(
        txWithEvents([
          event("approve"),
          event("set_admin"),
          event("set_authorized"),
        ]),
        PASSPHRASE,
      ),
    ).toEqual([]);
  });

  it("builds an M address for a u64 ID on an account", () => {
    const [event] = getTokenEvents(
      txWithEvents([transferEvent(ACCOUNT, muxedData({ u64: "1" }))]),
      PASSPHRASE,
    );

    expect(event.addressTo).toBe(ACCOUNT);
    expect(event.toMuxedId).toBe("1");
    expect(event.addressToMuxed).toBe(
      new MuxedAccount(new Account(ACCOUNT, "0"), "1").accountId(),
    );
    expect(event.toMemo).toBeUndefined();
    expect(event.amount).toBe("1000000");
  });

  it("builds a W address for a u64 ID on a contract (CAP-84)", () => {
    const [event] = getTokenEvents(
      txWithEvents([transferEvent(CONTRACT, muxedData({ u64: "42" }))]),
      PASSPHRASE,
    );

    expect(event.addressTo).toBe(CONTRACT);
    expect(event.toMuxedId).toBe("42");
    expect(event.addressToMuxed).toBe(
      encodeMuxedContractAddress(CONTRACT, "42"),
    );
  });

  it("applies the muxed recipient to a mint as well", () => {
    const [event] = getTokenEvents(
      txWithEvents([mintEvent(ACCOUNT, muxedData({ u64: "7" }))]),
      PASSPHRASE,
    );

    expect(event.type).toBe("mint");
    expect(event.addressTo).toBe(ACCOUNT);
    expect(event.toMuxedId).toBe("7");
    expect(event.addressToMuxed).toBe(
      new MuxedAccount(new Account(ACCOUNT, "0"), "7").accountId(),
    );
    expect(event.amount).toBe("1000000");
  });

  it("keeps a text or bytes ID (from a classic memo) as a memo", () => {
    const [textEvent, bytesEvent] = getTokenEvents(
      txWithEvents([
        transferEvent(ACCOUNT, muxedData({ string: "invoice 7" })),
        transferEvent(ACCOUNT, muxedData({ bytes: "abcd" })),
      ]),
      PASSPHRASE,
    );

    expect(textEvent.toMuxedId).toBeUndefined();
    expect(textEvent.addressToMuxed).toBeUndefined();
    expect(textEvent.toMemo).toBe("invoice 7");
    expect(bytesEvent.toMemo).toBe("abcd");
  });

  it("finds the amount by key, not by map position", () => {
    const [event] = getTokenEvents(
      txWithEvents([
        transferEvent(ACCOUNT, {
          map: [
            { key: { symbol: "to_muxed_id" }, val: { u64: "1" } },
            { key: { symbol: "amount" }, val: { i128: "77" } },
          ],
        }),
      ]),
      PASSPHRASE,
    );

    expect(event.amount).toBe("77");
  });

  it("leaves the asset empty when the emitter is not that asset's SAC", () => {
    const [event] = getTokenEvents(
      txWithEvents([transferEvent(ACCOUNT, { i128: "250" }, CONTRACT)]),
      PASSPHRASE,
    );

    expect(event.assetCode).toBe("");
    expect(event.assetIssuer).toBe("");
    expect(event.amount).toBe("250");
  });
});
