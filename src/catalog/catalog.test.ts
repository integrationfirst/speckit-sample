import { describe, expect, it } from "vitest";
import {
  filterBooks,
  filterBySubjects,
  keepAvailable,
  sortBooks,
  subjectKey,
  subjectOptions,
} from "./catalog";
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

function withSubjects(id: string, title: string, subjects?: string[]): Book {
  const base = book(id, title);
  return subjects === undefined ? base : { ...base, openLibrary: { subjects } };
}

describe("subjectKey", () => {
  it("trims and lower-cases a subject", () => {
    expect(subjectKey("  Software Engineering ")).toBe("software engineering");
  });

  it("returns an empty key for a blank subject", () => {
    expect(subjectKey("")).toBe("");
    expect(subjectKey("   ")).toBe("");
  });

  it("does not collapse internal spaces", () => {
    expect(subjectKey("a  b")).toBe("a  b");
  });
});

describe("subjectOptions", () => {
  it("AS1 lists distinct subjects A–Z with book counts", () => {
    const books = [
      withSubjects("1", "One", ["Software engineering", "Agile software development"]),
      withSubjects("2", "Two", ["Software engineering", "Computer software"]),
      withSubjects("3", "Three", ["Software engineering"]),
    ];

    expect(subjectOptions(books)).toEqual([
      { key: "agile software development", label: "Agile software development", count: 1 },
      { key: "computer software", label: "Computer software", count: 1 },
      { key: "software engineering", label: "Software engineering", count: 3 },
    ]);
  });

  it("AS4 merges case and surrounding-space variants", () => {
    const books = [
      withSubjects("1", "One", ["Software engineering"]),
      withSubjects("2", "Two", ["software engineering "]),
    ];

    const options = subjectOptions(books);
    expect(options).toHaveLength(1);
    expect(options[0]?.key).toBe("software engineering");
    expect(options[0]?.count).toBe(2);
  });

  it("AS5 labels with the most-used spelling", () => {
    const books = [
      withSubjects("1", "One", ["software engineering"]),
      withSubjects("2", "Two", ["Software engineering"]),
      withSubjects("3", "Three", ["Software engineering "]),
    ];

    expect(subjectOptions(books)).toEqual([
      { key: "software engineering", label: "Software engineering", count: 3 },
    ]);
  });

  it("AS5 breaks a tie with the spelling first A–Z", () => {
    expect(
      subjectOptions([
        withSubjects("1", "One", ["software Engineering"]),
        withSubjects("2", "Two", ["Software engineering"]),
      ])[0]?.label,
    ).toBe("Software engineering");
    // The collator calls these equal; code-unit order decides (research R-04).
    expect(
      subjectOptions([
        withSubjects("1", "One", ["history"]),
        withSubjects("2", "Two", ["History"]),
      ])[0]?.label,
    ).toBe("History");
    expect(
      subjectOptions([
        withSubjects("1", "One", ["History"]),
        withSubjects("2", "Two", ["history"]),
      ])[0]?.label,
    ).toBe("History");
  });

  it("counts a book once per subject key", () => {
    const books = [
      withSubjects("1", "One", ["History", "history ", "HISTORY"]),
      withSubjects("2", "Two", ["history"]),
    ];

    expect(subjectOptions(books)).toEqual([
      { key: "history", label: "history", count: 2 },
    ]);
  });

  it("ignores empty and whitespace-only subjects", () => {
    const books = [withSubjects("1", "One", ["", "   ", "Art"])];

    expect(subjectOptions(books)).toEqual([{ key: "art", label: "Art", count: 1 }]);
  });

  it("returns [] for books without subjects", () => {
    expect(subjectOptions([])).toEqual([]);
    expect(
      subjectOptions([
        book("1", "Plain"),
        { ...book("2", "Extras"), openLibrary: { pages: 10 } },
        withSubjects("3", "Empty", []),
      ]),
    ).toEqual([]);
  });

  it("trims labels", () => {
    expect(subjectOptions([withSubjects("1", "One", ["  Art  "])])[0]?.label).toBe("Art");
  });
});

describe("filterBySubjects", () => {
  const books = [
    withSubjects("1", "Alpha", ["Art"]),
    withSubjects("2", "Beta", ["History"]),
    withSubjects("3", "Gamma", ["Science", "art"]),
    withSubjects("4", "Delta"),
  ];

  function titles(selected: string[]) {
    return filterBySubjects(books, selected).map((b) => b.title);
  }

  it("AS2 keeps books with any selected subject in input order", () => {
    expect(titles(["history", "science"])).toEqual(["Beta", "Gamma"]);
  });

  it("excludes books without subjects when a subject is selected", () => {
    expect(titles(["art"])).toEqual(["Alpha", "Gamma"]);
  });

  it("empty selection keeps every book", () => {
    const result = filterBySubjects(books, []);
    expect(result).toEqual(books);
    expect(result).not.toBe(books);
  });

  it("matches case- and space-insensitively", () => {
    const variants = [withSubjects("1", "Alpha", [" ART "])];
    expect(filterBySubjects(variants, ["art"]).map((b) => b.title)).toEqual(["Alpha"]);
  });
});

describe("keepAvailable", () => {
  const options = [
    { key: "art", label: "Art", count: 1 },
    { key: "history", label: "History", count: 2 },
  ];

  it("AS7 drops keys without an option", () => {
    expect(keepAvailable(["art", "gone", "history"], options)).toEqual(["art", "history"]);
    expect(keepAvailable(["gone"], [])).toEqual([]);
  });

  it("returns the same array when nothing is dropped", () => {
    const selected = ["history"];
    expect(keepAvailable(selected, options)).toBe(selected);
    const empty: string[] = [];
    expect(keepAvailable(empty, [])).toBe(empty);
  });
});

describe("search and subjects combined", () => {
  it("AS9 search and subjects must both match", () => {
    const books = [
      { ...withSubjects("1", "Zeta Code", ["Programming"]), author: "Ann" },
      { ...withSubjects("2", "Clean Code", ["Programming"]), author: "Bob" },
      { ...withSubjects("3", "Code Art", ["Art"]), author: "Cy" },
      { ...withSubjects("4", "Poems", ["Programming"]), author: "Di" },
    ];

    expect(
      filterBySubjects(filterBooks(sortBooks(books), "code"), ["programming"]).map(
        (b) => b.title,
      ),
    ).toEqual(["Clean Code", "Zeta Code"]);
  });
});
