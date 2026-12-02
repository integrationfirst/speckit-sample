/** Removes spaces and hyphens and uppercases a check character `x` (research R-06). */
export function normalizeIsbn(raw: string): string {
  return raw.replace(/[\s-]/g, "").toUpperCase();
}

/** True for a normalised ISBN-10 with a correct check digit. */
export function isValidIsbn10(normalized: string): boolean {
  if (!/^\d{9}[\dX]$/.test(normalized)) {
    return false;
  }
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const char = normalized.charAt(i);
    const value = char === "X" ? 10 : Number(char);
    sum += value * (10 - i);
  }
  return sum % 11 === 0;
}

/** True for a normalised ISBN-13 with a correct check digit. */
export function isValidIsbn13(normalized: string): boolean {
  if (!/^\d{13}$/.test(normalized)) {
    return false;
  }
  let sum = 0;
  for (let i = 0; i < 13; i++) {
    sum += Number(normalized.charAt(i)) * (i % 2 === 0 ? 1 : 3);
  }
  return sum % 10 === 0;
}

/** True when `raw` is a valid ISBN-10 or ISBN-13, ignoring spaces and hyphens. */
export function isValidIsbn(raw: string): boolean {
  const isbn = normalizeIsbn(raw);
  return isValidIsbn10(isbn) || isValidIsbn13(isbn);
}
