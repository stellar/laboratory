import { Keypair } from "@stellar/stellar-sdk";

import {
  getSignerAndThresholdSummary,
  getSignerChangeLines,
} from "@/helpers/signerChanges";

const signer = Keypair.random();
const otherSigner = Keypair.random();

/** A decoded envelope's JSON, with the operations of a Set Options op. */
const envelopeJson = (
  setOptions: Array<Record<string, unknown>>,
): Record<string, unknown> => ({
  tx: {
    tx: {
      tx: {
        operations: setOptions.map((options) => ({
          source_account: null,
          body: { set_options: options },
        })),
      },
    },
  },
});

describe("getSignerAndThresholdSummary", () => {
  it("reads the thresholds and the signers of the transaction", () => {
    const summary = getSignerAndThresholdSummary(
      envelopeJson([
        { master_weight: 1, low_threshold: 2, med_threshold: 3, high_threshold: 4 },
        { signer: { key: signer.publicKey(), weight: 2 } },
      ]),
    );

    expect(summary.thresholds).toEqual({
      masterWeight: 1,
      low: 2,
      med: 3,
      high: 4,
    });
    expect(summary.signers.get(signer.publicKey())).toBe(2);
  });

  it("finds the operations of a fee-bump envelope", () => {
    const summary = getSignerAndThresholdSummary({
      tx_fee_bump: {
        tx: {
          inner_tx: {
            tx: {
              tx: {
                operations: [
                  {
                    source_account: null,
                    body: {
                      set_options: {
                        master_weight: 0,
                        low_threshold: null,
                        med_threshold: null,
                        high_threshold: null,
                        signer: { key: signer.publicKey(), weight: 1 },
                      },
                    },
                  },
                ],
              },
            },
          },
        },
      },
    });

    expect(summary.thresholds.masterWeight).toBe(0);
    expect(summary.signers.get(signer.publicKey())).toBe(1);
  });

  it("returns nothing for a transaction without Set Options", () => {
    const summary = getSignerAndThresholdSummary(envelopeJson([]));

    expect(summary.signers.size).toBe(0);
    expect(summary.thresholds.masterWeight).toBeNull();
  });
});

describe("getSignerChangeLines", () => {
  it("describes a changed threshold", () => {
    const lines = getSignerChangeLines(
      envelopeJson([{ master_weight: 1, low_threshold: 2 }]),
      envelopeJson([{ master_weight: 1, low_threshold: 3 }]),
    );

    expect(lines).toContain("Low threshold 2 → 3");
  });

  it("describes a changed master key weight", () => {
    const lines = getSignerChangeLines(
      envelopeJson([{ master_weight: 1 }]),
      envelopeJson([{ master_weight: 0 }]),
    );

    expect(lines).toContain("Master key weight 1 → 0");
  });

  it("describes an added signer", () => {
    const lines = getSignerChangeLines(
      envelopeJson([{ master_weight: 1 }]),
      envelopeJson([
        { master_weight: 1 },
        { signer: { key: signer.publicKey(), weight: 2 } },
      ]),
    );

    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^Signer .* added, weight 2$/);
  });

  it("describes a removed signer", () => {
    const lines = getSignerChangeLines(
      envelopeJson([
        { master_weight: 1 },
        { signer: { key: signer.publicKey(), weight: 2 } },
      ]),
      envelopeJson([{ master_weight: 1 }]),
    );

    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^Signer .* removed$/);
  });

  it("describes a changed signer weight", () => {
    const lines = getSignerChangeLines(
      envelopeJson([
        { master_weight: 1 },
        { signer: { key: signer.publicKey(), weight: 1 } },
      ]),
      envelopeJson([
        { master_weight: 1 },
        { signer: { key: signer.publicKey(), weight: 3 } },
      ]),
    );

    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^Signer .* weight 1 → 3$/);
  });

  it("says nothing when the transactions are the same", () => {
    const json = envelopeJson([
      { master_weight: 1, low_threshold: 2 },
      { signer: { key: otherSigner.publicKey(), weight: 1 } },
    ]);

    expect(getSignerChangeLines(json, json)).toEqual([]);
  });

  it("ignores transactions without Set Options", () => {
    expect(
      getSignerChangeLines(envelopeJson([]), envelopeJson([])),
    ).toEqual([]);
  });
});
