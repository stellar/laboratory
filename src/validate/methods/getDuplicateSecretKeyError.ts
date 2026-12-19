/**
 * Checks that a secret key is not used in another row of the same picker.
 *
 * Signing with the same key twice adds the same signature twice, which the
 * network rejects, so the duplicate is caught before the transaction is built.
 *
 * @param value - The secret key of the row being validated
 * @param index - The index of that row
 * @param values - All the values of the picker
 * @returns The error message, or false when the key is not a duplicate
 */
export const getDuplicateSecretKeyError = (
  value: string,
  index: number,
  values: string[],
) => {
  if (!value) {
    return false;
  }

  const isDuplicate = values.some(
    (other, otherIndex) => otherIndex !== index && other === value,
  );

  return isDuplicate
    ? "This secret key is already used in another row. Please use a different secret key."
    : false;
};
