import { describe, expect, it } from "vitest";
import { normalizeIsbn } from "./isbn";
import { SAMPLE_BOOKS } from "./sampleBooks";
import { STORAGE_KEY, isBook, loadCatalog, saveCatalog } from "./storage";
import type { Book } from "./types";

class MemoryStorage implements Storage {
  private readonly data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

class ThrowingStorage extends MemoryStorage {
  override getItem(): string | null {
    throw new DOMException("denied", "SecurityError");
  }
  override setItem(): void {
    throw new DOMException("full", "QuotaExceededError");
  }
}

const VALID_BOOK: Book = {
  id: "b1",
  title: "Clean Code",
  author: "Robert C. Martin",
  isbn: "978-0-13-235088-4",
  year: 2008,
  copies: 3,
};

function storageWith(value: string): MemoryStorage {
  const storage = new MemoryStorage();
  storage.setItem(STORAGE_KEY, value);
  return storage;
}

function envelope(books: unknown, version: unknown = 1): string {
  return JSON.stringify({ version, books });
}

describe("loadCatalog", () => {
  it("returns missing when nothing is stored (first visit)", () => {
    expect(loadCatalog(new MemoryStorage())).toEqual({ state: "missing" });
  });

  it("US1-AS2 returns the stored books for a valid envelope", () => {
    const storage = storageWith(envelope([VALID_BOOK]));

    expect(loadCatalog(storage)).toEqual({
      state: "stored",
      books: [VALID_BOOK],
    });
  });

  it("US1-AS3 returns an empty stored catalog for an empty envelope", () => {
    expect(loadCatalog(storageWith(envelope([])))).toEqual({
      state: "stored",
      books: [],
    });
  });

  it("loads a stored book whose year is later than the current year", () => {
    const future = { ...VALID_BOOK, year: new Date().getFullYear() + 1 };

    expect(loadCatalog(storageWith(envelope([future])))).toEqual({
      state: "stored",
      books: [future],
    });
  });

  it.each([
    ["invalid JSON", "{oops"],
    ["a bare array", JSON.stringify([VALID_BOOK])],
    ["null", "null"],
    ["an unknown version", envelope([VALID_BOOK], 2)],
    ["a non-array books field", envelope({ 0: VALID_BOOK })],
    ["duplicate ids", envelope([VALID_BOOK, { ...VALID_BOOK, isbn: "0-201-63361-2" }])],
  ])("US1-AS4 returns unreadable for %s", (_label, raw) => {
    expect(loadCatalog(storageWith(raw))).toEqual({ state: "unreadable" });
  });

  it.each([
    ["Book.id empty", { id: "" }],
    ["Book.title blank", { title: "   " }],
    ["Book.author blank", { author: "" }],
    ["Book.isbn bad check digit", { isbn: "9780132350885" }],
    ["Book.year 999", { year: 999 }],
    ["Book.year 1.5", { year: 1.5 }],
    ["Book.year as a string", { year: "2001" }],
    ["Book.copies 0", { copies: 0 }],
    ["Book.copies 1.5", { copies: 1.5 }],
  ])(
    "returns unreadable when any book fails a rule (%s)",
    (_label, override) => {
      const books = [
        { ...VALID_BOOK, id: "ok", isbn: "0-201-63361-2" },
        { ...VALID_BOOK, ...override },
      ];

      expect(loadCatalog(storageWith(envelope(books)))).toEqual({
        state: "unreadable",
      });
    },
  );

  it("returns unreadable when storage access throws", () => {
    expect(loadCatalog(new ThrowingStorage())).toEqual({ state: "unreadable" });
  });
});

describe("saveCatalog", () => {
  it("writes a version 1 envelope under the catalog key", () => {
    const storage = new MemoryStorage();

    saveCatalog([VALID_BOOK], storage);

    expect(JSON.parse(storage.getItem(STORAGE_KEY) ?? "")).toEqual({
      version: 1,
      books: [VALID_BOOK],
    });
  });

  it("does not throw when storage cannot be written", () => {
    expect(() => {
      saveCatalog([VALID_BOOK], new ThrowingStorage());
    }).not.toThrow();
  });
});

describe("isBook", () => {
  it("accepts a valid book with or without a year", () => {
    expect(isBook(VALID_BOOK)).toBe(true);
    expect(isBook({ ...VALID_BOOK, year: null })).toBe(true);
  });

  it("rejects values that are not objects or miss fields", () => {
    expect(isBook(null)).toBe(false);
    expect(isBook("book")).toBe(false);
    const withoutCopies: Partial<Book> = { ...VALID_BOOK };
    delete withoutCopies.copies;
    expect(isBook(withoutCopies)).toBe(false);
  });
});

describe("SAMPLE_BOOKS", () => {
  it("are all valid books with distinct ids and ISBNs", () => {
    expect(SAMPLE_BOOKS.every((b) => isBook(b))).toBe(true);
    expect(new Set(SAMPLE_BOOKS.map((b) => b.id)).size).toBe(SAMPLE_BOOKS.length);
    expect(new Set(SAMPLE_BOOKS.map((b) => normalizeIsbn(b.isbn))).size).toBe(
      SAMPLE_BOOKS.length,
    );
  });

  it("include at least one book without a publication year", () => {
    expect(SAMPLE_BOOKS.some((b) => b.year === null)).toBe(true);
  });
});
