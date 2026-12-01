import { describe, expect, it } from "vitest";
import { filterBooks, sortBooks } from "./catalog";
import type { Book } from "./types";

function book(id: string, title: string, author = "Author"): Book {
  return { id, title, author, isbn: "9780134685991", year: null, copies: 1 };
}

describe("sortBooks", () => {
  it("US1-AS1 sorts by title without regard to letter case", () => {
    const books = [book("1", "banana"), book("2", "Cherry"), book("3", "apple")];

    expect(sortBooks(books).map((b) => b.title)).toEqual([
      "apple",
      "banana",
      "Cherry",
    ]);
  });

  it("orders books with the same title by author", () => {
    const books = [
      book("1", "Same", "Zed"),
      book("2", "same", "adams"),
      book("3", "Same", "Moss"),
    ];

    expect(sortBooks(books).map((b) => b.author)).toEqual([
      "adams",
      "Moss",
      "Zed",
    ]);
  });

  it("orders books with the same title and author by id", () => {
    const books = [book("b", "T", "A"), book("a", "T", "A")];

    expect(sortBooks(books).map((b) => b.id)).toEqual(["a", "b"]);
  });

  it("returns a new array and does not mutate its input", () => {
    const books = [book("1", "B"), book("2", "A")];
    const sorted = sortBooks(books);

    expect(sorted).not.toBe(books);
    expect(books.map((b) => b.title)).toEqual(["B", "A"]);
  });
});

describe("filterBooks", () => {
  const books = [
    book("1", "Clean Code", "Robert C. Martin"),
    book("2", "Refactoring", "Martin Fowler"),
    book("3", "Effective Java", "Joshua Bloch"),
  ];

  function titles(query: string) {
    return filterBooks(books, query).map((b) => b.title);
  }

  it("US3-AS1 matches part of a title in any letter case", () => {
    expect(titles("CLEAN")).toEqual(["Clean Code"]);
    expect(titles("java")).toEqual(["Effective Java"]);
  });

  it("US3-AS2 matches part of an author's name", () => {
    expect(titles("fowler")).toEqual(["Refactoring"]);
    expect(titles("martin")).toEqual(["Clean Code", "Refactoring"]);
  });

  it("US3-AS3 returns nothing when no book matches", () => {
    expect(titles("zzz")).toEqual([]);
  });

  it("US3-AS4 returns every book for an empty or spaces-only query", () => {
    expect(filterBooks(books, "")).toEqual(books);
    expect(filterBooks(books, "   ")).toEqual(books);
  });

  it("ignores leading and trailing spaces in the query", () => {
    expect(titles("  code  ")).toEqual(["Clean Code"]);
  });

  it("keeps the input order", () => {
    expect(titles("e")).toEqual(["Clean Code", "Refactoring", "Effective Java"]);
  });
});
