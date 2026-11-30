/** Trims string inputs while leaving non-string values for validators to reject. */
export function trimStringInput(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}
