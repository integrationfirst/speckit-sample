import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SAMPLE_BOOKS } from "./sampleBooks";
import { STORAGE_KEY } from "./storage";
import type { Book, BookFields, OpenLibraryDetails } from "./types";
import { useCatalog } from "./useCatalog";

const STORED_BOOK: Book = {
  id: "stored-1",
  title: "Domain-Driven Design",
  author: "Eric Evans",
  isbn: "978-0-321-12521-7",
  year: 2003,
  copies: 2,
};

function store(books: readonly Book[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, books }));
}

describe("useCatalog: loading", () => {
  it("US1-AS1 starts with the sample books on a first visit", () => {
    const { result } = renderHook(() => useCatalog());

    expect(result.current.books).toEqual(SAMPLE_BOOKS);
  });

  it("US1-AS2 returns the stored catalog", () => {
    store([STORED_BOOK]);

    const { result } = renderHook(() => useCatalog());

    expect(result.current.books).toEqual([STORED_BOOK]);
  });

  it("US1-AS3 returns an empty stored catalog without adding samples", () => {
    store([]);

    const { result } = renderHook(() => useCatalog());

    expect(result.current.books).toEqual([]);
  });

  it("US1-AS4 shows the samples for unreadable data and leaves it untouched", () => {
    localStorage.setItem(STORAGE_KEY, "{oops");

    const { result } = renderHook(() => useCatalog());

    expect(result.current.books).toEqual(SAMPLE_BOOKS);
    expect(localStorage.getItem(STORAGE_KEY)).toBe("{oops");
  });
});

const NEW_FIELDS: BookFields = {
  title: "Refactoring Databases",
  author: "Scott Ambler",
  isbn: "978-0-321-29353-4",
  year: 2006,
  copies: 1,
};

function storedBooks(): unknown {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw === null ? null : (JSON.parse(raw) as { books: unknown }).books;
}

describe("useCatalog: addBook", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("US2-AS1 adds the book with a new id, returns it and stores the catalog", () => {
    const { result } = renderHook(() => useCatalog());

    let added: Book | undefined;
    act(() => {
      added = result.current.addBook(NEW_FIELDS);
    });

    expect(added).toMatchObject(NEW_FIELDS);
    expect(added?.id).toBeTruthy();
    expect(SAMPLE_BOOKS.map((b) => b.id)).not.toContain(added?.id);
    expect(result.current.books).toHaveLength(SAMPLE_BOOKS.length + 1);
    expect(result.current.books).toContainEqual(added);
    expect(storedBooks()).toEqual(result.current.books);
  });

  it("keeps the book for this visit when storage cannot be written", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const { result } = renderHook(() => useCatalog());

    act(() => {
      result.current.addBook(NEW_FIELDS);
    });

    expect(result.current.books).toHaveLength(SAMPLE_BOOKS.length + 1);
  });
});

describe("useCatalog: updateBook", () => {
  it("US4-AS2 replaces the book's fields, keeps its id and stores the catalog", () => {
    store([STORED_BOOK]);
    const { result } = renderHook(() => useCatalog());

    act(() => {
      result.current.updateBook(STORED_BOOK.id, NEW_FIELDS);
    });

    expect(result.current.books).toEqual([{ id: STORED_BOOK.id, ...NEW_FIELDS }]);
    expect(storedBooks()).toEqual([{ id: STORED_BOOK.id, ...NEW_FIELDS }]);
  });

  it("ignores an unknown id", () => {
    store([STORED_BOOK]);
    const { result } = renderHook(() => useCatalog());

    act(() => {
      result.current.updateBook("missing", NEW_FIELDS);
    });

    expect(result.current.books).toEqual([STORED_BOOK]);
  });
});

const EXTRAS: OpenLibraryDetails = {
  subtitle: "Tackling Complexity in the Heart of Software",
  publisher: "Addison-Wesley",
  coverId: 123,
  url: "https://openlibrary.org/books/OL1M",
};

function storedEnvelope(): { version: unknown; books: unknown } | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw === null ? null : (JSON.parse(raw) as { version: unknown; books: unknown });
}

