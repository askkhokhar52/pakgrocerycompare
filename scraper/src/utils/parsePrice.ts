/**
 * Parse a PKR price string or number into a positive number, or null if invalid.
 * Handles formats like "Rs. 1,250", "PKR 285.50", "Rs 450/-".
 */
export function parsePrice(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Number(raw.toFixed(2)) : null;
  }
  if (!raw) return null;
  const cleaned = raw
    .replace(/,/g, '')
    .replace(/(?:rs\.?|pkr|\/-)/gi, ' ')
    .trim();
  const match = cleaned.match(/\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) && num > 0 ? Number(num.toFixed(2)) : null;
}
