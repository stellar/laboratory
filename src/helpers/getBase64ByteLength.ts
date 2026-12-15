/**
 * Returns the number of bytes a base64 string decodes to.
 *
 * @param base64 - The base64 encoded value
 * @returns The decoded length in bytes, or 0 for an empty value
 */
export const getBase64ByteLength = (base64: string): number => {
  if (!base64) {
    return 0;
  }

  const clean = base64.replace(/\s/g, "");
  const padding = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;

  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
};