describe("useCatalog: Open Library details", () => {
  it("AS1 addBook(fields, openLibrary) returns and stores the book with its details", () => {
    store([]);
    const { result } = renderHook(() => useCatalog());

    let added: Book | undefined;
    act(() => {
      added = result.current.addBook(NEW_FIELDS, EXTRAS);
    });

    expect(added).toEqual({ id: expect.any(String) as unknown, ...NEW_FIELDS, openLibrary: EXTRAS });
    expect(result.current.books).toEqual([added]);
    expect(storedEnvelope()).toEqual({ version: 2, books: [added] });
  });

  it("addBook(fields) stores a book with no openLibrary property", () => {
    store([]);
    const { result } = renderHook(() => useCatalog());

    let added: Book | undefined;
    act(() => {
      added = result.current.addBook(NEW_FIELDS);
    });

    expect(added).not.toHaveProperty("openLibrary");
    const raw = localStorage.getItem(STORAGE_KEY) ?? "";
    expect(raw).not.toContain("openLibrary");
  });

  it("FR-003 updateBook keeps a looked-up book's openLibrary unchanged", () => {
    const lookedUp: Book = { ...STORED_BOOK, openLibrary: EXTRAS };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, books: [lookedUp] }));
    const { result } = renderHook(() => useCatalog());

    act(() => {
      result.current.updateBook(lookedUp.id, { ...NEW_FIELDS, copies: 7 });
    });

    const expected = { id: lookedUp.id, ...NEW_FIELDS, copies: 7, openLibrary: EXTRAS };
    expect(result.current.books).toEqual([expected]);
    expect(storedEnvelope()).toEqual({ version: 2, books: [expected] });
  });

  it("AS3 updateBook(id, fields, extras) replaces and stores the extras", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, books: [STORED_BOOK] }));
    const { result } = renderHook(() => useCatalog());

    act(() => {
      result.current.updateBook(STORED_BOOK.id, NEW_FIELDS, EXTRAS);
    });

    const expected = { id: STORED_BOOK.id, ...NEW_FIELDS, openLibrary: EXTRAS };
    expect(result.current.books).toEqual([expected]);
    expect(storedEnvelope()).toEqual({ version: 2, books: [expected] });
  });

  it("edge case updateBook with extras replaces old extras as a whole", () => {
    const lookedUp: Book = { ...STORED_BOOK, openLibrary: EXTRAS };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, books: [lookedUp] }));
    const { result } = renderHook(() => useCatalog());
    const fresh: OpenLibraryDetails = { pages: 431, subjects: ["Software design"] };

    act(() => {
      result.current.updateBook(lookedUp.id, NEW_FIELDS, fresh);
    });

    const expected = { id: lookedUp.id, ...NEW_FIELDS, openLibrary: fresh };
    expect(result.current.books).toEqual([expected]);
    expect(storedEnvelope()).toEqual({ version: 2, books: [expected] });
  });

  it("edge case updateBook with null removes openLibrary", () => {
    const lookedUp: Book = { ...STORED_BOOK, openLibrary: EXTRAS };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, books: [lookedUp] }));
    const { result } = renderHook(() => useCatalog());

    act(() => {
      result.current.updateBook(lookedUp.id, NEW_FIELDS, null);
    });

    const expected = { id: lookedUp.id, ...NEW_FIELDS };
    expect(result.current.books).toEqual([expected]);
    expect(result.current.books[0]).not.toHaveProperty("openLibrary");
    expect(storedEnvelope()).toEqual({ version: 2, books: [expected] });
    expect(localStorage.getItem(STORAGE_KEY) ?? "").not.toContain("openLibrary");
  });

  it("AS9 loading a version 1 catalog does not write to storage", () => {
    store([STORED_BOOK]);
    const before = localStorage.getItem(STORAGE_KEY);

    const { result } = renderHook(() => useCatalog());

    expect(result.current.books).toEqual([STORED_BOOK]);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before);
  });

  const SECOND: Book = {
    id: "stored-2",
    title: "Working Effectively with Legacy Code",
    author: "Michael Feathers",
    isbn: "978-0-13-117705-5",
    year: 2004,
    copies: 1,
  };

  it.each([
    [
      "add",
      (c: ReturnType<typeof useCatalog>) => {
        c.addBook(NEW_FIELDS);
      },
      3,
    ],
    [
      "edit",
      (c: ReturnType<typeof useCatalog>) => {
        c.updateBook(STORED_BOOK.id, { ...NEW_FIELDS, copies: 5 });
      },
      2,
    ],
    [
      "remove",
      (c: ReturnType<typeof useCatalog>) => {
        c.removeBook(SECOND.id);
      },
      1,
    ],
  ] as const)(
    "AS10 the first %s on a loaded version 1 catalog saves version 2 with every book kept",
    (_kind, change, count) => {
      store([STORED_BOOK, SECOND]);
      const { result } = renderHook(() => useCatalog());

      act(() => {
        change(result.current);
      });

      const stored = storedEnvelope();
      expect(stored?.version).toBe(2);
      expect(stored?.books).toEqual(result.current.books);
      expect(result.current.books).toHaveLength(count);
    },
  );
});

describe("useCatalog: removeBook", () => {
  it("US5-AS2 removes the book and stores the catalog", () => {
    const { result } = renderHook(() => useCatalog());

    act(() => {
      result.current.removeBook("sample-1");
    });

    expect(result.current.books.map((b) => b.id)).not.toContain("sample-1");
    expect(result.current.books).toHaveLength(SAMPLE_BOOKS.length - 1);
    expect(storedBooks()).toEqual(result.current.books);
  });

  it("US5-AS4 removing the last book stores an empty catalog", () => {
    store([STORED_BOOK]);
    const { result } = renderHook(() => useCatalog());

    act(() => {
      result.current.removeBook(STORED_BOOK.id);
    });

    expect(result.current.books).toEqual([]);
    expect(storedBooks()).toEqual([]);
  });

  it("ignores an unknown id", () => {
    store([STORED_BOOK]);
    const { result } = renderHook(() => useCatalog());

    act(() => {
      result.current.removeBook("missing");
    });

    expect(result.current.books).toEqual([STORED_BOOK]);
  });
});
