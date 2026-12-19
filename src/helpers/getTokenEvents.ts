import { muxedAccount } from "@/helpers/muxedAccount";
import { getSacTransferAsset } from "@/helpers/getSacTransferAsset";

import { RpcTxJsonResponse } from "@/types/types";

/**
 * The kind of token movement an event describes.
 *
 * Since CAP-67 the Stellar Asset Contract emits the event that matches what
 * actually happened, so a payment is not always a transfer: sending from the
 * issuer is a mint and sending to the issuer is a burn.
 */
export type TokenEventType = "transfer" | "mint" | "burn" | "clawback";

export type TokenEvent = {
  /** What happened to the tokens. */
  type: TokenEventType;
  /** The sender. Missing on a mint, where the issuer sends. */
  addressFrom?: string;
  /** The recipient. Missing on a burn or a clawback, where the issuer receives. */
  addressTo?: string;
  // u64 `to_muxed_id` and the M... or W... recipient it makes with
  // `addressTo` (CAP-67, CAP-84)
  toMuxedId?: string;
  addressToMuxed?: string;
  // Text or bytes `to_muxed_id`, mapped from a classic transaction memo
  toMemo?: string;
  amount: string;
  assetCode: string;
  assetIssuer: string;
};

/** The event types that move tokens. Other SAC events move nothing. */
const TOKEN_EVENT_TYPES: readonly TokenEventType[] = [
  "transfer",
  "mint",
  "burn",
  "clawback",
];

const getMapValue = (data: any, key: string) =>
  data?.map?.find((entry: any) => entry?.key?.symbol === key)?.val;

/**
 * Reads the recipient's muxed ID from an event's data. A u64 ID is combined with
 * the base `to` address into an M... (account) or W... (contract) address. A text
 * or bytes ID only comes from a classic memo, so it's returned as a memo.
 *
 * @param data - Event data as XDR-JSON
 * @param addressTo - Base `to` address from the event topics
 * @returns The muxed ID and recipient address, or memo, if any
 */
const getMuxedRecipient = (
  data: any,
  addressTo: string,
): Pick<TokenEvent, "toMuxedId" | "addressToMuxed" | "toMemo"> => {
  const toMuxedId = getMapValue(data, "to_muxed_id");

  if (toMuxedId?.u64 !== undefined) {
    const id = String(toMuxedId.u64);
    const { muxedAddress, error } = muxedAccount.generate({
      baseAddress: addressTo,
      muxedAccountId: id,
    });

    return {
      toMuxedId: id,
      ...(muxedAddress && !error ? { addressToMuxed: muxedAddress } : {}),
    };
  }

  const memo = toMuxedId?.string ?? toMuxedId?.bytes;

  return memo !== undefined ? { toMemo: String(memo) } : {};
};

const addressOf = (topic: any): string | undefined =>
  topic?.address ? String(topic.address) : undefined;

const stringOf = (topic: any): string | undefined =>
  topic?.string !== undefined ? String(topic.string) : undefined;

/**
 * Reads the topics of a token event.
 *
 * The topic layout depends on the event (CAP-67):
 *
 * - transfer:  [transfer, from, to, asset]
 * - mint:      [mint, to, asset]
 * - burn:      [burn, from, asset]
 * - clawback:  [clawback, from, asset]
 */
const readEventTopics = (
  type: TokenEventType,
  topics: any[],
): {
  addressFrom?: string;
  addressTo?: string;
  assetTopic?: string;
} => {
  switch (type) {
    case "transfer":
      return {
        addressFrom: addressOf(topics[1]),
        addressTo: addressOf(topics[2]),
        assetTopic: stringOf(topics[3]),
      };
    case "mint":
      return {
        addressTo: addressOf(topics[1]),
        assetTopic: stringOf(topics[2]),
      };
    case "burn":
    case "clawback":
      return {
        addressFrom: addressOf(topics[1]),
        assetTopic: stringOf(topics[2]),
      };
  }
};

/**
 * Gets the token movement events from a transaction's contract events, including
 * the recipient's muxed ID (`to_muxed_id`) when there is one. The asset is set
 * only when the emitting contract is that asset's SAC; other emitters get an
 * empty asset (see `getSacTransferAsset`).
 *
 * Events that move no tokens, such as `approve`, `set_admin` and
 * `set_authorized`, are skipped.
 *
 * @param data - RPC `getTransaction` response as XDR-JSON
 * @param networkPassphrase - Passphrase used to derive SAC contract IDs
 * @returns One entry per token movement event
 */
export const getTokenEvents = (
  data: RpcTxJsonResponse | null | undefined,
  networkPassphrase: string | undefined,
): TokenEvent[] => {
  const events = data?.events?.contractEventsJson;

  if (!events) {
    return [];
  }

  const contractEvents = Array.isArray(events[0])
    ? events.flatMap((group: any[]) => group)
    : events;

  return contractEvents
    .map((ev: any) => {
      const topics = ev?.body?.v0?.topics;
      const type = topics?.[0]?.symbol as TokenEventType | undefined;

      if (!type || !TOKEN_EVENT_TYPES.includes(type)) {
        return null;
      }

      const { addressFrom, addressTo, assetTopic } = readEventTopics(
        type,
        topics,
      );
      const data = ev.body.v0.data;

      const { assetCode, assetIssuer } = getSacTransferAsset({
        contractId: ev.contract_id,
        assetTopic,
        networkPassphrase,
      });

      const event: TokenEvent = {
        type,
        ...(addressFrom !== undefined ? { addressFrom } : {}),
        ...(addressTo !== undefined ? { addressTo } : {}),
        // `to_muxed_id` describes the destination, so it only applies to the
        // events that have one (CAP-67, CAP-84).
        ...(addressTo !== undefined
          ? getMuxedRecipient(data, addressTo)
          : {}),
        // Token event data type https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0041.md#transfer-event
        amount:
          getMapValue(data, "amount")?.i128 ||
          data?.i128 ||
          data?.amount ||
          "0",
        assetCode,
        assetIssuer,
      };

      return event;
    })
    .filter((event): event is TokenEvent => event !== null);
};
