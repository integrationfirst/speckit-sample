import { describe, expect, it } from "vitest";
import { normalizeIsbn } from "./isbn";
import { SAMPLE_BOOKS } from "./sampleBooks";
import {
  STORAGE_KEY,
  isBook,
  isOpenLibraryDetails,
  loadCatalog,
  saveCatalog,
} from "./storage";
import type { Book, OpenLibraryDetails } from "./types";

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
    ["an unknown version", envelope([VALID_BOOK], 3)],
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

const FULL_EXTRAS: OpenLibraryDetails = {
  subtitle: "A Handbook of Agile Software Craftsmanship",
  publisher: "Prentice Hall, Pearson Education",
  publishDate: "July 2008",
  pages: 431,
  subjects: ["Agile", "Software", "Reliability", "Engineering", "Quality"],
  coverId: 8065615,
  url: "https://openlibrary.org/books/OL22853304M",
};

const LOOKED_UP_BOOK: Book = { ...VALID_BOOK, openLibrary: FULL_EXTRAS };

/** A version 2 envelope whose one book has FULL_EXTRAS with some fields replaced. */
function withExtras(override: Record<string, unknown>): string {
  return envelope([{ ...VALID_BOOK, openLibrary: { ...FULL_EXTRAS, ...override } }], 2);
}

describe("loadCatalog: version 2 and the version 1 upgrade", () => {
  it("AS4 round-trips openLibrary in a version 2 envelope", () => {
    const storage = new MemoryStorage();

    saveCatalog([LOOKED_UP_BOOK], storage);

    expect(loadCatalog(storage)).toEqual({ state: "stored", books: [LOOKED_UP_BOOK] });
  });

  it("AS9 reads a version 1 envelope with every book intact and no openLibrary", () => {
    const other = { ...VALID_BOOK, id: "b2", isbn: "0-201-63361-2", year: null };
    const storage = storageWith(
      envelope([{ ...VALID_BOOK, openLibrary: FULL_EXTRAS }, other], 1),
    );

    const loaded = loadCatalog(storage);

    expect(loaded).toEqual({ state: "stored", books: [VALID_BOOK, other] });
    if (loaded.state === "stored") {
      expect(loaded.books[0]).not.toHaveProperty("openLibrary");
    }
  });

  it("AS9 loading never writes, so a version 1 envelope stays as it was", () => {
    const raw = envelope([VALID_BOOK], 1);
    const storage = storageWith(raw);

    loadCatalog(storage);

    expect(storage.getItem(STORAGE_KEY)).toBe(raw);
  });

  it("loads a version 2 book without openLibrary", () => {
    const loaded = loadCatalog(storageWith(envelope([VALID_BOOK], 2)));

    expect(loaded).toEqual({ state: "stored", books: [VALID_BOOK] });
    if (loaded.state === "stored") {
      expect(loaded.books[0]).not.toHaveProperty("openLibrary");
    }
  });

  it("reads openLibrary: {} as absent", () => {
    const loaded = loadCatalog(
      storageWith(envelope([{ ...VALID_BOOK, openLibrary: {} }], 2)),
    );

    expect(loaded).toEqual({ state: "stored", books: [VALID_BOOK] });
    if (loaded.state === "stored") {
      expect(loaded.books[0]).not.toHaveProperty("openLibrary");
    }
  });

  it("drops unknown properties inside openLibrary and on the book", () => {
    const loaded = loadCatalog(
      storageWith(
        envelope(
          [{ ...VALID_BOOK, extra: 1, openLibrary: { ...FULL_EXTRAS, image: "data:…" } }],
          2,
        ),
      ),
    );

    expect(loaded).toEqual({ state: "stored", books: [LOOKED_UP_BOOK] });
  });

  it.each([
    ["version 3", envelope([LOOKED_UP_BOOK], 3)],
    ["url on another host", withExtras({ url: "https://example.com/books/OL1M" })],
    ["url javascript:", withExtras({ url: "javascript:alert(1)" })],
    ["url to a work", withExtras({ url: "https://openlibrary.org/works/OL1W" })],
    ["coverId 0", withExtras({ coverId: 0 })],
    ["coverId 1.5", withExtras({ coverId: 1.5 })],
    ["coverId as a string", withExtras({ coverId: "8065615" })],
    ["6 subjects", withExtras({ subjects: ["a", "b", "c", "d", "e", "f"] })],
    ["no subjects", withExtras({ subjects: [] })],
    ["a blank subject", withExtras({ subjects: ["a", " "] })],
    ['pages "431"', withExtras({ pages: "431" })],
    ["pages 0", withExtras({ pages: 0 })],
    ["a blank subtitle", withExtras({ subtitle: "  " })],
    ["a non-string publisher", withExtras({ publisher: 5 })],
    ["a blank publishDate", withExtras({ publishDate: "" })],
    ["a non-object openLibrary", envelope([{ ...VALID_BOOK, openLibrary: "x" }], 2)],
    ["an array openLibrary", envelope([{ ...VALID_BOOK, openLibrary: [] }], 2)],
    ["a null openLibrary", envelope([{ ...VALID_BOOK, openLibrary: null }], 2)],
  ])("edge case Unreadable stored data: %s → unreadable", (_label, raw) => {
    expect(loadCatalog(storageWith(raw))).toEqual({ state: "unreadable" });
  });
});

describe("isOpenLibraryDetails", () => {
  it("accepts full and partial details", () => {
    expect(isOpenLibraryDetails(FULL_EXTRAS)).toBe(true);
    expect(isOpenLibraryDetails({ url: "https://openlibrary.org/books/OL1M" })).toBe(true);
    expect(isOpenLibraryDetails({ coverId: 1 })).toBe(true);
  });

  it("rejects non-objects and values that could reach href or src unchecked", () => {
    expect(isOpenLibraryDetails(null)).toBe(false);
    expect(isOpenLibraryDetails("x")).toBe(false);
    expect(isOpenLibraryDetails({ url: "javascript:alert(1)" })).toBe(false);
    expect(isOpenLibraryDetails({ url: "https://openlibrary.org/books/OL1M/x" })).toBe(false);
    expect(isOpenLibraryDetails({ coverId: -1 })).toBe(false);
    expect(isOpenLibraryDetails({ coverId: Number.MAX_SAFE_INTEGER + 1 })).toBe(false);
  });
});

describe("saveCatalog", () => {
  it("AS10 writes a version 2 envelope under the catalog key", () => {
    const storage = new MemoryStorage();

    saveCatalog([VALID_BOOK], storage);

    expect(JSON.parse(storage.getItem(STORAGE_KEY) ?? "")).toEqual({
      version: 2,
      books: [VALID_BOOK],
    });
  });

  it("edge case Image storage: the stored envelope holds the cover id only, no image data", () => {
    const storage = new MemoryStorage();

    saveCatalog([LOOKED_UP_BOOK], storage);

    const raw = storage.getItem(STORAGE_KEY) ?? "";
    expect(JSON.parse(raw)).toEqual({ version: 2, books: [LOOKED_UP_BOOK] });
    expect(raw).toContain('"coverId":8065615');
    expect(raw).not.toMatch(/data:image|covers\.openlibrary\.org|base64/);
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
