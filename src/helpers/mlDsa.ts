import { formatNumber } from "@/helpers/formatNumber";

/**
 * ML-DSA (FIPS 204) parameter sets, as used by Stellar's CAP-87.
 *
 * The credential type is named in the XDR (as a `MlDsa44` / `MlDsa65` /
 * `MlDsa87` symbol), but the key and signature material itself is opaque
 * bytes, so the size of the blob is what identifies the parameter set of a
 * decoded transaction.
 *
 * @see https://developers.stellar.org/docs/build/quantum-readiness/choosing-a-setup
 */
export type MlDsaParameterSet = "ML-DSA-44" | "ML-DSA-65" | "ML-DSA-87";

/** Whether a blob holds a public key or a signature. */
export type MlDsaKind = "public key" | "signature";

export type MlDsaInfo = {
  /** The parameter set the blob belongs to. */
  parameterSet: MlDsaParameterSet;
  /** Whether the blob is a public key or a signature. */
  kind: MlDsaKind;
  /** The size of the blob in bytes. */
  size: number;
};

type MlDsaParameterSetDefinition = {
  parameterSet: MlDsaParameterSet;
  /** The symbol used for this credential type in the XDR. */
  shortName: string;
  /** Size of a public key of this parameter set, in bytes. */
  publicKeySize: number;
  /** Size of a signature of this parameter set, in bytes. */
  signatureSize: number;
};

export const ML_DSA_PARAMETER_SETS: readonly MlDsaParameterSetDefinition[] = [
  {
    parameterSet: "ML-DSA-44",
    shortName: "MlDsa44",
    publicKeySize: 1312,
    signatureSize: 2420,
  },
  {
    parameterSet: "ML-DSA-65",
    shortName: "MlDsa65",
    publicKeySize: 1952,
    signatureSize: 3309,
  },
  {
    parameterSet: "ML-DSA-87",
    shortName: "MlDsa87",
    publicKeySize: 2592,
    signatureSize: 4627,
  },
];

/** Ed25519 key and signature sizes, for comparison with ML-DSA. */
export const ED25519_SIZES = {
  publicKeySize: 32,
  signatureSize: 64,
} as const;

/**
 * Identifies an ML-DSA blob by its size.
 *
 * The parameter set sizes are unique across public keys and signatures, so a
 * single lookup is enough. A blob that does not match any of them is not
 * ML-DSA material.
 *
 * @param byteSize - The size of the blob in bytes
 * @returns The parameter set and kind of the blob, or null when the blob is
 * not ML-DSA material
 */
export const getMlDsaInfoFromSize = (byteSize: number): MlDsaInfo | null => {
  if (!Number.isInteger(byteSize) || byteSize <= 0) {
    return null;
  }

  for (const set of ML_DSA_PARAMETER_SETS) {
    if (byteSize === set.publicKeySize) {
      return {
        parameterSet: set.parameterSet,
        kind: "public key",
        size: byteSize,
      };
    }

    if (byteSize === set.signatureSize) {
      return {
        parameterSet: set.parameterSet,
        kind: "signature",
        size: byteSize,
      };
    }
  }

  return null;
};

/**
 * Resolves the parameter set of an ML-DSA credential type symbol.
 *
 * @param shortName - The symbol used in the XDR, e.g. `MlDsa87`
 * @returns The parameter set, or null when the symbol is not an ML-DSA type
 */
export const getMlDsaParameterSetFromShortName = (
  shortName: string,
): MlDsaParameterSet | null => {
  const found = ML_DSA_PARAMETER_SETS.find((set) => set.shortName === shortName);

  return found ? found.parameterSet : null;
};

/**
 * Formats an ML-DSA blob for display.
 *
 * @param info - The ML-DSA information of the blob
 * @returns e.g. `ML-DSA-87 signature · 4,627 bytes`
 */
export const formatMlDsaLabel = ({ parameterSet, kind, size }: MlDsaInfo) =>
  `${parameterSet} ${kind} · ${formatNumber(size)} bytes`;
