import type { Book, YearRange } from "./types";

const collator = new Intl.Collator("en", { sensitivity: "base" });

/** Sorts by title (case-insensitive), then author, then id (research R-09). */
export function sortBooks(books: readonly Book[]): Book[] {
  return [...books].sort(
    (a, b) =>
      collator.compare(a.title, b.title) ||
      collator.compare(a.author, b.author) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

/**
 * Keeps books whose title or author contains the trimmed query, ignoring
 * letter case. An empty query keeps every book (research R-09).
 */
export function filterBooks(books: readonly Book[], query: string): Book[] {
  const needle = query.trim().toLocaleLowerCase("en");
  if (needle === "") {
    return [...books];
  }
  return books.filter(
    (book) =>
      book.title.toLocaleLowerCase("en").includes(needle) ||
      book.author.toLocaleLowerCase("en").includes(needle),
  );
}

/** The empty selection: no ends set, unknown years not included. */
export const NO_YEAR_RANGE: YearRange = Object.freeze({
  from: null,
  to: null,
  includeUnknown: false,
});

/** Distinct non-null years of `books`, ascending (FR-002). Never mutates `books`. */
export function yearOptions(books: readonly Book[]): number[] {
  const years = new Set<number>();
  for (const book of books) {
    if (book.year !== null) {
      years.add(book.year);
    }
  }
  return [...years].sort((a, b) => a - b);
}

/** True when at least one end is set. */
export function isYearRangeActive(range: YearRange): boolean {
  return range.from !== null || range.to !== null;
}

/**
 * Clears each end whose year is not in `options` (FR-009, FR-010).
 * Returns `range` itself (same reference) when nothing needs clearing,
 * otherwise a new object; `includeUnknown` is always kept.
 */
export function normalizeYearRange(
  range: YearRange,
  options: readonly number[],
): YearRange {
  const from = range.from !== null && options.includes(range.from) ? range.from : null;
  const to = range.to !== null && options.includes(range.to) ? range.to : null;
  if (from === range.from && to === range.to) {
    return range;
  }
  return { from, to, includeUnknown: range.includeUnknown };
}

/**
 * Keeps books inside the range, both ends inclusive (FR-003); unknown years only
 * when `includeUnknown` (FR-005). An inactive range keeps every book (FR-006).
 * Preserves input order and returns a new array (FR-011).
 */
export function filterBooksByYear(books: readonly Book[], range: YearRange): Book[] {
  if (!isYearRangeActive(range)) {
    return [...books];
  }
  const { from, to, includeUnknown } = range;
  return books.filter((book) =>
    book.year === null
      ? includeUnknown
      : (from === null || book.year >= from) && (to === null || book.year <= to),
  );
}
