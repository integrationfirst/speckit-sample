import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SAMPLE_BOOKS } from "./sampleBooks";
import { STORAGE_KEY } from "./storage";
import type { Book, BookFields } from "./types";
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
