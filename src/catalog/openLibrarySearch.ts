import { isValidIsbn10, isValidIsbn13, normalizeIsbn } from "./isbn";
import {
  OPEN_LIBRARY_ORIGIN,
  fetchJson,
  isPositiveInteger,
  isRecord,
  type FetchJsonOptions,
} from "./openLibrary";

/** data-model.md "SearchQuery". */
export const SEARCH_MIN_LENGTH = 3;
export const SEARCH_DEBOUNCE_MS = 400;
export const SEARCH_LIMIT = 10;

/** The only fields requested from search.json (research R-01). */
const SEARCH_FIELDS = "key,title,author_name,first_publish_year,isbn,cover_i";
const WORK_KEY = /^\/works\/OL\d+W$/;

/** One work narrowed for display and for filling the form (data-model.md "SearchResult"). */
export interface SearchResult {
  /** "/works/OL…W" or "result-{index}"; React key only, never shown or linked. */
  key: string;
  /** Trimmed, never empty. */
  title: string;
  /** Author names joined ", "; "" when none. */
  author: string;
  /** Integer 1–9999. */
  firstPublishYear?: number;
  /** Normalised; first valid ISBN-13, else first valid ISBN-10. */
  isbn?: string;
  /** A safe integer ≥ 1. */
  coverId?: number;
}

/** Result of a search; never thrown (data-model.md "SearchOutcome"). */
export type SearchOutcome =
  | { kind: "results"; results: SearchResult[] }
  | { kind: "no-results" }
  | { kind: "unreachable" }
  | { kind: "timeout" }
  | { kind: "cancelled" };

/** Search API address for already-trimmed text (research R-01). */
export function searchUrl(trimmedQuery: string): string {
  const params = new URLSearchParams({
    q: trimmedQuery,
    fields: SEARCH_FIELDS,
    limit: String(SEARCH_LIMIT),
  });
  return `${OPEN_LIBRARY_ORIGIN}/search.json?${params.toString()}`;
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const items: readonly unknown[] = value;
  return items.filter((item): item is string => typeof item === "string");
}

/** First valid ISBN-13, else first valid ISBN-10, in Open Library's order (research R-04). */
export function pickIsbn(isbns: unknown): string | undefined {
  const normalized = strings(isbns).map(normalizeIsbn);
  return normalized.find(isValidIsbn13) ?? normalized.find(isValidIsbn10);
}

function isYear(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 9999;
}

/** Narrows one search document; null when it has no usable title (research R-03). Never throws. */
export function toSearchResult(doc: unknown, index: number): SearchResult | null {
  if (!isRecord(doc) || typeof doc.title !== "string") {
    return null;
  }
  const title = doc.title.trim();
  if (title === "") {
    return null;
  }
  const result: SearchResult = {
    key: typeof doc.key === "string" && WORK_KEY.test(doc.key) ? doc.key : `result-${String(index)}`,
    title,
    author: strings(doc.author_name)
      .map((name) => name.trim())
      .filter((name) => name !== "")
      .join(", "),
  };
  if (isYear(doc.first_publish_year)) {
    result.firstPublishYear = doc.first_publish_year;
  }
  const isbn = pickIsbn(doc.isbn);
  if (isbn !== undefined) {
    result.isbn = isbn;
  }
  if (isPositiveInteger(doc.cover_i)) {
    result.coverId = doc.cover_i;
  }
  return result;
}

/** Narrows a search.json answer (research R-03); never "timeout" or "cancelled". */
export function parseSearchBody(body: unknown): SearchOutcome {
  if (!isRecord(body) || !Array.isArray(body.docs)) {
    return { kind: "unreachable" };
  }
  const docs: readonly unknown[] = body.docs;
  const results: SearchResult[] = [];
  for (const [index, doc] of docs.entries()) {
    const result = toSearchResult(doc, index);
    if (result !== null) {
      results.push(result);
      if (results.length === SEARCH_LIMIT) {
        break;
      }
    }
  }
  return results.length > 0 ? { kind: "results", results } : { kind: "no-results" };
}

/** Never rejects. `query` is trimmed by the caller. Timeout = LOOKUP_TIMEOUT_MS. */
export async function searchOpenLibrary(
  query: string,
  options: FetchJsonOptions = {},
): Promise<SearchOutcome> {
  const outcome = await fetchJson(searchUrl(query), options);
  return outcome.kind === "ok" ? parseSearchBody(outcome.body) : outcome;
}
