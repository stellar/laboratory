/**
 * Scales a human-readable amount by a number of decimals, producing the raw
 * integer a contract expects.
 *
 * Uses BigInt, so amounts beyond `Number.MAX_SAFE_INTEGER` keep their
 * precision.
 *
 * @param value - The amount as typed, e.g. `1.5`
 * @param decimals - The number of decimals to scale by
 * @returns The scaled integer, an empty string for an empty value, or null
 * when the value can't be scaled
 */
export const scaleAmount = (
  value: string,
  decimals: number,
): string | null => {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  if (!/^-?\d*\.?\d*$/.test(trimmed) || !/\d/.test(trimmed)) {
    return null;
  }

  const negative = trimmed.startsWith("-");
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [whole, fraction = ""] = unsigned.split(".");

  // The value has more decimals than the scale allows.
  if (fraction.length > decimals) {
    return null;
  }

  const digits = `${whole || "0"}${fraction.padEnd(decimals, "0")}`;
  const scaled = BigInt(digits).toString();

  return negative && scaled !== "0" ? `-${scaled}` : scaled;
};
