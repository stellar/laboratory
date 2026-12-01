import { Keypair } from "@stellar/stellar-sdk";
import {
  mnemonicToSeedSync,
  generateMnemonic as bip39GenerateMnemonic,
  validateMnemonic as bip39ValidateMnemonic,
} from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";

import { hmac } from "@noble/hashes/hmac.js";
import { sha512 } from "@noble/hashes/sha2.js";

/**
 * SEP-5 key derivation for Stellar.
 * https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0005.md
 */

/** SEP-5 account path prefix: m/44'/148' */
export const STELLAR_BIP44_PATH = "m/44'/148'";

/** SLIP-10 HMAC key for the ed25519 curve. */
const ED25519_SEED_KEY = new TextEncoder().encode("ed25519 seed");

/** Offset added to an index to make it hardened (2^31). */
const HARDENED_OFFSET = 0x80000000;

/**
 * Generates a new 24-word (256-bit entropy) English BIP-39 mnemonic.
 */
export const generateMnemonic = (): string =>
  bip39GenerateMnemonic(wordlist, 256);

/**
 * Returns `true` if the input is a valid English BIP-39 mnemonic
 * (known words + valid checksum).
 */
export const validateMnemonic = (mnemonic: string): boolean =>
  bip39ValidateMnemonic(mnemonic, wordlist);

/**
 * Parses a BIP-32 style path into hardened child indexes (offset already
 * applied). ed25519 SLIP-10 only supports hardened derivation, so every
 * segment must end in `'`.
 */
const parseHardenedPath = (path: string): number[] => {
  const [root, ...segments] = path.split("/");

  if (root !== "m") {
    throw new Error(`Invalid derivation path "${path}": must start with "m"`);
  }

  return segments.map((segment) => {
    const match = /^(\d+)'$/.exec(segment);

    if (!match) {
      throw new Error(
        `Invalid derivation path "${path}": ed25519 only supports hardened segments (e.g. "0'")`,
      );
    }

    const index = Number(match[1]);

    if (index >= HARDENED_OFFSET) {
      throw new Error(`Invalid derivation path "${path}": index too large`);
    }

    return index + HARDENED_OFFSET;
  });
};

/**
 * SLIP-10 ed25519 derivation: returns the 32-byte private key at `path` for
 * the given BIP-39 seed.
 *
 * - Master: I = HMAC-SHA512(key = "ed25519 seed", data = seed);
 *   key = I[0..32], chainCode = I[32..64]
 * - Child (hardened only for ed25519):
 *   I = HMAC-SHA512(key = chainCode, data = 0x00 || key || ser32(index + 2^31))
 *
 * Throws if `path` isn't `m/...` or contains a non-hardened segment.
 *
 * @param seed - 64-byte BIP-39 seed
 * @param path - e.g. `m/44'/148'/0'`
 */
export const deriveEd25519Key = (
  seed: Uint8Array,
  path: string,
): Uint8Array => {
  const indexes = parseHardenedPath(path);

  let I = hmac(sha512, ED25519_SEED_KEY, seed);
  let key = I.slice(0, 32);
  let chainCode = I.slice(32);

  for (const index of indexes) {
    // data = 0x00 || key || ser32(index)
    const data = new Uint8Array(1 + 32 + 4);
    data.set(key, 1);
    new DataView(data.buffer).setUint32(33, index, false);

    I = hmac(sha512, chainCode, data);
    key = I.slice(0, 32);
    chainCode = I.slice(32);
  }

  return key;
};

/**
 * Derives the Stellar keypair at `m/44'/148'/{index}'` from a mnemonic.
 *
 * @param mnemonic - BIP-39 mnemonic
 * @param options.index - account index (default 0)
 * @param options.passphrase - optional BIP-39 passphrase (default "")
 */
export const keypairFromMnemonic = (
  mnemonic: string,
  { index = 0, passphrase = "" }: { index?: number; passphrase?: string } = {},
): Keypair => {
  const seed = mnemonicToSeedSync(mnemonic, passphrase);
  const key = deriveEd25519Key(seed, `${STELLAR_BIP44_PATH}/${index}'`);

  return Keypair.fromRawEd25519Seed(key);
};
