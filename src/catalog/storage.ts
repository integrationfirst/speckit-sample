import { isValidIsbn } from "./isbn";
import { BOOK_PAGE_URL, MAX_SUBJECTS, isPositiveInteger } from "./openLibrary";
import type { Book, OpenLibraryDetails } from "./types";

export const STORAGE_KEY = "library-catalog";

/** Every save writes this version; version 1 is still read (research R-06). */
const STORAGE_VERSION = 2;
const LEGACY_VERSION = 1;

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

function isOptional(value: unknown, check: (v: unknown) => boolean): boolean {
  return value === undefined || check(value);
}

/**
 * True when every present property satisfies data-model.md
 * "OpenLibraryDetails". `url` and `coverId` are re-checked so tampered storage
 * cannot put an arbitrary address into `href` or `src`. Unknown properties are
 * allowed here and dropped by the loader.
 */
export function isOpenLibraryDetails(value: unknown): value is OpenLibraryDetails {
  if (!isRecord(value)) {
    return false;
  }
  const { subtitle, publisher, publishDate, pages, subjects, coverId, url } = value;
  return (
    isOptional(subtitle, isNonBlankString) &&
    isOptional(publisher, isNonBlankString) &&
    isOptional(publishDate, isNonBlankString) &&
    isOptional(pages, isPositiveInteger) &&
    isOptional(coverId, isPositiveInteger) &&
    (url === undefined || (typeof url === "string" && BOOK_PAGE_URL.test(url))) &&
    (subjects === undefined ||
      (Array.isArray(subjects) &&
        subjects.length >= 1 &&
        subjects.length <= MAX_SUBJECTS &&
        subjects.every(isNonBlankString)))
  );
}

/** A copy holding only the known properties, or `undefined` when none is present. */
function knownDetails(details: OpenLibraryDetails): OpenLibraryDetails | undefined {
  const copy: OpenLibraryDetails = {};
  const { subtitle, publisher, publishDate, pages, subjects, coverId, url } = details;
  if (subtitle !== undefined) copy.subtitle = subtitle;
  if (publisher !== undefined) copy.publisher = publisher;
  if (publishDate !== undefined) copy.publishDate = publishDate;
  if (pages !== undefined) copy.pages = pages;
  if (subjects !== undefined) copy.subjects = [...subjects];
  if (coverId !== undefined) copy.coverId = coverId;
  if (url !== undefined) copy.url = url;
  return Object.keys(copy).length > 0 ? copy : undefined;
}

function defaultStorage(): Storage {
  return window.localStorage;
}

/** One stored book in the in-memory form, or `null` if it breaks a rule. */
function readBook(candidate: unknown, version: number): Book | null {
  if (!isBook(candidate)) {
    return null;
  }
  const book: Book = {
    id: candidate.id,
    title: candidate.title,
    author: candidate.author,
    isbn: candidate.isbn,
    year: candidate.year,
    copies: candidate.copies,
  };
  // Version 1 books never carry extras; anything there is ignored like any unknown property.
  if (version === LEGACY_VERSION) {
    return book;
  }
  const extras: unknown = candidate.openLibrary;
  if (extras === undefined) {
    return book;
  }
  if (!isOpenLibraryDetails(extras)) {
    return null;
  }
  const openLibrary = knownDetails(extras);
  return openLibrary === undefined ? book : { ...book, openLibrary };
}

function parseBooks(raw: string): Book[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) {
    return null;
  }
  const { version, books } = parsed;
  if (
    (version !== STORAGE_VERSION && version !== LEGACY_VERSION) ||
    !Array.isArray(books)
  ) {
    return null;
  }
  const list: readonly unknown[] = books;
  const valid: Book[] = [];
  const ids = new Set<string>();
  for (const candidate of list) {
    const book = readBook(candidate, version);
    if (book === null || ids.has(book.id)) {
      return null;
    }
    ids.add(book.id);
    valid.push(book);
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

/**
 * Writes the whole catalog, always as version 2, so a version 1 catalog is
 * upgraded at its first change (FR-010). Failures are ignored so the visit keeps working.
 */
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
