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

/** Case- and space-insensitive key; "" for a blank subject (research R-03). */
export function subjectKey(subject: string): string {
  return subject.trim().toLocaleLowerCase("en");
}

/** One entry of the Subject filter (data-model.md "SubjectOption"). */
export interface SubjectOption {
  key: string;
  label: string;
  count: number;
}

/** Collator order, then code-unit order so equal-looking spellings stay deterministic. */
function compareText(a: string, b: string): number {
  return collator.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0);
}

/**
 * Distinct non-blank subjects across `books`, grouped by key, labelled with the
 * most-used spelling (ties: collator, then code-unit order), counted once per
 * book, sorted A–Z by label (research R-04). Books without subjects add nothing.
 */
export function subjectOptions(books: readonly Book[]): SubjectOption[] {
  // key → spelling → number of books using that spelling
  const votes = new Map<string, Map<string, number>>();
  const counts = new Map<string, number>();

  for (const book of books) {
    const spellingsByKey = new Map<string, Set<string>>();
    for (const subject of book.openLibrary?.subjects ?? []) {
      const key = subjectKey(subject);
      if (key === "") {
        continue;
      }
      const spellings = spellingsByKey.get(key) ?? new Set<string>();
      spellings.add(subject.trim());
      spellingsByKey.set(key, spellings);
    }
    for (const [key, spellings] of spellingsByKey) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
      const keyVotes = votes.get(key) ?? new Map<string, number>();
      for (const spelling of spellings) {
        keyVotes.set(spelling, (keyVotes.get(spelling) ?? 0) + 1);
      }
      votes.set(key, keyVotes);
    }
  }

  const options: SubjectOption[] = [];
  for (const [key, keyVotes] of votes) {
    let label = "";
    let best = 0;
    for (const [spelling, n] of keyVotes) {
      if (n > best || (n === best && compareText(spelling, label) < 0)) {
        label = spelling;
        best = n;
      }
    }
    options.push({ key, label, count: counts.get(key) ?? 0 });
  }
  return options.sort(
    (a, b) => collator.compare(a.label, b.label) || compareText(a.key, b.key),
  );
}

/**
 * Books (input order kept) having ≥ 1 subject whose key is in `selected`.
 * An empty `selected` returns a copy of every book.
 */
export function filterBySubjects(
  books: readonly Book[],
  selected: readonly string[],
): Book[] {
  if (selected.length === 0) {
    return [...books];
  }
  const wanted = new Set(selected);
  return books.filter((book) =>
    (book.openLibrary?.subjects ?? []).some((subject) =>
      wanted.has(subjectKey(subject)),
    ),
  );
}

/** `selected` without keys that have no option; returns the same array when nothing is dropped. */
export function keepAvailable(
  selected: readonly string[],
  options: readonly SubjectOption[],
): readonly string[] {
  const available = new Set(options.map((option) => option.key));
  const kept = selected.filter((key) => available.has(key));
  return kept.length === selected.length ? selected : kept;
}
