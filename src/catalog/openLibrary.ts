import { normalizeIsbn } from "./isbn";

export const OPEN_LIBRARY_ORIGIN = "https://openlibrary.org";
export const LOOKUP_TIMEOUT_MS = 10_000;

/** Form-ready strings from one Open Library record (data-model.md "LookupDetails"). */
export interface LookupDetails {
  title: string;
  author: string;
  year: string;
}

/** Result of a lookup; never thrown (research R-04). */
export type LookupOutcome =
  | { kind: "found"; details: LookupDetails }
  | { kind: "not-found" }
  | { kind: "unreachable" }
  | { kind: "cancelled" };

const TIMED_OUT = Symbol("timed out");
const CALLER_ABORTED = Symbol("caller aborted");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** URL for a normalised ISBN (research R-01). */
export function lookupUrl(normalizedIsbn: string): string {
  return `${OPEN_LIBRARY_ORIGIN}/api/books?bibkeys=ISBN:${normalizedIsbn}&format=json&jscmd=data`;
}

/** First 4-digit year in free text, or "" (research R-02). */
export function firstYear(text: string): string {
  return /(?<!\d)\d{4}(?!\d)/.exec(text)?.[0] ?? "";
}

function authorNames(authors: unknown): string {
  if (!Array.isArray(authors)) {
    return "";
  }
  const names: string[] = [];
  for (const author of authors) {
    if (isRecord(author) && typeof author.name === "string") {
      const name = author.name.trim();
      if (name !== "") {
        names.push(name);
      }
    }
  }
  return names.join(", ");
}

/** Narrows one record to form strings (research R-02). Returns null if `entry` is not a plain object. */
export function toLookupDetails(entry: unknown): LookupDetails | null {
  if (!isRecord(entry)) {
    return null;
  }
  return {
    title: typeof entry.title === "string" ? entry.title.trim() : "",
    author: authorNames(entry.authors),
    year: typeof entry.publish_date === "string" ? firstYear(entry.publish_date) : "",
  };
}

function classify(body: unknown, normalizedIsbn: string): LookupOutcome {
  if (!isRecord(body)) {
    return { kind: "unreachable" };
  }
  const key = `ISBN:${normalizedIsbn}`;
  if (!Object.hasOwn(body, key)) {
    return { kind: "not-found" };
  }
  const details = toLookupDetails(body[key]);
  return details === null ? { kind: "unreachable" } : { kind: "found", details };
}

/** Never rejects (research R-03, R-04). `isbn` may contain hyphens/spaces; it is normalised. */
export async function lookupIsbn(
  isbn: string,
  options: {
    signal?: AbortSignal;
    fetchFn?: typeof fetch;
    timeoutMs?: number;
  } = {},
): Promise<LookupOutcome> {
  const { signal, fetchFn = globalThis.fetch, timeoutMs = LOOKUP_TIMEOUT_MS } = options;
  if (signal?.aborted === true) {
    return { kind: "cancelled" };
  }

  const normalized = normalizeIsbn(isbn);
  const controller = new AbortController();
  // The abort reason records the first cause: timeout → unreachable, caller → cancelled (R-03).
  const timer = setTimeout(() => {
    controller.abort(TIMED_OUT);
  }, timeoutMs);
  const forwardAbort = () => {
    controller.abort(CALLER_ABORTED);
  };
  signal?.addEventListener("abort", forwardAbort, { once: true });

  try {
    const response = await fetchFn(lookupUrl(normalized), {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return { kind: "unreachable" };
    }
    const body: unknown = await response.json();
    return classify(body, normalized);
  } catch {
    return controller.signal.reason === CALLER_ABORTED
      ? { kind: "cancelled" }
      : { kind: "unreachable" };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forwardAbort);
  }
}
