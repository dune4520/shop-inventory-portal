/** Normalize barcode scans and manual entry into a catalog part number. */
export function normalizePartNumber(raw: string): string {
  return raw
    .trim()
    .replace(/[\x00-\x1F\x7F]/g, "")
    .replace(/^[\]C\d[A-Za-z]?/i, "")
    .replace(/\s+/g, " ")
    .trim();
}
