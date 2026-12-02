import { normalizeIsbn } from "./isbn";
import type { OpenLibraryDetails } from "./types";

export const OPEN_LIBRARY_ORIGIN = "https://openlibrary.org";
export const COVERS_ORIGIN = "https://covers.openlibrary.org";
export const LOOKUP_TIMEOUT_MS = 10_000;

/** At most this many subjects are kept (FR-001). */
export const MAX_SUBJECTS = 5;

/**
 * The only addresses that may reach `href` / `src` (plan "Security note"):
 * shared with storage so tampered data is held to the same rules on load.
 */
export const BOOK_PAGE_URL = /^https:\/\/openlibrary\.org\/books\/OL\d+M$/;
const BOOK_KEY = /^\/books\/OL\d+M$/;
const COVER_URL = /^https:\/\/covers\.openlibrary\.org\/b\/id\/(\d+)-[SML]\.jpg$/;

/** True for a positive safe integer (pages, cover id). */
export function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1;
}

/** Cover image address by id (research R-03); `default=false` makes a missing cover a 404. */
export function coverUrl(coverId: number, size: "S" | "M"): string {
  return `${COVERS_ORIGIN}/b/id/${String(coverId)}-${size}.jpg?default=false`;
}

/** Form-ready strings from one Open Library record (data-model.md "LookupDetails"). */
export interface LookupDetails {
  title: string;
  author: string;
  year: string;
}

/** Result of a lookup; never thrown (research R-04). */
export type LookupOutcome =
  | { kind: "found"; details: LookupDetails; openLibrary: OpenLibraryDetails | undefined }
  | { kind: "not-found" }
  | { kind: "unreachable" }
  | { kind: "cancelled" };

const TIMED_OUT = Symbol("timed out");
const CALLER_ABORTED = Symbol("caller aborted");

/** True for a plain (non-array, non-null) object. */
export function isRecord(value: unknown): value is Record<string, unknown> {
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

/** Non-empty trimmed `name`s of `[{ name }]`, in order; anything else is skipped. */
function names(items: unknown): string[] {
  if (!Array.isArray(items)) {
    return [];
  }
  const list: readonly unknown[] = items;
  const found: string[] = [];
  for (const item of list) {
    if (isRecord(item) && typeof item.name === "string") {
      const name = item.name.trim();
      if (name !== "") {
        found.push(name);
      }
    }
  }
  return found;
}

function authorNames(authors: unknown): string {
  return names(authors).join(", ");
}

function trimmedText(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const text = value.trim();
  return text === "" ? undefined : text;
}

/** Id from the first of cover.medium → small → large that is an Open Library cover URL. */
function coverIdOf(cover: unknown): number | undefined {
  if (!isRecord(cover)) {
    return undefined;
  }
  for (const size of ["medium", "small", "large"] as const) {
    const url = cover[size];
    const match = typeof url === "string" ? COVER_URL.exec(url) : null;
    const id = Number(match?.[1]);
    if (isPositiveInteger(id)) {
      return id;
    }
  }
  return undefined;
}

/**
 * Narrows one record to the extra details kept with a saved book (research
 * R-02). Missing or wrongly typed values are left out; returns `undefined`
 * when nothing is kept. Never throws.
 */
export function toOpenLibraryDetails(entry: unknown): OpenLibraryDetails | undefined {
  if (!isRecord(entry)) {
    return undefined;
  }
  const details: OpenLibraryDetails = {};
  const subtitle = trimmedText(entry.subtitle);
  if (subtitle !== undefined) {
    details.subtitle = subtitle;
  }
  const publishers = names(entry.publishers);
  if (publishers.length > 0) {
    details.publisher = publishers.join(", ");
  }
  const publishDate = trimmedText(entry.publish_date);
  if (publishDate !== undefined) {
    details.publishDate = publishDate;
  }
  if (isPositiveInteger(entry.number_of_pages)) {
    details.pages = entry.number_of_pages;
  }
  const subjects = names(entry.subjects).slice(0, MAX_SUBJECTS);
  if (subjects.length > 0) {
    details.subjects = subjects;
  }
  const coverId = coverIdOf(entry.cover);
  if (coverId !== undefined) {
    details.coverId = coverId;
  }
  if (typeof entry.key === "string" && BOOK_KEY.test(entry.key)) {
    details.url = `${OPEN_LIBRARY_ORIGIN}${entry.key}`;
  }
  return Object.keys(details).length > 0 ? details : undefined;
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
  const record = body[key];
  const details = toLookupDetails(record);
  return details === null
    ? { kind: "unreachable" }
    : { kind: "found", details, openLibrary: toOpenLibraryDetails(record) };
}

/** Result of one JSON request to Open Library; never thrown (data-model.md "FetchJsonOutcome"). */
export type FetchJsonOutcome =
  | { kind: "ok"; body: unknown }
  | { kind: "unreachable" }
  | { kind: "timeout" }
  | { kind: "cancelled" };

export interface FetchJsonOptions {
  signal?: AbortSignal;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

/**
 * GETs `url` as JSON with a timeout and caller cancellation (research R-02).
 * Never rejects. Non-2xx, a network error or a body that is not JSON →
 * unreachable.
 */
export async function fetchJson(
  url: string,
  options: FetchJsonOptions = {},
): Promise<FetchJsonOutcome> {
  const { signal, fetchFn = globalThis.fetch, timeoutMs = LOOKUP_TIMEOUT_MS } = options;
  if (signal?.aborted === true) {
    return { kind: "cancelled" };
  }

  const controller = new AbortController();
  // The abort reason records the first cause: timeout → timeout, caller → cancelled.
  const timer = setTimeout(() => {
    controller.abort(TIMED_OUT);
  }, timeoutMs);
  const forwardAbort = () => {
    controller.abort(CALLER_ABORTED);
  };
  signal?.addEventListener("abort", forwardAbort, { once: true });

  try {
    const response = await fetchFn(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return { kind: "unreachable" };
    }
    const body: unknown = await response.json();
    return { kind: "ok", body };
  } catch {
    const reason: unknown = controller.signal.reason;
    if (reason === CALLER_ABORTED) {
      return { kind: "cancelled" };
    }
    return reason === TIMED_OUT ? { kind: "timeout" } : { kind: "unreachable" };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forwardAbort);
  }
}

/** Never rejects (research R-03, R-04). `isbn` may contain hyphens/spaces; it is normalised. */
export async function lookupIsbn(
  isbn: string,
  options: FetchJsonOptions = {},
): Promise<LookupOutcome> {
  const normalized = normalizeIsbn(isbn);
  const outcome = await fetchJson(lookupUrl(normalized), options);
  switch (outcome.kind) {
    case "ok":
      return classify(outcome.body, normalized);
    case "timeout": // 003 shares one message for a network error and a timeout.
    case "unreachable":
      return { kind: "unreachable" };
    case "cancelled":
      return { kind: "cancelled" };
  }
}
