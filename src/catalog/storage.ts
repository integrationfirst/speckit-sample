import { isValidIsbn } from "./isbn";
import type { Book } from "./types";

export const STORAGE_KEY = "library-catalog";

const STORAGE_VERSION = 1;

export type LoadResult =
  | { state: "missing" }
  | { state: "stored"; books: Book[] }
  | { state: "unreadable" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonBlankString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

/**
 * True when `value` is a stored book that satisfies data-model.md "Book".
 * The current-year and ISBN-uniqueness rules are not re-checked for stored
 * data (data-model.md "Stored form").
 */
export function isBook(value: unknown): value is Book {
  if (!isRecord(value)) {
    return false;
  }
  const { id, title, author, isbn, year, copies } = value;
  return (
    isNonBlankString(id) &&
    isNonBlankString(title) &&
    isNonBlankString(author) &&
    typeof isbn === "string" &&
    isValidIsbn(isbn) &&
    (year === null ||
      (typeof year === "number" &&
        Number.isInteger(year) &&
        year >= 1000 &&
        year <= 9999)) &&
    typeof copies === "number" &&
    Number.isInteger(copies) &&
    copies >= 1
  );
}

function defaultStorage(): Storage {
  return window.localStorage;
}

function parseBooks(raw: string): Book[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || parsed.version !== STORAGE_VERSION) {
    return null;
  }
  const { books } = parsed;
  if (!Array.isArray(books)) {
    return null;
  }
  const valid: Book[] = [];
  const ids = new Set<string>();
  for (const candidate of books as unknown[]) {
    if (!isBook(candidate) || ids.has(candidate.id)) {
      return null;
    }
    ids.add(candidate.id);
    valid.push({
      id: candidate.id,
      title: candidate.title,
      author: candidate.author,
      isbn: candidate.isbn,
      year: candidate.year,
      copies: candidate.copies,
    });
  }
  return valid;
}

/** Reads the stored catalog. Never throws (data-model.md "Load states"). */
export function loadCatalog(storage?: Storage): LoadResult {
  let raw: string | null;
  try {
    raw = (storage ?? defaultStorage()).getItem(STORAGE_KEY);
  } catch {
    return { state: "unreadable" };
  }
  if (raw === null) {
    return { state: "missing" };
  }
  const books = parseBooks(raw);
  return books === null ? { state: "unreadable" } : { state: "stored", books };
}

/** Writes the whole catalog. Failures are ignored so the visit keeps working. */
export function saveCatalog(books: readonly Book[], storage?: Storage): void {
  try {
    (storage ?? defaultStorage()).setItem(
      STORAGE_KEY,
      JSON.stringify({ version: STORAGE_VERSION, books }),
    );
  } catch {
    // Storage unavailable or full: changes live only for this visit (FR-005 edge case).
  }
}
