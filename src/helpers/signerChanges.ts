import { StrKey } from "@stellar/stellar-sdk";

import { shortenStellarAddress } from "@/helpers/shortenStellarAddress";

type SetOptionsJson = {
  master_weight?: number | null;
  low_threshold?: number | null;
  med_threshold?: number | null;
  high_threshold?: number | null;
  signer?: { key?: unknown; weight?: number | null } | null;
};

export type SignerAndThresholdSummary = {
  /** The signers of the transaction, with their weight. */
  signers: Map<string, number | null>;
  thresholds: {
    masterWeight: number | null;
    low: number | null;
    med: number | null;
    high: number | null;
  };
};

type Thresholds = SignerAndThresholdSummary["thresholds"];

/**
 * Finds the operations of a decoded transaction envelope.
 *
 * A plain envelope and a fee-bump envelope hold their operations at a
 * different depth, so the tree is searched instead of a fixed path.
 */
const findOperations = (node: any): any[] => {
  if (!node || typeof node !== "object") {
    return [];
  }

  if (Array.isArray(node.operations)) {
    return node.operations;
  }

  for (const value of Object.values(node)) {
    const found = findOperations(value);

    if (found.length > 0) {
      return found;
    }
  }

  return [];
};

/**
 * Reads the key of a signer.
 *
 * The signer key is a union — an Ed25519 public key, a pre-auth transaction
 * hash, a SHA-256 hash or a signed payload. Depending on the arm, the value
 * is a string or an object with the arm's name as its only key.
 */
const readSignerKey = (signer: SetOptionsJson["signer"]): string | null => {
  const raw = signer?.key;

  if (typeof raw === "string") {
    return raw;
  }

  if (raw && typeof raw === "object") {
    const values = Object.values(raw);

    if (values.length === 1 && typeof values[0] === "string") {
      return values[0] as string;
    }
  }

  return null;
};

/**
 * Summarizes the signers and thresholds of a decoded transaction envelope.
 *
 * A transaction can carry several `SetOptions` operations: one for the
 * account's own weights and thresholds, and one per signer that is added,
 * removed or re-weighted.
 *
 * @param json - The decoded transaction envelope
 */
export const getSignerAndThresholdSummary = (
  json: any,
): SignerAndThresholdSummary => {
  const signers = new Map<string, number | null>();
  const thresholds: Thresholds = {
    masterWeight: null,
    low: null,
    med: null,
    high: null,
  };

  const setOptionsOps = findOperations(json)
    .map((op) => op?.body?.set_options)
    .filter((op): op is SetOptionsJson => Boolean(op));

  for (const op of setOptionsOps) {
    if (op.master_weight !== null && op.master_weight !== undefined) {
      thresholds.masterWeight = op.master_weight;
    }
    if (op.low_threshold !== null && op.low_threshold !== undefined) {
      thresholds.low = op.low_threshold;
    }
    if (op.med_threshold !== null && op.med_threshold !== undefined) {
      thresholds.med = op.med_threshold;
    }
    if (op.high_threshold !== null && op.high_threshold !== undefined) {
      thresholds.high = op.high_threshold;
    }

    const key = readSignerKey(op.signer);

    if (key) {
      signers.set(key, op.signer?.weight ?? null);
    }
  }

  return { signers, thresholds };
};

/**
 * Formats a signer key for display.
 */
const formatSignerKey = (key: string): string => {
  if (StrKey.isValidEd25519PublicKey(key)) {
    return shortenStellarAddress(key);
  }

  if (StrKey.isValidContract(key)) {
    return shortenStellarAddress(key);
  }

  return key.length > 20 ? `${key.slice(0, 10)}…${key.slice(-6)}` : key;
};

/**
 * Describes the signer and threshold changes between two decoded transaction
 * envelopes in plain language.
 *
 * @param originalJson - The decoded original envelope
 * @param changedJson - The decoded changed envelope
 * @returns One line per change
 */
export const getSignerChangeLines = (
  originalJson: any,
  changedJson: any,
): string[] => {
  const lines: string[] = [];

  const before = getSignerAndThresholdSummary(originalJson);
  const after = getSignerAndThresholdSummary(changedJson);

  const thresholds: Array<[keyof SignerAndThresholdSummary["thresholds"], string]> =
    [
      ["masterWeight", "Master key weight"],
      ["low", "Low threshold"],
      ["med", "Medium threshold"],
      ["high", "High threshold"],
    ];

  for (const [key, label] of thresholds) {
    const from = before.thresholds[key];
    const to = after.thresholds[key];

    if (from === to) {
      continue;
    }

    if (from === null && to === null) {
      continue;
    }

    if (from === null) {
      lines.push(`${label} set to ${to}`);
      continue;
    }

    if (to === null) {
      lines.push(`${label} no longer set (was ${from})`);
      continue;
    }

    lines.push(`${label} ${from} → ${to}`);
  }

  for (const [key, weight] of after.signers) {
    const previous = before.signers.get(key);

    if (previous === undefined) {
      lines.push(
        weight === null || weight === undefined
          ? `Signer ${formatSignerKey(key)} added`
          : `Signer ${formatSignerKey(key)} added, weight ${weight}`,
      );
      continue;
    }

    if (previous !== weight) {
      lines.push(
        `Signer ${formatSignerKey(key)} weight ${previous ?? "—"} → ${weight ?? "—"}`,
      );
    }
  }

  for (const key of before.signers.keys()) {
    if (!after.signers.has(key)) {
      lines.push(`Signer ${formatSignerKey(key)} removed`);
    }
  }

  return lines;
};
