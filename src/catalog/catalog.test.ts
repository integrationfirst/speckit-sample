import { describe, expect, it } from "vitest";
import {
  NO_YEAR_RANGE,
  filterBooks,
  filterBooksByYear,
  isYearRangeActive,
  normalizeYearRange,
  sortBooks,
  yearOptions,
} from "./catalog";
import { SAMPLE_BOOKS } from "./sampleBooks";
import type { Book, YearRange } from "./types";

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

describe("story #37 year filter", () => {
  const sorted = sortBooks(SAMPLE_BOOKS);

  function range(
    from: number | null,
    to: number | null,
    includeUnknown = false,
  ): YearRange {
    return { from, to, includeUnknown };
  }

  function titlesIn(r: YearRange): string[] {
    return filterBooksByYear(sorted, r).map((b) => b.title);
  }

  function dated(id: string, year: number | null): Book {
    return { ...book(id, `T${id}`), year };
  }

  describe("NO_YEAR_RANGE", () => {
    it("has no ends set and excludes unknown years", () => {
      expect(NO_YEAR_RANGE).toEqual({ from: null, to: null, includeUnknown: false });
      expect(isYearRangeActive(NO_YEAR_RANGE)).toBe(false);
    });
  });

  describe("yearOptions", () => {
    it("AS1 returns 1994, 2008, 2017, 2018, 2019 for the sample books", () => {
      const input = [...sorted];

      expect(yearOptions(input)).toEqual([1994, 2008, 2017, 2018, 2019]);
      expect(input).toEqual(sorted);
    });

    it("AS9 includes a new year in order", () => {
      const books = sorted.map((b) =>
        b.title === "Effective Java" ? { ...b, year: 2001 } : b,
      );

      expect(yearOptions(books)).toEqual([1994, 2001, 2008, 2018, 2019]);
    });

    it("collapses duplicate years", () => {
      expect(
        yearOptions([dated("1", 2000), dated("2", 1990), dated("3", 2000)]),
      ).toEqual([1990, 2000]);
    });

    it("returns the single year when only one distinct year exists", () => {
      expect(
        yearOptions([dated("1", 2005), dated("2", null), dated("3", 2005)]),
      ).toEqual([2005]);
    });

    it("is empty when every year is unknown", () => {
      expect(yearOptions([dated("1", null), dated("2", null)])).toEqual([]);
      expect(yearOptions([])).toEqual([]);
    });
  });

  describe("isYearRangeActive", () => {
    it("is true when either end or both are set", () => {
      expect(isYearRangeActive(range(2008, null))).toBe(true);
      expect(isYearRangeActive(range(null, 2008))).toBe(true);
      expect(isYearRangeActive(range(2008, 2017))).toBe(true);
    });

    it("is false when no end is set, even with includeUnknown", () => {
      expect(isYearRangeActive(range(null, null))).toBe(false);
      expect(isYearRangeActive(range(null, null, true))).toBe(false);
    });
  });

  describe("normalizeYearRange", () => {
    const options = [1994, 2008, 2017, 2018, 2019];

    it("returns the same reference when nothing needs clearing", () => {
      const r = range(1994, 2018, true);

      expect(normalizeYearRange(r, options)).toBe(r);
      expect(normalizeYearRange(NO_YEAR_RANGE, options)).toBe(NO_YEAR_RANGE);
      expect(normalizeYearRange(NO_YEAR_RANGE, [])).toBe(NO_YEAR_RANGE);
    });

    it("AS10 clears a missing end and keeps the other", () => {
      expect(
        normalizeYearRange(range(1994, 2018), [2008, 2017, 2018, 2019]),
      ).toEqual(range(null, 2018));
      expect(normalizeYearRange(range(2008, 2017, true), [2008, 2018])).toEqual(
        range(2008, null, true),
      );
    });

    it("clears both ends when both years are missing, without mutating the input", () => {
      const r = range(1994, 2019, true);

      const next = normalizeYearRange(r, [2008, 2017]);

      expect(next).toEqual(range(null, null, true));
      expect(next).not.toBe(r);
      expect(r).toEqual(range(1994, 2019, true));
    });

    it("AS11 clears both ends for empty options and keeps includeUnknown", () => {
      expect(normalizeYearRange(range(2008, 2017, true), [])).toEqual(
        range(null, null, true),
      );
      expect(normalizeYearRange(range(2008, null), [])).toEqual(range(null, null));
    });
  });

  describe("filterBooksByYear", () => {
    it("AS2 from only keeps year ≥ from", () => {
      expect(titlesIn(range(2008, null))).toEqual([
        "Clean Code",
        "Effective Java",
        "Refactoring",
        "The Pragmatic Programmer",
      ]);
    });

    it("AS3 to only keeps year ≤ to", () => {
      expect(titlesIn(range(null, 2008))).toEqual(["Clean Code", "Design Patterns"]);
    });

    it("AS4 both ends inclusive", () => {
      expect(titlesIn(range(2008, 2017))).toEqual(["Clean Code", "Effective Java"]);
    });

    it("From = To keeps only that year", () => {
      expect(titlesIn(range(2018, 2018))).toEqual(["Refactoring"]);
    });

    it("AS5 hides unknown years unless includeUnknown", () => {
      expect(titlesIn(range(2008, 2017))).not.toContain("The Mythical Man-Month");
      expect(titlesIn(range(2008, 2017, true))).toEqual([
        "Clean Code",
        "Effective Java",
        "The Mythical Man-Month",
      ]);
    });

    it("AS6 an inactive range keeps every book, ignoring includeUnknown", () => {
      expect(filterBooksByYear(sorted, range(null, null))).toEqual(sorted);
      expect(filterBooksByYear(sorted, range(null, null, true))).toEqual(sorted);
    });

    it("AS12 keeps input order, returns a new array and does not mutate input", () => {
      const input = [dated("c", 2019), dated("a", 1994), dated("b", 2008)];
      const copy = [...input];

      const result = filterBooksByYear(input, range(1994, 2019));

      expect(result.map((b) => b.id)).toEqual(["c", "a", "b"]);
      expect(result).not.toBe(input);
      expect(filterBooksByYear(input, NO_YEAR_RANGE)).not.toBe(input);
      expect(input).toEqual(copy);
    });
  });
});
